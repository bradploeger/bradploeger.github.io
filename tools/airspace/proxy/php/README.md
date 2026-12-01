# ADS-B relay on your own server (PHP + nginx)

The same relay as `../worker.js` (`GET /v2/point/{lat}/{lon}/{radius_nm}`), for a Linux server of
your own. The free feeds rate-limit by IP address, and Cloudflare Workers share their outgoing
addresses with every other Worker, so the Worker version kept getting `429 rate limit exceeded`
from adsb.lol. From your server, requests come from its own address.

It keeps the address `ads-b.arkturis.com`, so SkyTag and Airspace 3D need no changes.

**What it does:** rounds every location to 0.1° before using it, answers each 0.1° area from a 5-second
cache (one upstream request per area at a time, however many people ask), and if adsb.lol fails,
serves the last good answer for up to 20 seconds with an `Age` header. It never logs anything, and with
the nginx config below neither does nginx.

**Files:** `index.php` (the relay) and `nginx-ads-b.conf` (the nginx site).

## 1. Install PHP-FPM

On Ubuntu or Debian:

```bash
sudo apt update
sudo apt install php-fpm php-curl
ls /run/php/            # note the socket name, e.g. php8.3-fpm.sock
```

Check that PHP-FPM keeps no access log of its own (the line should be absent or commented out):

```bash
grep -n "^access.log" /etc/php/*/fpm/pool.d/www.conf
```

## 2. Install the relay

```bash
sudo mkdir -p /var/www/adsb-relay /var/cache/adsb-relay
sudo cp index.php /var/www/adsb-relay/
sudo chown www-data:www-data /var/cache/adsb-relay
sudo chmod 700 /var/cache/adsb-relay
```

`/var/cache/adsb-relay` holds the 5-second answers. Files are named by 0.1° area (for example
`40.6_-73.8_60.json`) and are cleaned up after two minutes.

## 3. Add the nginx site

```bash
sudo cp nginx-ads-b.conf /etc/nginx/sites-available/ads-b.arkturis.com
sudo nano /etc/nginx/sites-available/ads-b.arkturis.com   # set fastcgi_pass to your socket from step 1
sudo ln -s /etc/nginx/sites-available/ads-b.arkturis.com /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

This adds a separate site, so your existing sites (keyhunt-coord-server) are untouched.

Test it on the server before changing DNS:

```bash
curl -s -H 'Host: ads-b.arkturis.com' http://127.0.0.1/v2/point/40.6/-73.8/60 | head -c 300; echo
```

You should see `{"ac":[` followed by aircraft. A `{"error":"all upstreams failed",...}` reply
says what adsb.lol answered.

## 4. Point ads-b.arkturis.com at the server (Cloudflare dashboard)

1. **Workers & Pages → the relay worker → Settings → Domains & Routes:** remove `ads-b.arkturis.com`.
   The worker keeps running its TFR refresh timer, so leave the worker itself in place.
2. **arkturis.com → DNS → Records:** add an **A** record, name `ads-b`, your server's IPv4 address,
   **Proxy status: DNS only** (grey cloud). Add an **AAAA** record too if the server has IPv6.
   If removing the worker domain left an `ads-b` record behind, edit that one instead.

With DNS only, app users connect straight to your server, so Cloudflare no longer handles their IP
addresses at all.

## 5. Add HTTPS

```bash
sudo apt install certbot python3-certbot-nginx     # if certbot isn't installed already
sudo certbot --nginx -d ads-b.arkturis.com
```

certbot adds HTTPS to the same server block and renews the certificate automatically. Ports 80 and 443
must be open, which they already are if keyhunt-coord-server is served by this nginx.

## 6. Check

Open `https://ads-b.arkturis.com/v2/point/40.6/-73.8/60`. Then open Airspace 3D and SkyTag; both should
show live traffic.

## Notes

- **Overall rate cap:** nginx allows 20 requests a second to the relay in total (bursts up to 40), so a
  misbehaving client can't get your server's address rate-limited by adsb.lol. The limit counts all
  requests together and stores nothing about visitors.
- **Upstreams:** only adsb.lol. airplanes.live has blocked the relay and its API is non-commercial only.
  To add a source, add its URL to `UPSTREAMS` in `index.php`.
- **Later:** adsb.lol plans to require an API key, obtainable by feeding. When that arrives, the key goes
  in the upstream request in `http_get()`.
