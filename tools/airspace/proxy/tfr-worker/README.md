# TFR relay for Airspace 3D

tfr.faa.gov doesn't allow requests from web pages on other sites (it sends no CORS headers), so
the viewer can't read TFRs from it directly. This Cloudflare Worker reads them for it: the TFR
list, their shapes, and each TFR's detail file (floors, ceilings, times, NOTAM text). It keeps the
result in Workers KV and serves it at `/tfr` with CORS headers. The stored copy is rebuilt when it
is more than 30 minutes old. The visitor who triggers a rebuild still gets the stored copy right
away, and the rebuild happens behind it.

The viewer expects it at **`https://tfr.arkturis.com/tfr`** (`TFR_RELAY` near the top of
`tools/airspace/index.html`). If the relay can't be reached, the viewer falls back to the copy in
this repo (`tools/airspace/data/tfr.json`).

**Free plan:** Cloudflare's free plan allows 50 outgoing requests per run. A full build needs about
70 (one per TFR), so each run reuses what it already has and fetches detail files only for new or
changed TFRs, at most 35 per run. After an empty start, the first run returns about half the TFRs
with full details and marks the result `"complete": false`. The next run, a minute or more later,
fills in the rest. After that a refresh takes about 7 requests.

## Set it up (about 10 minutes)

1. **Create the worker.** In <https://dash.cloudflare.com>, go to **Workers & Pages → Create → Create
   Worker**. Name it `tfr-relay` and click **Deploy**. Then **Edit code**, replace everything with
   [`worker.js`](worker.js), and **Deploy**.
2. **Create the store.** Go to **Storage & Databases → KV → Create a namespace**, and name it
   `tfr-relay`.
3. **Connect the store to the worker.** Open the worker → **Settings → Bindings → Add → KV
   namespace**. Set **Variable name** to `TFR_KV` (exactly) and pick the `tfr-relay` namespace. Save,
   then deploy again if the dashboard asks.
4. **Give it its address.** Under **Settings → Domains & Routes → Add → Custom domain**, enter
   `tfr.arkturis.com`. This needs arkturis.com's DNS to be on Cloudflare. If you use a different
   address, change `TFR_RELAY` in the viewer to match.
5. **Optional: keep it fresh in the background.** Under **Settings → Trigger Events → Add → Cron
   Triggers**, set `*/15 * * * *`. Every 15 minutes the worker checks whether the stored copy is due,
   so visitors almost never see one older than 30 minutes. Without this, it refreshes only when
   someone opens the viewer.

**Check it:** open `https://tfr.arkturis.com/tfr` in a browser. You should see JSON with a `tfrs`
list. Open it again a minute later and `"complete"` should be `true`.

## Weather for the airport card

The same worker also relays two things the airport card needs. Neither source allows requests from
other sites' web pages:

- **`/metar?ids=KJFK`**: the latest METAR from aviationweather.gov (JSON, up to 10 airports per call).
  Kept in Cloudflare's edge cache for 5 minutes.
- **`/atis?id=KJFK`**: the current D-ATIS text from datis.clowd.io, for the larger airports that
  publish it. Kept for 2 minutes.

They don't use KV, and each airport makes at most one outgoing request per cache period. Redeploy
the worker to add them. Until the worker is deployed, the card shows weather.gov's decoded latest
observation instead of the raw METAR, and no ATIS text.

## Notes

- **Limits used:** each refresh writes to KV three times, so 48 refreshes a day use about 150 of the
  free plan's 1,000 daily KV writes. Reads (one per viewer visit) are far under the 100,000-a-day limit.
- **When the FAA is down:** the worker keeps serving the last good copy and notes the error in
  `lastError`, and retries about once a minute while someone is looking.
- **Privacy:** the worker stores and logs nothing about visitors. The only thing in KV is the TFR
  document.
- **Same parsing as before:** the parsing code matches `tools/airspace/scripts/tfr-core.js`, which still
  builds the fallback copy (`node tools/airspace/scripts/build-tfr.js`, or the "Refresh TFRs" workflow
  run by hand).
