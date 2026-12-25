# Airspace 3D inside a phone app

The Airspace 3D page has an **app mode**: only the 3D scene and the map credit show, and the host app (iOS or
Android) draws the controls, sends in the traffic and gets events back. The website is unaffected.

- Try it in a browser: open `tools/airspace/?app`, then in the console `airspace.set({ source: 'demo' })`.
- Build the copy to bundle in an app: `node tools/airspace/scripts/build-app.js [folder]`. It is always in app mode and
  includes three.js, the fonts and the data files, so the app downloads no code. The default folder, `dist-app/`, isn't kept in git.

## Commands: `window.airspace`

| Command | What it does |
| --- | --- |
| `goTo(where, { radius })` | `'KDEN'`, `'Denver'` or `{ lat, lon }`; radius 30, 60, 100 or 150 nm. A promise: `false` if not found |
| `setTraffic(feed)` | The forecaster's JSON for the area, as text or an object. `false` if it was ignored |
| `setClouds(base64)` | The forecaster's 3D clouds and rain for the area (`/v2/clouds/3d/{lat}/{lon}/{nm}`, gzip removed), as base64 text; `null` clears them. `false` if it wasn't a whole answer. Send it again for each new area and every 5 minutes; clouds older than 25 minutes are taken down |
| `select({ hex, look })` | Selects an aircraft; `look: true` aims the camera at it. `false` means it isn't there yet: it is selected if it shows up within a minute |
| `select({ airport })`, `select({ airspace })`, `select(null)` | An airport by identifier, a volume by the `id` from its event, or nothing |
| `set({ ... })` | Changes settings and returns the names it didn't accept |
| `view('overview' / 'top' / 'side')` | Moves the camera |
| `setInsets({ top, right, bottom, left })` | Edges covered by the app's controls, in CSS pixels; the scene centers in what's left |
| `setViewer({ lat, lon, altFt, look, up, tanX, tanY, rangeNm })` | Marks where the person is and draws the part of the sky the phone is pointed at. `look` and `up` are `[east, north, up]` from true north; `tanX`, `tanY` are the tangents of half the picture's width and height. Call it several times a second as the phone moves; `null` removes it |
| `pause(true / false)` | Stops drawing while another screen covers it |
| `state()` | The area, selection, aircraft count and every setting |

Settings for `set()`: `radius`, `traffic`, `labels` (`off` `cs` `full`), `trails`, `dropLines`, `groundTraffic`, `declutter`,
`aircraftSize`, `clouds`, `cloudDensity` (0.05 to 1), `layers` (`{ B, C, D, E, E5, VEIL, PR, MOA, WA, TFR }`), `airspaceTags`, `airspaceStyle` (`glass` `wire`),
`airspaceOpacity`, `altitudeBand` (`[low, high]` in ft), `verticalStretch`, `spin`, `recenterOnDrag`, `map` (`sec` `tac` `sat` `none`),
`mapBrightness`, `autoBrightness`, `terrain`, `airports`, `states`, `counties`, `roads`, `cities`, `classAFloor`, units (`distance`,
`altitude`, `speed`, `temperature`, `pressure`), and for app mode only `card` (the website's details card), `legend`,
`maxFps` (30 unless changed) and `source` (`app`, or `live` / `demo` for testing).
Settings and the last view are saved in the web view, separately from the website's.

## Events

Each is an object with a `type`:

| Type | Contents |
| --- | --- |
| `ready` | Startup is done; send commands after this. To open somewhere other than the last area, load `index.html#KDEN/60` |
| `area` | `id, name, city, lat, lon, elevationFt, radiusNm`. **Fetch traffic for this area** now and every few seconds, and pass it to `setTraffic` |
| `selection` | `selection`: an `aircraft`, `airspace` or `airport` (see its `kind`), or `null`. Repeats as a selected aircraft updates |
| `status` | `text` (or `null`), `progress` 0 to 1 (or `null`), `error` |

- **iOS**: add a `WKScriptMessageHandler` named `airspace`; it receives an object.
- **Android**: `WebViewCompat.addWebMessageListener` with the object name `airspaceNative`; it receives JSON text.
- **Browser**: `window.addEventListener('airspace', (e) => e.detail)`.

## Rules for the host app

- **Serve the files, don't open them as `file://`**, which blocks JavaScript modules. Use a `WKURLSchemeHandler` on iOS
  (with `text/javascript` for `.js`) and `WebViewAssetLoader` on Android.
- **Fetch traffic natively.** It keeps the request secret out of the page and avoids browser origin rules. Ask for `?path=1` to get forecast paths.
  Fetch the clouds natively too: in app mode the page never asks for them. In the app they come with the radar in the same answer, and the page draws both.
- **Privacy.** `goTo({ lat, lon })` sends that point to the FAA's servers, and the map and terrain tiles show the rough area.
  Round the user's own position to the 0.1° grid first, as SkyTag does.
  `setViewer` is the exception: it takes the exact position, which is only drawn, never saved, sent or included in `state()`.
- **Open links in the system browser**, and don't allow navigation away from the bundled page.
- **Show the credits and the warning.** The panel's About section (all data credits) and "Not for navigation or flight planning" are
  hidden in app mode, so the app must show them itself.
- **OpenStreetMap isn't offered** in app mode: its public tile server isn't meant for apps.
