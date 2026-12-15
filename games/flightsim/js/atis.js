// Turns FAA D-ATIS text ("JFK ATIS INFO Z 0251Z. 23013G33KT 3SM -RA BR BKN006 OVC017 15/14 A2964 (TWO NINER SIX FOUR).
// ILS RWY 22L APCH IN USE. ... ADVS YOU HAVE INFO Z.") into words a speech engine reads the way a controller would:
// the METAR groups decoded, numbers read digit by digit, runways with left/right/center, abbreviations spelled out.
export const PHON = 'Alfa Bravo Charlie Delta Echo Foxtrot Golf Hotel India Juliett Kilo Lima Mike November Oscar Papa Quebec Romeo Sierra Tango Uniform Victor Whiskey X-ray Yankee Zulu'.split(' ');
const DIG = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'niner'];
export const digits = (s) => String(s).split('').map((c) => /\d/.test(c) ? DIG[+c] : c === '.' ? 'point' : c).join(' ');
const letter = (c) => PHON[c.toUpperCase().charCodeAt(0) - 65] || c;

// ---- METAR groups
const WX = { DZ: 'drizzle', RA: 'rain', SN: 'snow', SG: 'snow grains', SP: 'snow pellets', IC: 'ice crystals', PL: 'ice pellets', GR: 'hail', GS: 'small hail and snow pellets', UP: 'unknown precipitation',
  BR: 'mist', FG: 'fog', FU: 'smoke', VA: 'volcanic ash', DU: 'widespread dust', SA: 'sand', HZ: 'haze', PY: 'spray', PO: 'dust devils', SQ: 'squalls', FC: 'funnel cloud', SS: 'sandstorm', DS: 'duststorm' };
const DESC = { MI: 'shallow', PR: 'partial', BC: 'patches of', DR: 'low drifting', BL: 'blowing', SH: 'showers', TS: 'thunderstorm', FZ: 'freezing' };
const SKY = { FEW: 'few clouds', SCT: 'scattered', BKN: 'broken', OVC: 'overcast', VV: 'indefinite ceiling, vertical visibility' };
const CTYPE = { CB: 'cumulonimbus', TCU: 'towering cumulus', ACC: 'altocumulus castellanus', CBMAM: 'cumulonimbus mammatus' };
const heightWords = (hundredsFt) => {
  const ft = hundredsFt * 100, th = Math.floor(ft / 1000), h = Math.round((ft % 1000) / 100);
  return [th ? digits(th) + ' thousand' : '', h ? digits(h) + ' hundred' : ''].filter(Boolean).join(' ') || 'zero';
};
const tempWords = (t) => (t[0] === 'M' ? 'minus ' : '') + digits(String(+t.replace('M', '')));
function wxWords(g) {
  const m = g.match(/^([+-]|VC)?((?:MI|PR|BC|DR|BL|SH|TS|FZ)*)((?:DZ|RA|SN|SG|SP|IC|PL|GR|GS|UP|BR|FG|FU|VA|DU|SA|HZ|PY|PO|SQ|FC|SS|DS)*)$/);
  if (!m || (!m[2] && !m[3])) return null;
  const desc = (m[2].match(/../g) || []).map((d) => DESC[d]), ph = (m[3].match(/../g) || []).map((p) => WX[p]);
  let w;
  if (desc[0] === 'showers') w = [...desc.slice(1), ...ph, 'showers'].join(' ');                 // SHRA -> rain showers
  else if (desc[0] === 'thunderstorm') w = ['thunderstorm', ph.length ? 'with ' + ph.join(' ') : ''].filter(Boolean).join(' ');
  else w = [...desc, ...ph].join(' ');
  if (m[1] === '-') w = 'light ' + w; else if (m[1] === '+') w = 'heavy ' + w;
  else if (m[1] === 'VC') w = (w || 'showers') + ' in vicinity';
  return w;
}
// One METAR-style group -> words, or null if it isn't one.
function metarGroup(g) {
  let m;
  if ((m = g.match(/^(\d{3}|VRB)(\d{2,3})(?:G(\d{2,3}))?KT$/))) {
    if (m[1] === '000' && +m[2] === 0) return 'winds calm';
    return `winds ${m[1] === 'VRB' ? 'variable' : digits(m[1])} at ${digits(+m[2])}${m[3] ? ' gusting ' + digits(+m[3]) : ''}`;
  }
  if ((m = g.match(/^(\d{3})V(\d{3})$/))) return `winds variable between ${digits(m[1])} and ${digits(m[2])}`;
  if ((m = g.match(/^(M|P)?(\d+)SM$/))) return `visibility ${m[1] === 'M' ? 'less than ' : m[1] === 'P' ? 'more than ' : ''}${digits(+m[2])}`;
  if ((m = g.match(/^(\d)_(\d)\/(\d{1,2})SM$/))) return `visibility ${digits(m[1])} and ${fraction(+m[2], +m[3])}`;
  if ((m = g.match(/^(M)?(\d)\/(\d{1,2})SM$/))) return `visibility ${m[1] ? 'less than ' : ''}${fraction(+m[2], +m[3])}`;
  if ((m = g.match(/^(FEW|SCT|BKN|OVC|VV)(\d{3})(CBMAM|CB|TCU|ACC)?$/))) return `${SKY[m[1]]} ${heightWords(+m[2])}${m[3] ? ' ' + CTYPE[m[3]] : ''}`;
  if ((m = g.match(/^R(\d{2})([LRC])?\/([MP])?(\d{4})(?:V([MP])?(\d{4}))?FT(?:\/?[UDN])?$/))) {
    const v = (pm, n) => (pm === 'M' ? 'less than ' : pm === 'P' ? 'more than ' : '') + digits(n);
    return `runway ${digits(String(+m[1]))}${m[2] ? ' ' + { L: 'left', R: 'right', C: 'center' }[m[2]] : ''} R V R ${v(m[3], m[4])}${m[6] ? ' variable to ' + v(m[5], m[6]) : ''}`;
  }
  if (/^\/+$/.test(g) || /^\/\/\/\d{3}$/.test(g)) return '';
  if (g === 'SKC' || g === 'CLR') return 'sky clear';
  if (g === 'CAVOK') return 'ceiling and visibility okay';
  if ((m = g.match(/^(M?\d{2})\/(M?\d{2})?$/))) return `temperature ${tempWords(m[1])}${m[2] ? ', dew point ' + tempWords(m[2]) : ''}`;
  if ((m = g.match(/^A(\d{4})$/))) return 'altimeter ' + digits(m[1]);
  return wxWords(g);
}
const fraction = (a, b) => ({ '1/4': 'one quarter', '1/2': 'one half', '3/4': 'three quarters', '1/8': 'one eighth', '3/8': 'three eighths', '5/8': 'five eighths', '7/8': 'seven eighths', '1/16': 'one sixteenth' })[a + '/' + b] || `${digits(a)} over ${digits(b)}`;

// ---- the free text after the weather
const ABBR = {
  ABV: 'above', ACFT: 'aircraft', ACT: 'active', ADZ: 'advise', ADZD: 'advised', ADVS: 'advise', ADZY: 'advisory', ADZYS: 'advisories', AFT: 'after', AGL: 'A G L', ALS: 'approach lights',
  ALSTG: 'altimeter setting', ALT: 'altitude', ALTM: 'altimeter', AMDT: 'amendment', APCH: 'approach', APCHS: 'approaches', APP: 'approach', APRX: 'approximately', ARPT: 'airport', ARR: 'arrival',
  ARRS: 'arrivals', ASOS: 'A sauce', ATC: 'A T C', ATIS: 'Atis', AUTH: 'authorized', AVBL: 'available', AVAIL: 'available', AWOS: 'A woss', BC: 'back course', BLW: 'below', BTN: 'between',
  CAT: 'category', CLNC: 'clearance', CLR: 'clearance', CLSD: 'closed', CNTR: 'center', CTC: 'contact', CTL: 'control', CTR: 'center', DEL: 'delivery', DEP: 'departure', DEPS: 'departures',
  DEPG: 'departing', DLA: 'delay', DLAS: 'delays', DLY: 'delay', DME: 'D M E', DSPLCD: 'displaced', DWPT: 'dew point', E: 'east', EFCT: 'effect', EFF: 'effective', EQUIP: 'equipment', EXP: 'expect',
  EXPC: 'expect', FAC: 'facility', FLT: 'flight', FREQ: 'frequency', FREQS: 'frequencies', FSS: 'F S S', FT: 'feet', GND: 'ground', GP: 'glide path', GPS: 'G P S', GS: 'glide slope', HAZ: 'hazardous',
  HLDG: 'holding', ILS: 'I L S', INFO: 'information', INOP: 'inoperative', INSTRS: 'instructions', INST: 'instrument', INT: 'intersection', INTXN: 'intersection', KT: 'knots', KTS: 'knots',
  LAHSO: 'land and hold short', LDG: 'landing', LGT: 'light', LGTS: 'lights', LLWAS: 'low level wind shear alert system', LLWS: 'low level wind shear', LNDG: 'landing', LOC: 'localizer',
  MAINT: 'maintenance', MALSR: 'approach lighting system', MDT: 'moderate', MIN: 'minimum', MSL: 'M S L', N: 'north', NDB: 'N D B', NM: 'miles', NOTAM: 'notice to airmen', NOTAMS: 'notices to airmen',
  OPR: 'operating', OPS: 'operations', OTS: 'out of service', PAPI: 'papi', PDC: 'pre departure clearance', PJE: 'parachute jumping', PPR: 'prior permission required', PRI: 'primary',
  RCVD: 'received', REQ: 'request', RNAV: 'R NAV', RNP: 'R N P', RPRT: 'report', RTE: 'route', RVR: 'R V R', RWY: 'runway', RWYS: 'runways', RY: 'runway', RYS: 'runways', RW: 'runway', HAZD: 'hazardous', NUM: 'numerous', NMRS: 'numerous', CRNS: 'cranes', ACTVTY: 'activity', ARPTS: 'airports',  S: 'south', SFC: 'surface', SIMUL: 'simultaneous',
  SVC: 'service', TA: 'transition altitude', TEMP: 'temperature', TFC: 'traffic', TFR: 'T F R', TKOF: 'takeoff', TWR: 'tower', TWY: 'taxiway', TWYS: 'taxiways', UNA: 'unable', UNAVBL: 'unavailable',
  UNLGTD: 'unlighted', UNUSBL: 'unusable', VCNTY: 'vicinity', VFR: 'V F R', IFR: 'I F R', VIS: 'visibility', VISBY: 'visibility', VOR: 'V O R', W: 'west', WI: 'within', WKND: 'weekend', WND: 'wind',
  WX: 'weather', WS: 'wind shear', WSHFT: 'wind shift', XNG: 'crossing', BRAKING: 'braking', FICON: 'field condition', DRY: 'dry', WET: 'wet', SFTY: 'safety', CRS: 'course', HDG: 'heading',
  ADSB: 'A D S B', TCAS: 'T CAS', UAS: 'drone', SWAP: 'severe weather avoidance plan', RQRD: 'required', RQST: 'request', ATTN: 'attention', INTL: 'international', CLRNC: 'clearance', PROC: 'procedure', TRML: 'terminal',
};
const runwayWords = (n, side) => digits(String(+n)) + (side ? ' ' + { L: 'left', R: 'right', C: 'center' }[side] : '');
const SHORT = new Set(['IN', 'ON', 'AT', 'OF', 'TO', 'NO', 'BY', 'IS', 'IT', 'OR', 'AS', 'BE', 'UP', 'SO', 'AN', 'IF', 'WE', 'DO', 'GO']);
function textWord(w, taxiCtx) {
  if (w !== w.toUpperCase()) return w;                                 // already words
  const u = w.toUpperCase();
  let m;
  if (ABBR[u] != null) return ABBR[u];
  if ((m = u.match(/^(\d{1,2})([LRC])$/))) return runwayWords(m[1], m[2]);                          // 22L
  if ((m = u.match(/^(\d{1,2})([LRC])\/(\d{1,2})([LRC])$/))) return runwayWords(m[1], m[2]) + ' and ' + runwayWords(m[3], m[4]);
  if ((m = u.match(/^(\d{4})Z$/))) return digits(m[1]) + ' zulu';
  if ((m = u.match(/^(\d{3})\.(\d{1,3})$/))) return digits(m[1]) + ' point ' + digits(m[2]);   // 127.65
  if (/^\d+$/.test(u)) return digits(u);
  if (/^[A-Z]\d{0,2}$/.test(u) && taxiCtx) return letter(u[0]) + (u.length > 1 ? ' ' + digits(u.slice(1)) : '');
  // ordinary words in lower case so the voice reads them as words; letter groups with no vowel (JFK, NY) are spelled
  if (!/^[A-Z]+$/.test(u)) return w.toLowerCase();
  return u.length > 2 && /[AEIOUY]/.test(u) || SHORT.has(u) ? u.toLowerCase() : u.length > 1 ? u.split('').join(' ') : u;
}
// Read the whole broadcast.
export function spokenDatis(text) {
  let s = String(text).replace(/\s+/g, ' ').trim().replace(/\b(\d) (\d\/\d{1,2}SM)\b/g, '$1_$2');
  s = s.replace(/\(([A-Z ]+)\)/g, '');                                // "(TWO NINER SIX FOUR)" repeats the altimeter
  s = s.replace(/\bRMK\b[^.]*/g, '');                               // METAR remarks are not read
  s = s.replace(/\bNOTAMS?\s*,?\s*\.{2,}/gi, 'NOTAMS. ').replace(/\.{2,}/g, '. ');
  const sentences = s.split(/(?<=\.)\s+|(?<=\.)(?=[A-Z])/);
  const out = [];
  for (let sent of sentences) {
    sent = sent.trim().replace(/\.$/, ''); if (!sent) continue;
    let m;
    // header: "JFK ATIS INFO Z 0251Z" (also "ARR INFO", "DEP INFO")
    if ((m = sent.match(/^([A-Z0-9]{3,4})\s+(ARR\s+|DEP\s+)?ATIS\s+INFO\s+([A-Z])\s+(\d{4})Z\b\s*(.*)$/))) {
      out.push(`${m[1]} ${m[2] ? (m[2].trim() === 'ARR' ? 'arrival ' : 'departure ') : ''}Atis information ${letter(m[3])}, ${digits(m[4])} zulu.`);
      if (!m[5]) continue; sent = m[5];
    }
    // "INFO Z" / "INFORMATION Z" at the end
    sent = sent.replace(/\bINFO(?:RMATION)?\s+([A-Z])\b/g, (_, c) => 'information ' + letter(c));
    // runs of two or more METAR groups (the weather) are decoded group by group and read as their own sentence
    const words = sent.split(/\s+/).filter(Boolean), mg = words.map(metarGroup);
    let text = [], taxi = false;
    const flush = () => { if (text.length) out.push(cap(text.join(' ').replace(/ ,/g, ',')) + '.'); text = []; };
    for (let i = 0; i < words.length;) {
      let j = i; while (j < words.length && mg[j] != null) j++;
      if (j - i >= 2) { flush(); out.push(cap(mg.slice(i, j).filter(Boolean).join(', ')) + '.'); i = j; continue; }
      const raw = words[i], comma = raw.endsWith(','), w = raw.replace(/,$/, '');
      const said = textWord(w, taxi);
      taxi = /^TWYS?$/i.test(w) || (taxi && /^(AND|[A-Z]\d{0,2})$/i.test(w));
      text.push(said + (comma ? ',' : '')); i++;
    }
    flush();
  }
  return out.join(' ');
}
// A raw METAR's weather groups as one spoken sentence (for fields with no D-ATIS): station, time, AUTO and remarks dropped.
export function spokenMetar(raw) {
  const g = String(raw || '').replace(/\b(\d) (\d\/\d{1,2}SM)\b/g, '$1_$2').replace(/\bRMK\b.*$/, '').trim().split(/\s+/).filter((w) => !/^(METAR|SPECI|AUTO|COR|NOSIG|\d{6}Z|[A-Z]{1,2}\d{1,2}[A-Z0-9]{0,2})$/.test(w) || metarGroup(w));
  const words = g.slice(/^[A-Z][A-Z0-9]{3}$/.test(g[0] || '') && !metarGroup(g[0]) ? 1 : 0).map(metarGroup).filter(Boolean);
  return words.length ? cap(words.join(', ')) + '.' : '';
}
const cap = (s) => s ? s[0].toUpperCase() + s.slice(1) : s;
