# Flight Sim (preview)

A browser flight sim built on the Airspace 3D data (`tools/airspace/core/`): FAA airspace and TFRs, real runways,
live ADS-B traffic and the departure field's current METAR, over streaming terrain and USGS imagery at true scale.
Unlisted for now (`noindex`, not linked from the home page): <https://bradploeger.com/games/flightsim/>.
Add `#KHPN` (or any identifier) to the address to pick the departure field.

## Milestone 1 (this version)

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

## Coming next

Radios and navigation (COM/NAV, spoken ATIS, VOR/ILS, GPS), the Citation CJ4 and 737 MAX 8, the Bell 206, the SR-71,
and ATC with a recorded voice.
