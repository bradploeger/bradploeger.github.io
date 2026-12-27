# Live-traffic relay for Airspace 3D

The viewer's default live-traffic source, `https://msclo.arkturis.com`, is the feed server of the
aircraft position forecaster, MSCLO ([bradploeger/aircraft-position-forecaster](https://github.com/bradploeger/aircraft-position-forecaster)),
which answers the same `/v2/point/{lat}/{lon}/{radius_nm}` requests. The Cloudflare Worker here is a
simpler relay you can run yourself, for example for a copy of the viewer hosted elsewhere.

The free community ADS-B feeds the viewer uses ([adsb.lol](https://adsb.lol) and
[airplanes.live](https://airplanes.live)) don't allow requests from web pages on other sites
(they send no CORS headers). This tiny Cloudflare Worker sits in between: the viewer asks the
worker, the worker asks the feed, and the answer comes back with the headers a browser needs.

Cloudflare's free plan allows 100,000 requests a day. One open viewer polling every 10 seconds
uses about 8,600 a day, and the worker caches each answer for 5 seconds so tabs looking at the
same area share calls.

The free feeds rate-limit by IP address, and Cloudflare Workers share their outgoing addresses, so a
Worker relay can sometimes be refused (`429`) for traffic it didn't cause.

## Set it up (about 5 minutes)

1. Sign in or create a free account at <https://dash.cloudflare.com>.
2. Go to **Workers & Pages → Create → Create Worker**. Name it something like `airspace-relay`
   and click **Deploy** (it deploys a placeholder first).
3. Click **Edit code**, replace everything with the contents of [`worker.js`](worker.js), and
   click **Deploy**.
4. Copy the worker's address, e.g. `https://airspace-relay.yourname.workers.dev`.
5. Open the viewer, expand **Traffic → Live data source**, paste the address into **Relay
   address**, and choose **Live**. The address is saved in your browser.

To check it by hand, open
`https://airspace-relay.yourname.workers.dev/v2/point/40.64/-73.78/30` in a browser. You
should see JSON with an `ac` list of aircraft near JFK.

## TFRs

TFRs come from a separate worker, the TFR relay: see [`tfr-worker/`](tfr-worker/README.md).

## Privacy settings (required for the SkyTag app)

If your relay serves anything that promises users their location isn't kept (as SkyTag does),
note that the worker code saves and logs nothing finer than 0.1 degree (it rounds every location
and logs nothing about requests), but Cloudflare can also record requests on its side if logging is
switched on. In the dashboard, open the
worker and check:

- **Settings → Observability**: Workers Logs **off**, Traces **off**. (In `wrangler.toml`, the
  equivalent is `[observability] enabled = false`.)
- **Analytics & Logs → Logpush** (account and zone): no jobs that include this worker or its address.
- Don't attach Tail Workers or use `wrangler tail` against production; both stream full requests.

Cloudflare necessarily sees each visitor's IP address in order to answer the request. It does not
appear in anything the worker stores, and the upstream feeds only see Cloudflare's address.

## Notes

- **Who can use it.** `ALLOWED_ORIGINS` at the top of `worker.js` lists the sites allowed to
  call the relay from a browser. Add yours if you host a copy of the viewer elsewhere.
- **Fair use.** Both feeds are free, community-run services. adsb.lol data is licensed
  [ODbL 1.0](https://opendatacommons.org/licenses/odbl/summary/); airplanes.live is for
  non-commercial use. Keep the update interval at 5 seconds or slower.
- **A local receiver.** If you run your own readsb / tar1090 receiver, you don't need the relay
  for your own area: put its `aircraft.json` address in the Relay address box instead, as long as
  it sends `Access-Control-Allow-Origin` headers.
