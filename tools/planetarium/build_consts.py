#!/usr/bin/env python3
"""Build data/consts.json: per constellation, the figure as real 3D points.

The line data from d3-celestial is only a list of [RA, Dec] polylines with no
star identity and no distance, so each vertex is matched to the nearest
Hipparcos star (892 of 893 land within 0.02 degrees) and takes that star's
parallax. Distance in light years is 3261.56 / parallax_mas, which is what
lets the info panel show that a constellation figure is a line of sight and
not a structure.

Needs hip_main.dat stored alongside, or staged from the PC.
"""
import collections, json, math, os, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
HIP = sys.argv[1] if len(sys.argv) > 1 else "/mnt/user-data/uploads/star-tiles/hip_main.dat"
PC_PER_MAS = 3261.5637769    # light years for a parallax of 1 mas


def load_hip():
    hip, ra, de, vm, plx = [], [], [], [], []
    for ln in open(HIP, encoding="latin-1"):
        p = ln.split("|")
        if len(p) < 78:
            continue
        try:
            h, r, d, v = int(p[1]), float(p[8]), float(p[9]), float(p[5])
        except ValueError:
            continue
        try:
            x = float(p[11])
        except ValueError:
            x = float("nan")
        hip.append(h); ra.append(r); de.append(d); vm.append(v); plx.append(x)
    return (np.array(hip), np.array(ra), np.array(de),
            np.array(vm), np.array(plx))


def unit(ra_deg, de_deg):
    r, d = np.radians(ra_deg), np.radians(de_deg)
    return np.cos(d) * np.cos(r), np.cos(d) * np.sin(r), np.sin(d)


def main():
    sky = json.load(open(os.path.join(HERE, "data", "sky.json")))
    labels = sky["names"]
    byhip = {s["h"]: s for s in sky["stars"] if s.get("h")}

    hip, hra, hde, hvm, hplx = load_hip()
    HX, HY, HZ = unit(hra, hde)

    # every polyline vertex -> its Hipparcos star
    verts = [(v[0], v[1]) for pl in sky["lines"] for v in pl]
    owner = [i for i, pl in enumerate(sky["lines"]) for _ in pl]
    VX, VY, VZ = unit(np.array([v[0] for v in verts]),
                      np.array([v[1] for v in verts]))
    dots = VX[:, None] * HX[None, :] + VY[:, None] * HY[None, :] + VZ[:, None] * HZ[None, :]
    nearest = dots.argmax(1)
    sep = np.degrees(np.arccos(np.clip(dots[np.arange(len(verts)), nearest], -1, 1)))
    print(f"vertices {len(verts)}, worst match {sep.max():.3f} deg")

    # which constellation each polyline belongs to
    votes = collections.defaultdict(collections.Counter)
    for vi, pi in enumerate(owner):
        s = byhip.get(int(hip[nearest[vi]]))
        if s and s.get("c"):
            votes[pi][s["c"]] += 1
    LX, LY, LZ = unit(np.array([l[1] for l in labels]),
                      np.array([l[2] for l in labels]))
    assign = {}
    for i, pl in enumerate(sky["lines"]):
        if votes[i]:
            assign[i] = votes[i].most_common(1)[0][0]
            continue
        x, y, z = unit(np.array([v[0] for v in pl]), np.array([v[1] for v in pl]))
        cx, cy, cz = x.mean(), y.mean(), z.mean()
        n = math.sqrt(cx * cx + cy * cy + cz * cz) or 1.0
        k = int(np.argmax(cx / n * LX + cy / n * LY + cz / n * LZ))
        assign[i] = labels[k][0]

    # Serpens is drawn as one figure but labelled as two halves
    serpens = [i for i, c in assign.items() if c.startswith("Serpens")]

    out = {}
    for name, *_ in labels:
        mine = [i for i, c in assign.items() if c == name]
        if name.startswith("Serpens"):
            mine = serpens
        stars, index, segs = [], {}, []
        for pi in mine:
            prev = None
            for vj, v in enumerate(sky["lines"][pi]):
                vi = sum(len(sky["lines"][k]) for k in range(pi)) + vj
                h = int(hip[nearest[vi]])
                if h not in index:
                    px = float(hplx[nearest[vi]])
                    s = byhip.get(h, {})
                    index[h] = len(stars)
                    stars.append({
                        "r": round(float(hra[nearest[vi]]), 4),
                        "d": round(float(hde[nearest[vi]]), 4),
                        "m": round(float(hvm[nearest[vi]]), 2),
                        # light years; None when the parallax is useless
                        # Hipparcos parallaxes under 1 mas are not
                        # trustworthy, so those distances are left unknown
                        "ly": round(PC_PER_MAS / px, 1) if px and px >= 1.0 else None,
                        **({"n": s["n"]} if s.get("n") else {}),
                    })
                cur = index[h]
                if prev is not None and prev != cur:
                    segs.append([prev, cur])
                prev = cur
        if not stars:
            # No figure in the line data (Pyxis). Show its brightest stars
            # near the label instead, with no lines drawn between them.
            lab = next(l for l in labels if l[0] == name)
            lx, ly_, lz = unit(np.array([lab[1]]), np.array([lab[2]]))
            near = (HX * lx[0] + HY * ly_[0] + HZ * lz[0] > math.cos(math.radians(14)))
            cand = np.where(near & (hvm < 5.0))[0]
            for k in cand[np.argsort(hvm[cand])][:8]:
                px = float(hplx[k])
                stars.append({"r": round(float(hra[k]), 4), "d": round(float(hde[k]), 4),
                              "m": round(float(hvm[k]), 2),
                              "ly": round(PC_PER_MAS / px, 1) if px and px >= 1.0 else None})
        known = sorted(v["ly"] for v in stars if v["ly"])
        out[name] = {"s": stars, "e": segs, "p": mine}
        if known:
            out[name]["near"] = known[0]
            out[name]["far"] = known[-1]

    json.dump(out, open(os.path.join(HERE, "data", "consts.json"), "w"),
              separators=(",", ":"))
    nolines = [k for k, v in out.items() if not v["e"]]
    known = [v["ly"] for c in out.values() for v in c["s"] if v["ly"]]
    print(f"{len(out)} constellations, {sum(len(v['s']) for v in out.values())} figure stars")
    print(f"distances known for {len(known)} of "
          f"{sum(len(v['s']) for v in out.values())}; "
          f"range {min(known):.0f} to {max(known):.0f} ly")
    print("no connecting lines:", nolines)


if __name__ == "__main__":
    main()
