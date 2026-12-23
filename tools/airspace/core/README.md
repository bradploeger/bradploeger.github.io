# Airspace 3D core

Data code shared by Airspace 3D (`tools/airspace/`) and the flight sim (`games/flightsim/`), as plain ES modules
with no build step. The viewer page still carries its own copy of this logic; it moves over to these modules later.

| Module | What it does |
| --- | --- |
| `geo.js` | Projection (azimuthal equidistant, km), bounding boxes, Web Mercator tile math, point-in-polygon |
| `net.js` | `getJSON` with a timeout |
| `faa.js` | FAA AIS ArcGIS queries: airport lookup, airports with runways near a point, airspace volumes, `volContains` |
| `tfr.js` | TFRs from the TFR relay (with the repo copy as fallback) as airspace volumes |
| `weather.js` | METAR and D-ATIS through the TFR worker (weather.gov fallback), METAR decoder |
| `traffic.js` | Live ADS-B traffic from the forecaster feed |
| `frequencies.js` | Airport frequencies: FAA ATIS plus OurAirports tower, ground, CTAF, AWOS and more |
| `radar-worker.js` | Web Worker: decodes a NEXRAD Level II file and fills a 3D box of reflectivity around an area |
| `navaids.js` | VORs, DMEs and NDBs near a point (FAA NavaidComponents) |
