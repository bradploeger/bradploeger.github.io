# Brad's Projects

Free tools and games that run entirely in the browser, plus description pages for upcoming apps and games, hosted on GitHub Pages at
**https://bradploeger.com**.

## Tools

| Tool | Path | What it does |
| --- | --- | --- |
| Plotline Grapher | [`/tools/grapher/`](https://bradploeger.com/tools/grapher/) | Graphing calculator: functions, implicit equations (e.g. elliptic curves `y^2 = x^3 + ax + b`), modular equations (`... (mod p)`), parameter sliders, roots, intersections, table of values |
| NEXRAD 3D Weather Radar | [`/tools/nexrad/`](https://bradploeger.com/tools/nexrad/) | Opens on a live 3D view of the whole lower 48 (the National Weather Service's MRMS mosaic, from `/v2/storms/us` on `msclo.arkturis.com`); tapping a spot opens the nearest radar. For single radars it's a 3D viewer for NEXRAD Level II volumes: it decodes the file in the browser and shows it as points, a ray-marched volume, or reflectivity shells (REF, VEL, SW, ZDR, PHI, RHO). Loads latest or archived scans from NOAA's public AWS bucket, a local file, or the bundled Moore, OK 2013 sample in `tools/nexrad/samples/` |
| Airspace 3D | [`/tools/airspace/`](https://bradploeger.com/tools/airspace/) | 3D view of US airspace around any airport: Class B/C/D/E volumes and special use airspace from the FAA's open data, current TFRs, and live ADS-B traffic at true altitude. Click aircraft or volumes for details |
| E6B Flight Computer | [`/tools/e6b/`](https://bradploeger.com/tools/e6b/) | E6B flight computer as an installable, offline web app: wind triangle, find the wind, time/speed/distance, fuel, pressure/density/true altitude, TAS and Mach (compressible, good for jets), runway wind components, climb and descent, turns, off-course, fuel weight, conversions, weight and balance, plus an interactive analog wheel (wind side and slide-rule side) with step-by-step guides. The flight sim opens it as an overlay (J) and can fill it from the aircraft |
| Planetarium | [`/tools/planetarium/`](https://bradploeger.com/tools/planetarium/) | The sky from any place on Earth at any date and time, drawn from the Hipparcos catalog as star tiles (rendered by [star-tiles](https://github.com/bradploeger/star-tiles), colored by each star's B−V index). Sun, Moon and planets at their true position, size and phase from Astronomy Engine; constellation lines and names; a procedural treeline horizon; and solar and lunar eclipses with corona, Baily's beads and Earth's shadow. Buttons find the next eclipse visible from where you are. Click any star, planet, the Sun or the Moon for a panel giving its distance, size, brightness and the origin of its name — including the three stars Gus Grissom named for the Apollo 1 crew, which this site lists as Navi, Regor and Dnoces. Two historic supernovae are in place as well: SN 1054, whose remnant is the Crab Nebula, and the brighter SN 1006, each rising, blazing and fading on the timetable the chronicles record. Click any of the 477 named bodies and it will say its own name aloud, in my voice, with the respelling written underneath. Click a constellation and it gives the origin of the name and draws the figure in 3D from real Hipparcos distances: turn it away from Earth and the pattern falls apart, because a constellation is a line of sight and not a thing |
| Every Amtrak Train | [`/tools/trains/`](https://bradploeger.com/tools/trains/) | Nationwide train map with two views that morph into each other: real track geography (tilted in 3D with solid train cars, or flat) and a subway-style diagram. Ride along follows a train down the line. The visitor's browser polls the community [Amtraker](https://amtraker.com) feed every minute for live positions and falls back to the timetable when it can't connect. Tracks and timetable come from Amtrak's GTFS feed dated 2026-12-22 and are bundled in the page, so refresh them when Amtrak changes its schedule. Car counts are each line's typical make-up, not the day's actual train; edit them in `KIT`. Unofficial: keep the note under the line list |

## Apps

Description pages only. Both are listed as coming soon to the App Store and Google Play.

| App | Path | What it is |
| --- | --- | --- |
| SkyTag | [`/apps/skytag/`](https://bradploeger.com/apps/skytag/) | Labels live aircraft in the phone's camera view, with Airspace 3D built in as its 3D view |
| BP-83 | [`/apps/bp83/`](https://bradploeger.com/apps/bp83/) | Graphing calculator with a TI-83 style keypad. The playable web version that used to be at `/tools/bp83/` is in git history (last in commit `54f2cfe`); that address now redirects here |

## Games

| Game | Path | What it does |
| --- | --- | --- |
| Fourteen States | [`/games/fourteen-states/`](https://bradploeger.com/games/fourteen-states/) | Appalachian Trail thru-hike survival game in the spirit of The Oregon Trail: age, direction, start date and gear, then food, fuel, phone, money, health, morale and pace. One self-contained page (engine, interface, pixel art and fonts inlined); saves to the browser's local storage. Hikes dated 2023 to now use the actual daily weather, requested by the player's browser from [NASA POWER](https://power.larc.nasa.gov) (CC BY 4.0, commercial use allowed). Paid sponsor listings go in the `BIZ` list near the top of the page's first script; the comment above it explains each field |
| The Long Roll | [`/games/the-long-roll/`](https://bradploeger.com/games/the-long-roll/) | Description page for the Civil War real-time strategy game, coming soon to Steam |

## Research

| Project | Path | What it is |
| --- | --- | --- |
| BNCHMRK | [`/research/bnchmrk/`](https://bradploeger.com/research/bnchmrk/) | Description page for the phone-only float-RTK rover: satellite voting, photo matching and star sights, with the field results so far. Source: [github.com/bradploeger/bnchmrk](https://github.com/bradploeger/bnchmrk) |

## IoT

| Project | Link | What it is |
| --- | --- | --- |
| LCARS Lights | [github.com/bradploeger/LCARS-lights](https://github.com/bradploeger/LCARS-lights) | MicroPython firmware for a Raspberry Pi Pico W driving a WS2812B LED strip: LCARS-style web control page, 61 patterns, physical on/off switch, local Alexa support, and a Home Assistant integration (installable through HACS). The card links straight to the repository; keep the trademark note under it on the home page |

## Writing

| Page | Path | What it is |
| --- | --- | --- |
| Pond Mountain | [`/pond-mountain/`](https://bradploeger.com/pond-mountain/) | Page for Brad's novel, with a button that emails him to join the list. No form and no list service: he keeps the addresses himself |
| A Personal Manifesto | [`/manifesto/`](https://bradploeger.com/manifesto/) | Brad's manifesto on privacy, freedom, transparency and authenticity. Linked from the About section and the home page footer |

## Unlisted

Not linked from the home page and marked `noindex`. Share the address directly.

| Page | Path | What it does |
| --- | --- | --- |
| Flight Sim (preview) | [`/games/flightsim/`](https://bradploeger.com/games/flightsim/) | Browser flight sim on the Airspace 3D data: FAA airspace and TFRs, real runways, live traffic and the departure field's METAR over streaming terrain and imagery. Milestone 1 flies the Cirrus SR22; see [`games/flightsim/README.md`](games/flightsim/README.md) |
| BTS | [`/bts/`](https://bradploeger.com/bts/) | Three Georgia land title tools on one page: a metes and bounds checker that also reads scanned deeds in the browser, a prior title file finder with made-up files, and a map of the state's counties, militia districts and land lots. See [`bts/README.md`](bts/README.md) |
| Grand ATLien Voices | [`/voices/`](https://bradploeger.com/voices/) | Voice recorder for the rafting game: a friend records a spoken consent line and up to 137 prompts, which are trimmed, checked for level and saved in their browser (IndexedDB). It exports a zip with 22,050 Hz mono WAVs, an LJSpeech `metadata.csv` for Piper training, a 15-second `reference.wav` for zero-shot cloning (Chatterbox) and the consent recording. Nothing is uploaded |
| Narrator Voice | [`/voices/narrator/`](https://bradploeger.com/voices/narrator/) | Second recording set for Brad's own Piper voice: 254 new prompts written for reading stories aloud (story sentences, questions and exclamations, numbers, and the place names of Pond Mountain). Same recorder as Grand ATLien Voices, with its own browser storage and `nv_` clip IDs, so its `metadata.csv` combines with a first set's `cv_` clips without clashes. Nothing is uploaded |

### Airspace 3D data

- **Airspace** comes straight from the FAA AIS ArcGIS services, which allow browser requests.
- **TFRs**: tfr.faa.gov doesn't, so a Cloudflare Worker, the TFR relay at `https://tfr.arkturis.com/tfr`,
  builds the TFR list and keeps it for up to 30 minutes (code and setup in
  [`tools/airspace/proxy/tfr-worker/`](tools/airspace/proxy/tfr-worker/README.md)). If the relay can't
  be reached, the viewer uses `tools/airspace/data/tfr.json`, a fallback copy refreshed by hand with
  `node tools/airspace/scripts/build-tfr.js` or the "Refresh TFRs" workflow (Actions tab → Run workflow).
- **Live traffic**: the free ADS-B feeds don't allow browser requests either, so live traffic comes
  from `https://msclo.arkturis.com`, the feed server of MSCLO, the aircraft position forecaster
  ([bradploeger/aircraft-position-forecaster](https://github.com/bradploeger/aircraft-position-forecaster)).
  To run a relay of your own, use the Cloudflare Worker in
  [`tools/airspace/proxy/`](tools/airspace/proxy/README.md). A bundled snapshot of New York traffic
  (`tools/airspace/data/sample-traffic-nyc.json`) is the "Demo snapshot" option.

- **Forecast paths**: the viewer asks the relay for `?path=1` and draws the selected aircraft's path
  from it, out to 30 minutes (straight ahead where the feed's forecast stops).
- **App mode**: `?app` shows only the scene, controlled by a phone app around it. Commands, events and the bundling
  script are described in [`tools/airspace/app/README.md`](tools/airspace/app/README.md).
- **Terrain**: elevation tiles from the [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) open dataset,
  read straight from the browser. The ground map is draped over it at the same vertical stretch as everything else.
- **Aircraft types**: `tools/airspace/data/aircraft-types.json` gives each ICAO type code a plain-English
  name and an icon shape. Rebuild it with `node tools/airspace/scripts/build-types.js` (names and shape
  lists are at the top of that script; codes come from ICAO Doc 8643 via the Mictronics database).

## Layout

```
index.html            Home page listing every tool, app and game
404.html              Shown for unknown URLs
assets/site.css       Shared styles for the home, 404 and description pages
assets/favicon.svg    Site icon
tools/<name>/index.html   One folder per tool, each a self-contained page
apps/<name>/index.html    One folder per app: a description page using site.css
games/<name>/index.html   One folder per game, same rules
research/<name>/index.html   One folder per research project: a description page using site.css
.github/workflows/    Manual job: refresh the fallback TFR copy for Airspace 3D
.nojekyll             Serve files as-is (skip Jekyll processing)
```

Every tool is a single static HTML file. There is no build step and no server code.
External libraries load from public CDNs (the grapher uses math.js 11.8.0 from cdnjs).
NEXRAD 3D Weather Radar has its scripts (Three.js, the Level II decoder) inlined in its page.
Airspace 3D loads Three.js 0.170.0 from jsDelivr and reuses NEXRAD 3D Weather Radar's map data; its
only moving parts outside the page are the TFR and traffic relays described above.
Planetarium is the one tool with files beside its page: it keeps Three.js and Astronomy Engine in
`tools/planetarium/js/` rather than loading them from a CDN, so it makes no third-party requests, and
its star tiles live in `tools/planetarium/tiles/` (a 30° level, plus a 10° level packed nine tiles
to a PNG atlas so a zoomed-in view fetches a handful of files instead of hundreds).

## Adding a tool or game

Games work the same way as tools: use `games/<name>/` and the list under "Games" in `index.html`.

1. Create `tools/<name>/index.html`. Link back home with `<a href="/">← Brad's Projects</a>`
   and add `<link rel="icon" href="/assets/favicon.svg">` in the head.
2. In `index.html`, copy the existing `<li>` inside `<ul class="tools">`, point its `href`
   at `/tools/<name>/`, and update the title, description, tags and preview SVG.
3. Add a row to the table above, then commit and push. GitHub Pages republishes within a minute or two.

## Running locally

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

Links use root-relative paths (`/tools/...`), so open the site through a local server
rather than double-clicking the files.

## Manifesto

I build every project by the principles in my personal manifesto on privacy, freedom, transparency and authenticity. Every tool and game on this site runs in your browser with no accounts, trackers or ads, and the site publishes the manifesto at [/manifesto/](https://bradploeger.com/manifesto/). Read the full text in [MANIFESTO.md](MANIFESTO.md) or at [bradploeger.com/manifesto](https://bradploeger.com/manifesto/).

## License and policies

Content and code here are [CC BY 4.0](LICENSE.md) unless noted. The site's [privacy policy](https://bradploeger.com/privacy/) and [terms of use](https://bradploeger.com/terms/) live in `privacy/` and `terms/`; keep them in step with each project's own privacy note and disclaimers when either changes.
