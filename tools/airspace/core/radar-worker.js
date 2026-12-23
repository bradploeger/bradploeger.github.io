// Live 3D radar for Airspace 3D: turns one NEXRAD Level II file into a box of reflectivity around the viewer's area.
// Runs as a Web Worker. The bzip2 and Level II decoders are copied from NEXRAD 3D Weather Radar (tools/nexrad/index.html,
// script "core"); fix a decoder bug in both places.
//   { id, cmd: 'load', buffer }                                  -> { time, lat, lon }
//   { id, cmd: 'grid', lat0, lon0, width, n, nz, height }   -> { data }  one byte of dBZ per cell, 0 = nothing,
//                                                                    west to east, then north to south, then sea level up
(function () {
  'use strict';
  // ---------------------------------------------------------------- bzip2
  const BZ_MAX_GROUPS = 6, BZ_G_SIZE = 50, BZ_MAX_ALPHA = 258, BZ_MAX_CODELEN = 20;

  function bunzip2(src, start, end) {
    // src: Uint8Array. Decodes one or more concatenated bzip2 streams in [start,end).
    let pos = start, bitBuf = 0, bitCnt = 0;
    function bits(n) {
      while (bitCnt < n) {
        if (pos >= end) throw new Error('bzip2: unexpected end of data');
        bitBuf = ((bitBuf << 8) | src[pos++]) >>> 0;
        bitCnt += 8;
      }
      bitCnt -= n;
      const v = (bitBuf >>> bitCnt) & ((1 << n) - 1);
      bitBuf &= (1 << bitCnt) - 1;
      return v;
    }
    function bit() { return bits(1); }

    let out = new Uint8Array(Math.max(1024, (end - start) * 6)), outLen = 0;
    function ensure(n) {
      if (outLen + n <= out.length) return;
      let cap = out.length * 2;
      while (cap < outLen + n) cap *= 2;
      const nb = new Uint8Array(cap); nb.set(out.subarray(0, outLen)); out = nb;
    }

    let tt = null;
    const limit = new Int32Array(BZ_MAX_GROUPS * (BZ_MAX_CODELEN + 2));
    const base = new Int32Array(BZ_MAX_GROUPS * (BZ_MAX_CODELEN + 2));
    const perm = new Int32Array(BZ_MAX_GROUPS * BZ_MAX_ALPHA);
    const minLens = new Int32Array(BZ_MAX_GROUPS);
    const len = new Uint8Array(BZ_MAX_GROUPS * BZ_MAX_ALPHA);
    let selectors = new Uint8Array(32768);

    while (pos < end) {
      // stream header
      if (end - pos < 4 && bitCnt === 0) break;
      bitBuf = 0; bitCnt = 0;
      if (src[pos] !== 0x42 || src[pos + 1] !== 0x5a || src[pos + 2] !== 0x68) {
        if (outLen > 0) break; // trailing garbage after a valid stream
        throw new Error('bzip2: bad stream header');
      }
      const level = src[pos + 3] - 0x30;
      if (level < 1 || level > 9) throw new Error('bzip2: bad block size');
      pos += 4;
      const blockMax = level * 100000;
      if (!tt || tt.length < blockMax) tt = new Uint32Array(blockMax);

      for (;;) {
        const m1 = bits(24), m2 = bits(24);
        if (m1 === 0x177245 && m2 === 0x385090) { bits(32); break; } // end of stream (CRC ignored)
        if (m1 !== 0x314159 || m2 !== 0x265359) throw new Error('bzip2: bad block magic');
        bits(32); // block CRC (not verified)
        if (bit()) throw new Error('bzip2: randomized blocks unsupported');
        const origPtr = bits(24);

        // symbol map
        const seqToUnseq = new Uint8Array(256);
        let nInUse = 0;
        const used16 = bits(16);
        for (let i = 0; i < 16; i++) {
          if (used16 & (0x8000 >>> i)) {
            const u = bits(16);
            for (let j = 0; j < 16; j++) if (u & (0x8000 >>> j)) seqToUnseq[nInUse++] = i * 16 + j;
          }
        }
        if (nInUse === 0) throw new Error('bzip2: no symbols');
        const alphaSize = nInUse + 2;
        const nGroups = bits(3);
        if (nGroups < 2 || nGroups > 6) throw new Error('bzip2: bad group count');
        const nSelectors = bits(15);
        if (nSelectors < 1) throw new Error('bzip2: bad selector count');
        if (selectors.length < nSelectors) selectors = new Uint8Array(nSelectors);
        const mtfG = [0, 1, 2, 3, 4, 5];
        for (let i = 0; i < nSelectors; i++) {
          let j = 0;
          while (bit()) { j++; if (j >= nGroups) throw new Error('bzip2: bad selector'); }
          const v = mtfG[j];
          for (; j > 0; j--) mtfG[j] = mtfG[j - 1];
          mtfG[0] = v; selectors[i] = v;
        }
        // code lengths + tables
        for (let t = 0; t < nGroups; t++) {
          let curr = bits(5);
          for (let i = 0; i < alphaSize; i++) {
            for (;;) {
              if (curr < 1 || curr > BZ_MAX_CODELEN) throw new Error('bzip2: bad code length');
              if (!bit()) break;
              curr += bit() ? -1 : 1;
            }
            len[t * BZ_MAX_ALPHA + i] = curr;
          }
          let minL = 32, maxL = 0;
          for (let i = 0; i < alphaSize; i++) {
            const l = len[t * BZ_MAX_ALPHA + i];
            if (l > maxL) maxL = l; if (l < minL) minL = l;
          }
          // canonical Huffman tables: codes ordered by (length, symbol)
          const lo = t * (BZ_MAX_CODELEN + 2), po = t * BZ_MAX_ALPHA;
          let pp = 0;
          for (let L = minL; L <= maxL; L++)
            for (let j = 0; j < alphaSize; j++) if (len[po + j] === L) perm[po + pp++] = j;
          let code = 0, idx = 0;
          for (let L = 0; L < BZ_MAX_CODELEN + 2; L++) { limit[lo + L] = -1; base[lo + L] = 0; }
          for (let L = minL; L <= maxL; L++) {
            let c = 0;
            for (let j = 0; j < alphaSize; j++) if (len[po + j] === L) c++;
            // limit = last code at this length, base = perm index minus first code
            limit[lo + L] = code + c - 1;
            base[lo + L] = idx - code;
            idx += c; code = (code + c) << 1;
          }
          minLens[t] = minL;
        }

        // MTF / Huffman decode
        const EOB = nInUse + 1;
        const unzftab = new Int32Array(256);
        const mtf = new Uint8Array(256);
        for (let i = 0; i < 256; i++) mtf[i] = i;
        let nblock = 0, groupNo = -1, groupPos = 0, gSel = 0, gMinlen = 0, gLo = 0, gPo = 0;
        let runLen = 0, runPow = 1;
        function nextSym() {
          if (groupPos === 0) {
            groupNo++;
            if (groupNo >= nSelectors) throw new Error('bzip2: selector overflow');
            groupPos = BZ_G_SIZE;
            gSel = selectors[groupNo];
            gMinlen = minLens[gSel]; gLo = gSel * (BZ_MAX_CODELEN + 2); gPo = gSel * BZ_MAX_ALPHA;
          }
          groupPos--;
          let zn = gMinlen, zvec = bits(zn);
          for (;;) {
            if (zn > BZ_MAX_CODELEN) throw new Error('bzip2: bad huffman code');
            if (zvec <= limit[gLo + zn]) break;
            zn++; zvec = (zvec << 1) | bit();
          }
          // index into perm: base is cumulative count of codes shorter than zn
          return perm[gPo + base[gLo + zn] + zvec];
        }
        for (;;) {
          const sym = nextSym();
          if (sym === 0 || sym === 1) { // RUNA / RUNB
            runLen += (sym + 1) * runPow; runPow <<= 1;
            continue;
          }
          if (runLen > 0) {
            if (nblock + runLen > blockMax) throw new Error('bzip2: block overflow');
            const b = seqToUnseq[mtf[0]];
            unzftab[b] += runLen;
            while (runLen-- > 0) tt[nblock++] = b;
            runLen = 0; runPow = 1;
          }
          if (sym === EOB) break;
          const n = sym - 1, v = mtf[n];
          for (let k = n; k > 0; k--) mtf[k] = mtf[k - 1];
          mtf[0] = v;
          const b = seqToUnseq[v];
          unzftab[b]++;
          if (nblock >= blockMax) throw new Error('bzip2: block overflow');
          tt[nblock++] = b;
        }
        if (origPtr >= nblock) throw new Error('bzip2: bad origPtr');
        // inverse BWT
        const cftab = new Int32Array(257);
        for (let i = 0; i < 256; i++) cftab[i + 1] = cftab[i] + unzftab[i];
        for (let i = 0; i < nblock; i++) {
          const b = tt[i] & 0xff;
          tt[cftab[b]++] |= (i << 8);
        }
        ensure(nblock * 2 + 1024);
        let tPos = tt[origPtr] >>> 8, last = -1, run = 0;
        for (let i = 0; i < nblock; i++) {
          const e = tt[tPos]; const b = e & 0xff; tPos = e >>> 8;
          if (run === 4) {
            ensure(b + 1);
            for (let k = 0; k < b; k++) out[outLen++] = last;
            run = 0; last = -1; continue;
          }
          if (b === last) run++; else { run = 1; last = b; }
          if (outLen >= out.length) ensure(1);
          out[outLen++] = b;
        }
      }
      // align to next byte for possible concatenated stream
      bitCnt = 0; bitBuf = 0;
    }
    return out.subarray(0, outLen);
  }

  // ------------------------------------------------------------ Level II
  const PRODUCTS = ['REF', 'RHO'];   // the only two the storm view needs; the rest are skipped to save memory

  async function gunzip(u8) {
    if (typeof DecompressionStream === 'undefined') throw new Error('gzip not supported in this browser');
    const ds = new DecompressionStream('gzip');
    const stream = new Blob([u8]).stream().pipeThrough(ds);
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  async function decode(buffer, opts) {
    opts = opts || {};
    const progress = opts.progress || function () {};
    let u8 = new Uint8Array(buffer);
    if (u8[0] === 0x1f && u8[1] === 0x8b) u8 = await gunzip(u8); // .gz archives (pre-2016 on AWS)
    const head = String.fromCharCode.apply(null, u8.subarray(0, 9));
    if (!/^(AR2V|ARCHIVE2)/.test(head)) throw new Error('Not a NEXRAD Level II file');
    const dv0 = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    const volDate = dv0.getUint32(12), volMs = dv0.getUint32(16);
    const icao = String.fromCharCode.apply(null, u8.subarray(20, 24));
    const volTime = new Date((volDate - 1) * 86400000 + volMs);

    // collect message stream chunks
    const chunks = [];
    let p = 24;
    const compressed = u8.length > 32 && u8[p + 4] === 0x42 && u8[p + 5] === 0x5a && u8[p + 6] === 0x68;
    if (compressed) {
      const total = u8.length;
      while (p + 4 <= total) {
        let size = dv0.getInt32(p); p += 4;
        size = Math.abs(size);
        if (size === 0 || p + size > total) break;
        chunks.push(bunzip2(u8, p, p + size));
        p += size;
        progress(p / total);
        if (opts.yieldEvery && chunks.length % opts.yieldEvery === 0) await new Promise(r => setTimeout(r, 0));
      }
    } else {
      chunks.push(u8.subarray(24));
    }

    const radials = [];
    let site = { lat: null, lon: null, height: 0, vcp: null };
    for (const c of chunks) parseMessages(c, radials, site);
    if (!radials.length) throw new Error('No Message 31 radials found (legacy Message 1 files are not supported)');

    // group radials into sweeps by elevation number (in order of appearance)
    const sweepsMap = new Map();
    const sweeps = [];
    for (const r of radials) {
      let s = sweepsMap.get(r.elNum);
      if (!s || s.closed) {
        s = { elNum: r.elNum, radials: [], closed: false };
        sweepsMap.set(r.elNum, s); sweeps.push(s);
      }
      s.radials.push(r);
      if (r.status === 2 || r.status === 4) s.closed = true; // end of elevation / volume
    }
    for (const s of sweeps) {
      const els = s.radials.map(r => r.el).sort((a, b) => a - b);
      s.elevation = els[els.length >> 1];
      s.radials.sort((a, b) => a.az - b.az);
      s.time = s.radials.reduce((m, r) => Math.min(m, r.time), Infinity);
      s.products = PRODUCTS.filter(k => s.radials.some(r => r.moments[k]));
    }
    return { icao, time: volTime, site, sweeps };
  }

  function parseMessages(buf, radials, site) {
    const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    let p = 0;
    const n = buf.length;
    while (p + 28 <= n) {
      const hdr = p + 12;                // skip 12-byte CTM header
      const sizeHW = dv.getUint16(hdr);
      const type = buf[hdr + 3];
      if (type === 31) {
        const msgLen = sizeHW * 2;
        if (msgLen < 16 || hdr + msgLen > n) break;
        parseMsg31(buf, dv, hdr + 16, radials, site);
        p = hdr + msgLen;
      } else {
        p += 2432; // all other messages occupy fixed 2432-byte frames
      }
    }
  }

  function str(buf, o, len) { let s = ''; for (let i = 0; i < len; i++) s += String.fromCharCode(buf[o + i]); return s; }

  function parseMsg31(buf, dv, b, radials, site) {
    const msTime = dv.getUint32(b + 4), jd = dv.getUint16(b + 8);
    const az = dv.getFloat32(b + 12);
    const status = buf[b + 21], elNum = buf[b + 22];
    const el = dv.getFloat32(b + 24);
    const azSpacing = buf[b + 20]; // 1 = 0.5 deg, 2 = 1 deg
    const nBlocks = dv.getUint16(b + 30);
    const r = { az, el, elNum, status, time: (jd - 1) * 86400000 + msTime, azw: azSpacing === 1 ? 0.5 : 1, moments: {} };
    for (let i = 0; i < nBlocks && i < 10; i++) {
      const ptr = dv.getUint32(b + 32 + i * 4);
      if (!ptr) continue;
      const o = b + ptr;
      if (o + 28 > buf.length) continue;
      const btype = String.fromCharCode(buf[o]);
      const name = str(buf, o + 1, 3);
      if (btype === 'R') {
        if (name === 'VOL' && site.lat === null) {
          site.lat = dv.getFloat32(o + 8); site.lon = dv.getFloat32(o + 12);
          site.height = dv.getInt16(o + 16) + dv.getUint16(o + 18);
          site.vcp = dv.getUint16(o + 40);
        }
      } else if (btype === 'D' && PRODUCTS.indexOf(name.trim()) >= 0) {
        const ng = dv.getUint16(o + 8);
        const first = dv.getUint16(o + 10) / 1000;   // km
        const spacing = dv.getUint16(o + 12) / 1000; // km
        const word = buf[o + 19];
        const scale = dv.getFloat32(o + 20), offset = dv.getFloat32(o + 24);
        const d = o + 28;
        const vals = new Float32Array(ng);
        if (word === 8) {
          for (let g = 0; g < ng; g++) { const raw = buf[d + g]; vals[g] = raw > 1 ? (raw - offset) / scale : NaN; }
        } else if (word === 16) {
          for (let g = 0; g < ng; g++) { const raw = dv.getUint16(d + g * 2); vals[g] = raw > 1 ? (raw - offset) / scale : NaN; }
        } else continue;
        const key = name.trim();
        r.moments[key] = { first, spacing, vals };
      }
    }
    radials.push(r);
  }

  // ------------------------------------------------------------ sweeps
  const KE = (4 / 3) * 6371, RE = 6371, D2R = Math.PI / 180;   // 4/3 earth radius: how a radar beam bends
  let VOL = null;

  // One sweep per tilt. A tilt is often scanned more than once per file: the one with correlation data wins, then the longest reach.
  function prepare(vol) {
    const groups = [];
    const c = vol.sweeps.map((s) => {
      const rads = s.radials.filter((r) => r.moments.REF); let ng = 0, rho = 0;
      for (const r of rads) { ng = Math.max(ng, r.moments.REF.vals.length); if (r.moments.RHO) rho++; }
      return { el: s.elevation, rads, ng, score: rads.length * ng * (rho > rads.length / 2 ? 10 : 1) };
    }).filter((s) => s.rads.length >= 90).sort((a, b) => a.el - b.el);
    for (const s of c) { const g = groups[groups.length - 1]; if (g && s.el - g.el < 0.25) { if (s.score > g.best.score) g.best = s; } else groups.push({ el: s.el, best: s }); }
    return groups.map((g) => build(g.best));
  }
  function build(s) {
    const { rads, ng } = s, m0 = rads[0].moments.REF, data = new Float32Array(rads.length * ng).fill(NaN), lut = new Int32Array(720).fill(-1);
    rads.forEach((r, i) => {
      data.set(clean(r), i * ng);
      const b0 = Math.round((r.az - r.azw / 2) * 2), b1 = Math.round((r.az + r.azw / 2) * 2);
      for (let b = b0; b < b1; b++) lut[((b % 720) + 720) % 720] = i;
    });
    const filled = lut.slice();   // close small gaps between radials
    for (let b = 0; b < 720; b++) for (let d = 1; d <= 4 && filled[b] < 0; d++) filled[b] = Math.max(lut[(b + d) % 720], lut[(b - d + 720) % 720]);
    return { el: s.el, ng, first: m0.first, spacing: m0.spacing, data, lut: filled };
  }
  // Rain and snow look alike from pulse to pulse (correlation near 1). Birds, insects and ground clutter don't, so weak echoes with
  // low correlation are dropped. Strong ones stay: large hail and tornado debris also have low correlation.
  function clean(r) {
    const m = r.moments.REF, c = r.moments.RHO, v = m.vals; if (!c) return v;
    for (let g = 0; g < v.length; g++) {
      if (!(v[g] < 45)) continue;
      const k = Math.round((m.first + g * m.spacing - c.first) / c.spacing); let sum = 0, n = 0;
      for (let i = Math.max(0, k - 2); i <= k + 2 && i < c.vals.length; i++) if (c.vals[i] === c.vals[i]) { sum += c.vals[i]; n++; }
      if (n && sum / n < 0.85) v[g] = NaN;
    }
    return v;
  }
  function sample(s, az, r) {
    const i = s.lut[az], g = Math.round((r - s.first) / s.spacing);
    return i < 0 || g < 0 || g >= s.ng ? NaN : s.data[i * s.ng + g];
  }

  // Fills the box, whose map projection is the viewer's (azimuthal equidistant around lat0, lon0).
  function grid({ lat0, lon0, width, n, nz, height }) {
    const out = new Uint8Array(n * n * nz), sw = VOL.sweeps, ns = sw.length, TOL = 0.6, h0 = VOL.site.height / 1000;
    if (!ns) return out;
    const sp1 = Math.sin(lat0 * D2R), cp1 = Math.cos(lat0 * D2R), sr = Math.sin(VOL.site.lat * D2R), cr = Math.cos(VOL.site.lat * D2R), lr = VOL.site.lon * D2R;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n - 0.5) * width, z = ((j + 0.5) / n - 0.5) * width, d = Math.hypot(x, z) / RE, a = Math.atan2(x, -z);
      const p = Math.asin(sp1 * Math.cos(d) + cp1 * Math.sin(d) * Math.cos(a)), l = lon0 * D2R + Math.atan2(Math.sin(a) * Math.sin(d) * cp1, Math.cos(d) - sp1 * Math.sin(p));
      const sp = Math.sin(p), cp = Math.cos(p), dl = l - lr;
      const s = RE * Math.acos(Math.min(1, Math.max(-1, sr * sp + cr * cp * Math.cos(dl))));   // ground distance from the radar
      let az = Math.atan2(Math.sin(dl) * cp, cr * sp - sr * cp * Math.cos(dl)) / D2R; if (az < 0) az += 360;
      const bin = Math.floor(az * 2) % 720, st = Math.sin(s / KE), ct = Math.cos(s / KE); let k = 0;
      for (let q = 0; q < nz; q++) {
        const h = (q + 0.5) * height / nz - h0, X = (KE + h) * st, Y = (KE + h) * ct - KE, r = Math.hypot(X, Y), el = Math.atan2(Y, X) / D2R;
        if (el < sw[0].el - TOL) continue;
        if (el > sw[ns - 1].el + TOL) break;
        while (k < ns - 1 && el > sw[k + 1].el) k++;
        let v;
        if (el <= sw[0].el || k === ns - 1) v = sample(sw[k], bin, r);
        else {
          const e0 = sw[k].el, e1 = sw[k + 1].el, A = sample(sw[k], bin, r), B = sample(sw[k + 1], bin, r);
          v = A === A && B === B ? A + (B - A) * (el - e0) / (e1 - e0) : A === A && el - e0 <= TOL ? A : B === B && e1 - el <= TOL ? B : NaN;
        }
        if (v > 0) out[(q * n + j) * n + i] = Math.round(v);
      }
    }
    return out;
  }

  self.onmessage = async (e) => {
    const m = e.data;
    try {
      if (m.cmd === 'load') {
        const v = await decode(m.buffer); if (v.site.lat === null) throw new Error('no radar position in the file');
        VOL = { site: v.site, sweeps: prepare(v) };
        self.postMessage({ id: m.id, result: { time: v.time.getTime(), lat: v.site.lat, lon: v.site.lon } });
      } else {
        if (!VOL) throw new Error('no scan loaded');
        const data = grid(m); self.postMessage({ id: m.id, result: { data } }, [data.buffer]);
      }
    } catch (err) { self.postMessage({ id: m.id, error: String(err && err.message || err) }); }
  };
})();
