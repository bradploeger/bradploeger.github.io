# Flight Sim (preview)

**Scaled back, December 2026.** The full sim is moving to a standalone desktop app (Godot, for Steam). The web version
now keeps only the Cessna 150 and the Bell 206 and no longer draws 3D buildings, so it runs well in a browser. The
milestone notes below describe how it was built, including the aircraft that have since moved to the desktop app.

A browser flight sim built on the Airspace 3D data (`tools/airspace/core/`): FAA airspace and TFRs, real runways,
live ADS-B traffic and the departure field's current METAR, over streaming terrain and USGS imagery at true scale.
Unlisted for now (`noindex`, not linked from the home page): <https://bradploeger.com/games/flightsim/>.
Add `#KHPN` (or any identifier) to the address to pick the departure field.

## Milestone 1

- Cirrus SR22 only. Pick a US airport and runway (into-the-wind runway first) and start lined up on it.
- Flight model (`js/fdm.js`): 6-degree-of-freedom rigid body, coefficient aerodynamics with stall, flaps, trim,
  ground effect, a constant-speed propeller with altitude power lapse, spring-damper gear with brakes and nosewheel
  steering. Checked against published SR22 figures: about 1,100 ft ground roll, 1,300 fpm climb at Vy, 179 KTAS at
  8,000 ft full throttle, stall about 68 KIAS clean and 62 KIAS with full flaps.
- World (`js/terrain.js`): a quadtree of Web Mercator tiles around the camera (zoom 7 to 14), heights from Terrarium
  tiles on AWS, USGS imagery one zoom finer. Runways are flattened into the terrain and drawn with markings.
  A floating origin re-centers everything every 25 km.
- Airspace (`js/airspace.js`): Class B/C/D/E-surface, special use airspace and TFRs as walls, plus a readout of the
  airspace you are in and the next one ahead in the coming minute.
- Weather: METAR wind (stronger with height, gusts), visibility as haze, cloud layers at the reported bases,
  temperature and altimeter setting in the atmosphere model.
- Traffic: live aircraft within 40 nm, extrapolated between 10-second updates, labels and a traffic alert.

Controls are listed in the sim (press H). Gamepads use the standard mapping; for other joysticks, axes 0/1 are roll
and pitch, axis 2 rudder, axis 3 throttle.

## Milestone 2: radios and navigation

- Radio panel (`js/panel.js`, C hides it): COM1/COM2 and NAV1/NAV2 with active and standby frequencies, a transponder
  (code, STBY/ALT), the CDI source (GPS, NAV1, NAV2), GPS direct-to and a "nearby stations" list that tunes standby.
  The sim presets COM1 to the field's ATIS or AWOS, COM2 to the tower or CTAF and NAV1 to the nearest VOR.
- Frequencies (`tools/airspace/core/frequencies.js`): ATIS from the FAA open data, everything else from OurAirports.
  Navaids (`tools/airspace/core/navaids.js`): VORs, DMEs and NDBs from the FAA NavaidComponents layer, with magnetic
  variation. Stations are only received within line-of-sight range for your altitude.
- ATIS/AWOS (`js/radio.js`, `js/atis.js`): the station on a listened COM radio is read aloud by the browser's voice, from the
  airport's D-ATIS when it has one, otherwise built from the METAR (information letter, wind, weather, runway in use).
  The METAR groups are decoded and the abbreviations spelled out, so it reads the way a controller would say it.
  K mutes. "Load voice…" in the radio panel takes a Piper voice (the `.onnx` and its `.onnx.json`, picked together):
  it is kept in that browser's IndexedDB, never uploaded, and run in a worker (`js/piper-worker.js`, onnxruntime-web
  and the piper_phonemize WebAssembly build from jsDelivr), with a band-pass radio sound. "Forget" removes it.
- Navigation on the PFD: VOR course needle with TO/FROM, radial and DME (O / Shift+O turn the course), GPS course
  needle with distance, bearing and time to go, and GPS approaches. The FAA open data has no ILS frequencies, so an
  approach is a GPS-style 3° glide path to 50 ft over the chosen runway's threshold, with a glide path diamond.
- Headings on the PFD are magnetic. A warning shows when the transponder is off in Class B, Class C, the Mode C veil or
  above 10,000 ft.
- Moving map (`js/map.js`, M hides it, Z/X zoom): north up, airspace, airports and runways, VORs, traffic and the GPS
  course.

## Milestone 2.5: modular aircraft

- One sim state (`js/sim/state.js`, versioned): position (lat/lon, altitude and Earth-centred XYZ), attitude, air data,
  engines, systems, controls, nav and radios. The flight model writes it once a frame; everything else only reads it.
- Flight dynamics are pluggable (`js/sim/dynamics.js`), chosen by the aircraft's `kind`. Fixed wing today; rotorcraft,
  gliders and spacecraft get their own entries later without touching instruments or cockpits.
- Instruments are a library (`js/instruments/`): round gauges (airspeed, attitude, altimeter, turn coordinator, heading,
  vertical speed, tach, CDI) and glass screens (PFD, MFD with map and engine strip). Each one draws the sim state into
  its own canvas. Original designs, not copies of any maker's avionics.
- Aircraft packages (`js/aircraft/index.js`) name a flight model, an exterior, a cockpit (interior, panel slots,
  controls) and the panel configurations a player can pick. A configuration fills slots with instruments, or replaces a
  group of slots with one screen (the Cessna 150's six-pack becomes a glass PFD).
- The cockpit (`js/cockpit/`) frames the view with posts, roof, doors and the cowling, shows the panel with live
  instruments, and moves the controls with the pilot's hands on them: side yoke in the SR22, control wheel in the 150.
  I brings back the full-screen instrument overlay on top of the cockpit.
- New aircraft: Cessna 150, the free starter, with a six-pack or a glass retrofit (pick it under Panel in the hangar).

## Milestone 3: business jet and airliner

- Citation CJ4 and 737 MAX 8, each with its own flight model, exterior, cockpit and glass panel (three screens in the
  CJ4; five wide screens in the 737, with an engine and alerts display in the middle). Figures are approximations from
  published specifications.
- Turbofan engines in the flight model: spool-up time, idle thrust, thrust falling with altitude and Mach. The state
  carries N1, ITT/EGT and fuel flow per engine; the PFD shows Mach above 0.4.
- Wave drag past each wing's critical Mach, so the jets top out near their real cruise speeds.
- Retractable gear (G): takes several seconds, won't retract on the ground, and warns below 800 ft with the power back.
  A landing with the gear up is a crash. Speed brakes (/) add drag and spoil lift.
- Twin throttle levers and a gear handle in the cockpit; the chase camera backs off for bigger aircraft.

## Milestone 4: Bell 206 JetRanger

- A second dynamics module, `js/sim/rotor.js` (kind `rotor`), sharing the rigid body, contacts and integration with
  the fixed-wing model: rotor thrust from the collective, limited by the turbine's power (which falls with altitude);
  less thrust climbing into the rotor's own downwash, more in ground effect and through translational lift; disc
  blowback with speed; main rotor torque against the tail rotor and pedals; fin and stabilizer at the tail; skids.
- Controls: arrows are the cyclic, + / − the collective, Q / E the pedals. Keyboards center themselves, so a
  stability assist holds the attitude you let go at (lean the nose forward and release to fly forward).
- Checked headless: hovers at about 70% torque, about 105 KIAS flat out at sea level.
- Instruments: torque and a rotor/turbine dual tach join the library; the state carries torque, TOT, Ng, Nr and N2.
- Cockpit from the right seat with a low panel and a big view, cyclic and collective. A glass retrofit is offered.

## Milestone 5: SR-71 and the round Earth

- The world is the Earth unrolled around the floating origin (y is height above sea level). Every vertex drawn with
  three's materials drops by d²/2R from the camera (`js/curve.js`), so the ground falls away to a true horizon, and a
  sea-level floor reaches it beyond the loaded terrain. Up high the haze opens out and the sky darkens.
- The flight model turns the aircraft and its velocity with the local vertical as it travels over the curve
  (centrifugal relief is about 1.6% of g at Mach 3), and re-centering the origin corrects for converging meridians.
- Supersonic aerodynamics: lift slope by Prandtl-Glauert below Mach 1 and Ackeret above, supersonic drag due to lift,
  a transonic drag rise that eases off above Mach 1.1.
- High-Mach turbojets: inlet ram recovery that grows with Mach to about 3.3, afterburner above 80% throttle.
- SR-71: holds Mach 3.2 at 80,000 ft at full afterburner; lifts off near 230 KIAS. Limits are 450 KEAS, Mach 3.3
  and 427 °C inlet temperature (CIT), shown on a new Machmeter and on the PFD above Mach 1.

## Milestone 6: ATC and voice packs

- Tune COM1 to a tower, ground or clearance frequency and talk to it: the radio panel (C) lists what you can say
  there, and keys 1 to 5 send the same requests. Ground: radio check, ready to taxi, taxi to parking. Tower: ready for
  departure, staying in the pattern, inbound for landing, position reports. Approach: VFR flight following and
  cancelling it. Unicom fields get self-announce calls.
- Controllers use the airport's runway in use (from the live wind), the altimeter from the METAR, an assigned squawk,
  and speak up on their own: radar contact once you squawk it, traffic advisories from live ADS-B, cleared to land on
  a straight-in final, the handoff to departure, and "exit when able, contact ground" after landing. The transcript is
  in the radio panel; your callsign is set there too (default N123FS).
- ATC talking pauses the ATIS on the same radio.
- Voices, in order: a baked **voice pack** when it holds the words, a Piper model loaded from your device (Voice), and
  the browser's voice. A pack that lacks a few words (an airport's name, say) plays its clips and lets the browser voice
  fill in the gap.

### Baking a voice pack

`bake.html` turns a Piper voice (.onnx + .onnx.json) into a `.voicepack`: about 210 ATC phrases and words
(`VOCAB` in `js/voicepack.js`), plus any extra phrases you add (local airport names, say), as 8 kHz mu-law clips. A
full pack is under a megabyte and takes a few minutes to bake on a laptop. The model never leaves the page.

- **Private packs** (baked from your own voice): load them in the sim with ATC, Load pack. The pack is kept in that
  browser only (IndexedDB). Do not commit them here.
- **Public packs** ship with the game: put the file in `games/flightsim/voices/` and list it in `voices/index.json` as
  `[{ "file": "x.voicepack", "name": "…", "license": "…" }]`. The sim loads the first one when the player has no pack of
  their own. Only publish packs baked from voices whose license allows redistributing their output, and keep the
  license in the entry.

File format: `FSVP`, a little-endian uint32 header length, a JSON header
`{ v, name, license, rate: 8000, encoding: "mulaw", clips: { phrase: [offset, samples] } }`, then the samples.

## Coming next

To be planned: the milestones after ATC are not set yet.
