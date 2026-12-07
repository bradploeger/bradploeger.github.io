#!/usr/bin/env node
// Builds data/aircraft-types.json: ICAO type code -> [plain-English name, icon shape, kind].
// Source: ICAO Doc 8643 type designators as compiled by the Mictronics / readsb aircraft database.
//   node tools/airspace/scripts/build-types.js [local copy of types.json]
// Only needed when new aircraft types appear. Names below in NAMES win over the source list.
const fs = require('fs'), path = require('path');
const SRC = 'https://raw.githubusercontent.com/Mictronics/readsb-protobuf/dev/webapp/src/db/types.json';

const table = (s) => Object.fromEntries(s.trim().split('\n').map((l) => { const i = l.trim().indexOf(' '); return [l.trim().slice(0, i), l.trim().slice(i + 1)]; }));
const NAMES = table(`
  A306 Airbus A300-600
  A30B Airbus A300
  A337 Airbus Beluga XL
  A3ST Airbus Beluga
  E170 Embraer E170
  E75L Embraer E175
  E75S Embraer E175
  E190 Embraer E190
  E195 Embraer E195
  E275 Embraer E175-E2
  E290 Embraer E190-E2
  E295 Embraer E195-E2
  E135 Embraer ERJ 135
  E145 Embraer ERJ 145
  E45X Embraer ERJ 145XR
  E35L Embraer Legacy 600
  E50P Embraer Phenom 100
  E55P Embraer Phenom 300
  E545 Embraer Praetor 500 / Legacy 450
  E550 Embraer Praetor 600 / Legacy 500
  E110 Embraer Bandeirante
  E120 Embraer Brasilia
  CRJ1 Bombardier CRJ100
  CRJ2 Bombardier CRJ200
  CRJ7 Bombardier CRJ700
  CRJ9 Bombardier CRJ900
  CRJX Bombardier CRJ1000
  CL30 Bombardier Challenger 300
  CL35 Bombardier Challenger 350
  CL60 Bombardier Challenger 600 series
  GLEX Bombardier Global Express / 6000
  GL5T Bombardier Global 5000
  GL7T Bombardier Global 7500
  GLF2 Gulfstream II
  GLF3 Gulfstream III
  GLF4 Gulfstream IV / G450
  GLF5 Gulfstream V / G550
  GLF6 Gulfstream G650
  GA4C Gulfstream G400
  GA8C Gulfstream G800
  ASTR Gulfstream G100 / Astra
  C25A Cessna Citation CJ2
  C25B Cessna Citation CJ3
  C25C Cessna Citation CJ4
  C25M Cessna Citation M2
  C500 Cessna Citation I
  C501 Cessna Citation I/SP
  C510 Cessna Citation Mustang
  C525 Cessna CitationJet CJ1
  C550 Cessna Citation II
  C551 Cessna Citation II/SP
  C55B Cessna Citation Bravo
  C560 Cessna Citation V / Ultra / Encore
  C56X Cessna Citation Excel / XLS
  C650 Cessna Citation III / VI / VII
  C680 Cessna Citation Sovereign
  C68A Cessna Citation Latitude
  C700 Cessna Citation Longitude
  C750 Cessna Citation X
  BE40 Beechcraft Beechjet 400 / Hawker 400
  H25A Hawker 125
  H25B Hawker 800 series
  H25C Hawker 1000
  HA4T Hawker 4000
  PRM1 Beechcraft Premier I
  HDJT HondaJet
  EA50 Eclipse 500 / 550
  SF50 Cirrus Vision Jet
  SR20 Cirrus SR20
  SR22 Cirrus SR22
  S22T Cirrus SR22T
  P28A Piper Cherokee / Warrior / Archer
  P28B Piper Dakota / Cherokee 235
  P28R Piper Arrow
  P28T Piper Turbo Arrow IV
  P28U Piper Arrow IV
  P32R Piper Lance / Saratoga
  P32T Piper Lance II
  PA18 Piper Super Cub
  PA22 Piper Tri-Pacer
  PA23 Piper Apache
  PA24 Piper Comanche
  PA27 Piper Aztec
  PA30 Piper Twin Comanche
  PA31 Piper Navajo / Chieftain
  PA32 Piper Cherokee Six / Saratoga
  PA34 Piper Seneca
  PA38 Piper Tomahawk
  PA44 Piper Seminole
  PA46 Piper Malibu / Mirage
  P46T Piper Meridian / M500
  M600 Piper M600
  PAY1 Piper Cheyenne I
  PAY2 Piper Cheyenne II
  PAY3 Piper Cheyenne III
  PAY4 Piper Cheyenne 400
  J3 Piper J-3 Cub
  BE10 Beechcraft King Air 100
  BE20 Beechcraft King Air 200
  B350 Beechcraft King Air 350
  BE30 Beechcraft King Air 300
  BE9L Beechcraft King Air 90
  BE9T Beechcraft King Air F90
  BE99 Beechcraft Model 99 Airliner
  B190 Beechcraft 1900
  BE33 Beechcraft Bonanza 33 / Debonair
  BE35 Beechcraft Bonanza (V-tail)
  BE36 Beechcraft Bonanza 36
  BT36 Beechcraft Turbo Bonanza 36
  BE55 Beechcraft Baron 55
  BE58 Beechcraft Baron 58
  BE76 Beechcraft Duchess
  DA40 Diamond DA40
  DA42 Diamond DA42 Twin Star
  DA62 Diamond DA62
  DV20 Diamond DV20 Katana
  C172 Cessna 172 Skyhawk
  C72R Cessna 172RG Cutlass
  C82R Cessna 182RG Skylane
  C82S Cessna T182 Turbo Skylane
  C182 Cessna 182 Skylane
  C208 Cessna 208 Caravan
  C206 Cessna 206 Stationair
  C210 Cessna 210 Centurion
  P210 Cessna P210 Pressurized Centurion
  C421 Cessna 421 Golden Eagle
  C408 Cessna SkyCourier
  C441 Cessna Conquest II
  C425 Cessna Conquest I
  PC12 Pilatus PC-12
  PC24 Pilatus PC-24
  TBM7 Daher TBM 700
  TBM8 Daher TBM 850
  TBM9 Daher TBM 900 series
  M20P Mooney M20
  M20T Mooney M20 Turbo
  AC11 Rockwell Commander 112 / 114
  AA5 Grumman Tiger / Cheetah
  SW4 Fairchild Metroliner
  AT43 ATR 42-300
  AT45 ATR 42-500
  AT46 ATR 42-600
  AT72 ATR 72-200
  AT75 ATR 72-500
  AT76 ATR 72-600
  DH8A De Havilland Dash 8-100
  DH8B De Havilland Dash 8-200
  DH8C De Havilland Dash 8-300
  DH8D De Havilland Dash 8 Q400
  DHC2 De Havilland Beaver
  DHC3 De Havilland Otter
  DH3T De Havilland Turbo Otter
  DHC6 De Havilland Twin Otter
  SF34 Saab 340
  SB20 Saab 2000
  F2TH Dassault Falcon 2000
  FA10 Dassault Falcon 10 / 100
  FA20 Dassault Falcon 20 / 200
  R22 Robinson R22
  R44 Robinson R44
  R66 Robinson R66
  AS50 Airbus H125 / AStar
  AS55 Airbus TwinStar
  AS65 Airbus Dauphin
  EC20 Airbus H120
  EC30 Airbus H130
  EC35 Airbus H135
  EC45 Airbus H145
  EC55 Airbus H155
  EC75 Airbus H175
  B06 Bell 206 JetRanger
  B06T Bell 206 Twin Ranger
  B407 Bell 407
  B429 Bell 429
  B505 Bell 505 Jet Ranger X
  UH1 Bell UH-1 Huey
  A109 Leonardo AW109
  A119 Leonardo AW119 Koala
  A139 Leonardo AW139
  A169 Leonardo AW169
  A189 Leonardo AW189
  S76 Sikorsky S-76
  S92 Sikorsky S-92
  H60 Sikorsky Black Hawk / Seahawk
  H47 Boeing CH-47 Chinook
  H64 Boeing AH-64 Apache
  H500 MD Helicopters MD 500
  C17 Boeing C-17 Globemaster III
  C130 Lockheed C-130 Hercules
  C30J Lockheed C-130J Super Hercules
  C5M Lockheed C-5M Super Galaxy
  K35R Boeing KC-135 Stratotanker
  F18H Boeing F/A-18 Hornet
  F18S Boeing F/A-18 Super Hornet
  F35 Lockheed Martin F-35 Lightning II
  VF35 Lockheed Martin F-35B Lightning II
  F5 Northrop F-5 Tiger II
  F4 McDonnell Douglas F-4 Phantom II
  TEX2 Beechcraft T-6 Texan II
  HAWK BAE Hawk / T-45 Goshawk
  DC3 Douglas DC-3
  CONI Lockheed Constellation
  GLID Glider
  BALL Balloon
  SHIP Airship
  GYRO Gyroplane
  ULAC Ultralight aircraft
  UHEL Ultralight helicopter
  DRON Drone
`);
const set = (s) => new Set(s.trim().split(/\s+/));
// Jets need sorting by hand: the ICAO list only says "landplane, 2 jet engines".
const WIDE = set('A306 A30B A310 A332 A333 A337 A338 A339 A359 A35K A3ST B762 B763 B764 B772 B773 B778 B779 B77L B77W B788 B789 B78X DC10 MD11 L101');
const WIDE4 = set('A342 A343 A345 A346 A388 B741 B742 B743 B744 B748 B74R B74S BLCF IL86 IL96');
const NARROW = set('A318 A319 A320 A321 A19N A20N A21N B37M B38M B39M B3XM B732 B733 B734 B735 B736 B737 B738 B739 B752 B753 BCS1 BCS3 C919 MC23 T204');
const REGIONAL = set('E170 E75L E75S E190 E195 E275 E290 E295 MRJ7 MRJ9 SU95 A148 A158');
const REGIONAL_R = set('CRJ1 CRJ2 CRJ7 CRJ9 CRJX E135 E145 E45X AJ27 F70 F28 J328 YK40');   // engines at the tail
const NARROW_R = set('B712 B721 B722 R721 R722 BA11 DC91 DC92 DC93 DC94 DC95 F100 MD81 MD82 MD83 MD87 MD88 MD90 T134 T154 T334 YK42');
const NARROW4 = set('B461 B462 B463 RJ1H RJ70 RJ85 B701 B703 B720 DC85 DC86 DC87 IL62');
const MIL4W = set('A124 A225 C17 C5M C141 IL76 A50 Y20 B52 SLCH VMT');
const MIL4 = set('K35E K35R C135 R135 W135 E3CF E3TF E6 KE3 P1 C15');
const MIL2 = set('P8 E737 C1 AN72 A743 A178 E390 S3');
const MIL2W = set('E767 KC2');
const BIZ = set(`ASTR BE40 BE4W C25A C25B C25C C25M C500 C501 C510 C525 C526 C550 C551 C55B C560 C56X C650 C680 C68A C700 C750 CL30 CL35 CL60 E35L E50P E545 E550 E55P
  EA40 EA50 ELIT EVIC F2TH F900 FA10 FA20 FA50 FA6X FA7X FA8X FJ10 G150 G250 G280 GA3C GA4C GA5C GA6C GA7C GA8C GALX GL5T GL7T GLEX GLF2 GLF3 GLF4 GLF5 GLF6 GSPN H25A H25B H25C
  HA4T HDJT HF20 JCOM L29A L29B LJ23 LJ24 LJ25 LJ28 LJ31 LJ35 LJ40 LJ45 LJ55 LJ60 LJ70 LJ75 LJ85 MU30 MS76 PA47 PC24 PRM1 S601 SBR1 SBR2 SF50 SJ30 SP33 WW23 WW24 A700 DJET LAR1 LEOP VANT CAJ MH02 TJET SJET S716`);
const PROPLINER = set('AT43 AT44 AT45 AT46 AT72 AT73 AT75 AT76 DH8A DH8B DH8C DH8D SF34 SB20 B190 BE99 E120 E110 SW4 JS31 JS32 JS41 D328 F50 F27 SH33 SH36 CVLT');

function classify(code, cls) {
  const k = cls[0], n = cls[1], e = cls[2];
  if (code === 'GLID') return ['glider', 'Glider'];
  if (['BALL', 'SHIP', 'PARA', 'DRON', 'FFLO', 'EMER', 'SERV', 'TWR', 'GND', 'VFHC', 'ZZZZ'].includes(code)) return ['other', ''];
  if (k === 'H') return ['heli', n === '1' || n === '0' ? 'Helicopter' : (n === '2' ? 'Twin' : 'Three') + '-engine helicopter'];
  if (k === 'G') return ['heli', 'Gyroplane'];
  if (k === 'R' || k === 'T') return ['twin', 'Tiltrotor'];
  if (WIDE.has(code)) return ['wide', 'Wide-body airliner'];
  if (WIDE4.has(code)) return ['wide4', 'Four-engine wide-body airliner'];
  if (NARROW.has(code)) return ['narrow', 'Narrow-body airliner'];
  if (REGIONAL.has(code)) return ['narrow', 'Regional jet'];
  if (REGIONAL_R.has(code)) return ['rjet', 'Regional jet'];
  if (NARROW_R.has(code)) return ['rjet', 'Narrow-body airliner'];
  if (NARROW4.has(code)) return ['narrow4', 'Four-engine narrow-body airliner'];
  if (MIL4W.has(code)) return ['wide4', 'Large military or cargo jet'];
  if (MIL4.has(code)) return ['narrow4', 'Four-engine military jet'];
  if (MIL2.has(code)) return ['narrow', 'Military jet'];
  if (MIL2W.has(code)) return ['wide', 'Military wide-body jet'];
  if (BIZ.has(code)) return ['bizjet', 'Business jet'];
  if (e === 'J' || e === 'R') return ['fighter', 'Military or experimental jet'];
  const prop = e === 'T' ? 'turboprop' : e === 'E' ? 'electric aircraft' : 'propeller plane';
  if (PROPLINER.has(code)) return ['twin', 'Turboprop airliner'];
  if (n === '2') return ['twin', 'Twin-engine ' + prop];
  if (+n > 2) return ['prop4', (n === '3' ? 'Three' : n === '4' ? 'Four' : 'Multi') + '-engine ' + prop];
  return ['single', n === '0' ? 'Light aircraft' : 'Single-engine ' + prop];
}
// "CESSNA 172 Skyhawk" -> "Cessna 172 Skyhawk": only the leading all-capitals maker name changes.
const KEEP = set('ATR BAC IAI PZL MBB CASA FMA SAI AIDC HESA TAI UTVA ICA AAK BRM MSW WAR ATG IAR KF LET MIL PIK');
const ALWAYS = set('LET MIL');
function friendly(code, raw) {
  if (NAMES[code]) return NAMES[code];
  const w = raw.split(' '); let i = 0;
  for (; i < w.length && /^[A-Z][A-Z'’_-]+$/.test(w[i]); i++) w[i] = w[i].split(/([-_])/).map((s) => s.length < 3 || (KEEP.has(s) && !ALWAYS.has(s)) ? s : s[0] + s.slice(1).toLowerCase()).join('').replace('_', '-').replace(/^Mcd/, 'McD');
  return w.join(' ').replace(/\s+/g, ' ').replace(/^DE /, 'De ').replace(/^Beech /, 'Beechcraft ').replace(/^Vans /, 'Van’s ').replace(/^Airbus A-(\d)/, 'Airbus A$1').replace(/^McDonnell-Douglas/, 'McDonnell Douglas').trim();
}
(async () => {
  const src = process.argv[2] ? JSON.parse(fs.readFileSync(process.argv[2], 'utf8')) : await (await fetch(SRC)).json();
  const out = {};
  for (const code of Object.keys(src).sort()) {
    const [raw, cls] = src[code], name = friendly(code, raw || '');
    if (!name) continue;
    out[code] = [name, ...classify(code, cls)];
  }
  const missing = Object.keys(NAMES).filter((c) => !out[c]); if (missing.length) console.warn('Names for codes not in the source list:', missing.join(' '));
  const file = path.join(__dirname, '..', 'data', 'aircraft-types.json');
  fs.writeFileSync(file, '{\n' + Object.entries(out).map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v)).join(',\n') + '\n}\n');
  console.log(Object.keys(out).length + ' types written to ' + file);
})();
