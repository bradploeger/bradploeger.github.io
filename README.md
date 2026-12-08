# Brad's Projects

Free tools and games that run entirely in the browser, hosted on GitHub Pages at
**https://bradploeger.github.io**.

## Tools

| Tool | Path | What it does |
| --- | --- | --- |
| Plotline Grapher | [`/tools/grapher/`](https://bradploeger.github.io/tools/grapher/) | Graphing calculator: functions, implicit equations (e.g. elliptic curves `y^2 = x^3 + ax + b`), modular equations (`... (mod p)`), parameter sliders, roots, intersections, table of values |
| BP-83 | [`/tools/bp83/`](https://bradploeger.github.io/tools/bp83/) | Plotline Grapher with a TI-83 style keypad and menus: home screen with `Ans`, lists and matrices; Func/Par/Pol/Seq graphing with TRACE, CALC and ZOOM; STAT editor, regressions, tests and plots; DISTR; DRAW commands and touch drawing tools; TI-BASIC programs (editor, interpreter, .8xp import); TVM solver. Built from the separate BP-83 app project (Capacitor) as one self-contained page |
| NEXRAD Volume Viewer | [`/tools/nexrad/`](https://bradploeger.github.io/tools/nexrad/) | 3D viewer for NEXRAD Level II radar volumes: decodes the file in the browser and shows it as points, a ray-marched volume, or reflectivity shells (REF, VEL, SW, ZDR, PHI, RHO). Loads latest or archived scans from NOAA's public AWS bucket, a local file, or the bundled Moore, OK 2013 sample in `tools/nexrad/samples/` |
| Airspace 3D | [`/tools/airspace/`](https://bradploeger.github.io/tools/airspace/) | 3D view of US airspace around any airport: Class B/C/D/E volumes and special use airspace from the FAA's open data, current TFRs, and live ADS-B traffic at true altitude. Click aircraft or volumes for details |

## Games

| Game | Path | What it does |
| --- | --- | --- |
| Fourteen States | [`/games/fourteen-states/`](https://bradploeger.github.io/games/fourteen-states/) | Appalachian Trail thru-hike survival game in the spirit of The Oregon Trail: age, direction, start date and gear, then food, fuel, phone, money, health, morale and pace. One self-contained page (engine, interface, pixel art and fonts inlined); saves to the browser's local storage. Hikes dated 2023 to now use the actual daily weather, requested by the player's browser from [NASA POWER](https://power.larc.nasa.gov) (CC BY 4.0, commercial use allowed). Paid sponsor listings go in the `BIZ` list near the top of the page's first script; the comment above it explains each field |

### Airspace 3D data

- **Airspace** comes straight from the FAA AIS ArcGIS services, which allow browser requests.
- **TFRs**: tfr.faa.gov doesn't, so `.github/workflows/tfr.yml` runs
  `tools/airspace/scripts/build-tfr.js` twice an hour and commits `tools/airspace/data/tfr.json`
  when the set of TFRs changes. Run it by hand with `node tools/airspace/scripts/build-tfr.js`,
  or from the Actions tab ("Refresh TFRs" → Run workflow).
- **Live traffic**: the free ADS-B feeds don't allow browser requests either, so live traffic goes
  through a small Cloudflare Worker, deployed at `https://ads-b.arkturis.com` (code and setup in
  [`tools/airspace/proxy/`](tools/airspace/proxy/README.md)). The same worker can start the TFR
  workflow on a timer, since GitHub's schedule is unreliable. A bundled snapshot of New York traffic
  (`tools/airspace/data/sample-traffic-nyc.json`) is the "Demo snapshot" option.

- **Forecast paths**: the viewer asks the relay for `?path=1` and draws the selected aircraft's path
  from it, out to 30 minutes (straight ahead where the feed's forecast stops).
- **Terrain**: elevation tiles from the [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) open dataset,
  read straight from the browser. The ground map is draped over it at the same vertical stretch as everything else.
- **Aircraft types**: `tools/airspace/data/aircraft-types.json` gives each ICAO type code a plain-English
  name and an icon shape. Rebuild it with `node tools/airspace/scripts/build-types.js` (names and shape
  lists are at the top of that script; codes come from ICAO Doc 8643 via the Mictronics database).

## Layout

```
index.html            Home page listing every tool and game
404.html              Shown for unknown URLs
assets/site.css       Shared styles for the home and 404 pages
assets/favicon.svg    Site icon
tools/<name>/index.html   One folder per tool, each a self-contained page
games/<name>/index.html   One folder per game, same rules
.github/workflows/    Scheduled jobs (TFR refresh for Airspace 3D)
.nojekyll             Serve files as-is (skip Jekyll processing)
```

Every tool is a single static HTML file. There is no build step and no server code.
BP-83's page is the exception in origin only: it's produced by `vite build` in the BP-83 app project and
committed here as one file with its scripts, styles and fonts inlined.
External libraries load from public CDNs (the grapher uses math.js 11.8.0 from cdnjs).
The NEXRAD viewer has its scripts (Three.js, the Level II decoder) inlined in its page.
Airspace 3D loads Three.js 0.170.0 from jsDelivr and reuses the NEXRAD viewer's map data; its
only moving parts outside the page are the TFR job and the optional relay described above.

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
