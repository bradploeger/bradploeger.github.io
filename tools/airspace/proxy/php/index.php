<?php
// ADS-B relay for SkyTag and Airspace 3D: PHP version for a server of your own.
//
// Same contract as worker.js: GET /v2/point/{lat}/{lon}/{radius_nm} returns aircraft near that point
// in the ADSBExchange v2 format, with CORS headers for the Airspace 3D site.
//
// Why a server of your own: the free feeds rate-limit by IP address, and Cloudflare Workers share their
// outgoing addresses with every other Worker, so the relay kept hitting limits it hadn't caused.
// From this server, requests come from its own address.
//
// Privacy (SkyTag promises no location more precise than 0.1 degree is ever saved or logged):
//  - Every location is rounded to 0.1 degree before it is used for anything. The cache files are named
//    and filled using only that rounded cell; nothing finer reaches the disk or the upstream.
//  - This script logs nothing. The nginx site must have access_log off and error_log /dev/null
//    (see nginx-ads-b.conf), because nginx's own logs would otherwise record each request's IP and URL.
//  - The upstream feed sees this server's address, not the user's. No client headers are forwarded.

declare(strict_types=1);

// Sites allowed to call the relay from a browser. Native apps (SkyTag) send no Origin header.
const ALLOWED_ORIGINS = [
    'https://bradploeger.github.io',
    'http://localhost:8000',
    'http://127.0.0.1:8000',
];

// Tried in order; the first that answers wins. All speak the ADSBExchange v2 format.
// airplanes.live is left out: it blocked the relay, and its API is for non-commercial use only.
const UPSTREAMS = [
    'https://api.adsb.lol/v2/point/%s/%s/%d',
];

// adsb.lol counts requests against a daily quota (500/day per IP without a key; 1,000 adhoc, 7,200
// feeder, more on sponsor plans; resets 00:00 UTC). A longer cache window means fewer upstream requests.
const CACHE_SECONDS = 10;     // serve a cell's answer to everyone asking within this window
const STALE_SECONDS = 30;     // if the upstream fails, serve the last good answer up to this old
const UPSTREAM_TIMEOUT = 8;   // seconds
const CACHE_DIR = '/var/cache/adsb-relay';
const USER_AGENT = 'SkyTag-relay (+https://arkturis.com)';

// adsb.lol API key, sent as x-api-key. Kept outside the web root and out of git:
//   echo 'YOUR-KEY' | sudo tee /etc/adsb-relay/api-key && sudo chown root:www-data /etc/adsb-relay/api-key
//   sudo chmod 640 /etc/adsb-relay/api-key
// Without the file the relay works keyless (500 requests a day for this server's IP).
const KEY_FILE = '/etc/adsb-relay/api-key';

// When adsb.lol says the quota is spent (429 + Retry-After), no upstream requests are made until then.
const BLOCK_FILE = CACHE_DIR . '/upstream-blocked-until';
const MAX_BLOCK_SECONDS = 86400;

// --- request ------------------------------------------------------------------------------------

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$allowed = in_array($origin, ALLOWED_ORIGINS, true);
header('Access-Control-Allow-Origin: ' . ($allowed ? $origin : ALLOWED_ORIGINS[0]));
header('Access-Control-Allow-Methods: GET, OPTIONS');
header('Access-Control-Max-Age: 86400');
header('Access-Control-Expose-Headers: Age, X-Relay-Cache, X-Upstream');
header('Vary: Origin');

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($method === 'OPTIONS') { http_response_code(204); exit; }
if ($method !== 'GET') { text(405, 'Method not allowed'); }
if ($origin !== '' && !$allowed) { text(403, 'Origin not allowed'); }

$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
if (!preg_match('#^/v2/point/(-?\d+(?:\.\d+)?)/(-?\d+(?:\.\d+)?)/(\d+(?:\.\d+)?)/?$#', $path, $m)) {
    text(404, 'Use /v2/point/{lat}/{lon}/{radius_nm}');
}

// Privacy: snap to a 0.1-degree grid (about 11 km). SkyTag already sends grid values; a request that
// wasn't on the grid gets its radius widened by the most the snap can move the centre (about 4.3 nm).
$onGrid = is_grid($m[1]) && is_grid($m[2]);
$lat = snap(max(-90.0, min(90.0, (float)$m[1])));
$lon = snap(max(-180.0, min(180.0, (float)$m[2])));
$r = (int)max(1, min(250, ceil((float)$m[3] + ($onGrid ? 0 : 4.3))));
unset($m, $path); // drop the unrounded values

// --- cache --------------------------------------------------------------------------------------

if (!is_dir(CACHE_DIR)) { @mkdir(CACHE_DIR, 0700, true); }
$file = CACHE_DIR . "/{$lat}_{$lon}_{$r}.json";

$age = cache_age($file);
if ($age !== null && $age <= CACHE_SECONDS) { serve_file($file, 'HIT', $age); }

// One upstream request per cell at a time: other requests for the same cell wait, then use its result.
$lock = fopen("$file.lock", 'c');
if ($lock) { flock($lock, LOCK_EX); }
clearstatcache(true, $file);
$age = cache_age($file);
if ($age !== null && $age <= CACHE_SECONDS) { serve_file($file, 'HIT', $age); }

// --- upstream -----------------------------------------------------------------------------------

$errors = [];
$blockedUntil = (int)@file_get_contents(BLOCK_FILE);
$upstreams = $blockedUntil > time() ? [] : UPSTREAMS;
if (!$upstreams) {
    $errors[] = ['upstream' => 'api.adsb.lol', 'status' => 429, 'paused_seconds' => $blockedUntil - time(),
        'body' => 'quota exhausted; not asking again until it resets'];
}
foreach ($upstreams as $tpl) {
    $url = sprintf($tpl, $lat, $lon, $r);
    $host = (string)parse_url($url, PHP_URL_HOST);
    [$status, $body, $err, $hdr] = http_get($url);
    if ($status === 429) {
        // Quota spent: stop asking until adsb.lol says we may (Retry-After), so we don't waste the reset.
        $wait = (int)($hdr['retry-after'] ?? 60);
        $blockedUntil = time() + max(10, min(MAX_BLOCK_SECONDS, $wait));
        @file_put_contents(BLOCK_FILE, (string)$blockedUntil, LOCK_EX);
    }
    if ($status === 200 && $body !== '' && json_decode($body) !== null) {
        $tmp = $file . '.' . bin2hex(random_bytes(4)) . '.tmp';
        if (@file_put_contents($tmp, $body) !== false) { @rename($tmp, $file); }
        if (mt_rand(1, 50) === 1) { prune(); }
        header('X-Upstream: ' . $host);
        send(200, $body, 'MISS', 0);
    }
    $e = $err !== null
        ? ['upstream' => $host, 'error' => $err]
        : ['upstream' => $host, 'status' => $status, 'body' => substr(preg_replace('/\s+/', ' ', $body) ?? '', 0, 160)];
    // Quota headers from adsb.lol help diagnose limits; they contain nothing about the user.
    foreach (['retry-after', 'x-ratelimit-limit', 'x-ratelimit-remaining', 'x-ratelimit-reset'] as $h) {
        if (isset($hdr[$h])) { $e[$h] = $hdr[$h]; }
    }
    $errors[] = $e;
}

// Every upstream failed: fall back to the last good answer for this cell if it's recent enough.
if ($age !== null && $age <= STALE_SECONDS) { serve_file($file, 'STALE', $age); }

header('Content-Type: application/json');
header('Cache-Control: no-store');
if ($blockedUntil > time()) {
    // Tell clients when to come back, so they stop polling a relay that can't answer yet.
    header('Retry-After: ' . ($blockedUntil - time()));
    http_response_code(503);
} else {
    http_response_code(502);
}
echo json_encode(['error' => 'all upstreams failed', 'upstreams' => $errors], JSON_UNESCAPED_SLASHES);
exit;

// --- helpers ------------------------------------------------------------------------------------

function is_grid(string $v): bool { return (bool)preg_match('/^-?\d+(?:\.\d)?$/', $v); }

/** Rounds to one decimal place and returns it as text, e.g. 40.6449 -> "40.6", -0.04 -> "0.0". */
function snap(float $v): string {
    $r = round($v * 10) / 10;
    if ($r == 0.0) { $r = 0.0; }
    return sprintf('%.1f', $r);
}

function cache_age(string $file): ?int {
    $t = @filemtime($file);
    return $t === false ? null : max(0, time() - $t);
}

function serve_file(string $file, string $state, int $age): never {
    $body = @file_get_contents($file);
    if ($body === false) { text(502, '{"error":"cache read failed"}', 'application/json'); }
    send(200, $body, $state, $age);
}

function send(int $code, string $body, string $state, int $age): never {
    http_response_code($code);
    header('Content-Type: application/json');
    header('X-Relay-Cache: ' . $state);
    if ($state === 'STALE') {
        header('Age: ' . $age);
        header('Cache-Control: no-store');
    } else {
        header('Cache-Control: public, max-age=' . max(1, CACHE_SECONDS - $age));
    }
    echo $body;
    exit;
}

function text(int $code, string $msg, string $type = 'text/plain'): never {
    http_response_code($code);
    header('Content-Type: ' . $type);
    echo $msg;
    exit;
}

/** @return array{0:int,1:string,2:?string,3:array<string,string>} status, body, transport error, headers */
function http_get(string $url): array {
    $headers = ['Accept: application/json'];
    $key = @file_get_contents(KEY_FILE);
    if ($key !== false && trim($key) !== '') { $headers[] = 'x-api-key: ' . trim($key); }
    $resp = [];
    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_CONNECTTIMEOUT => 4,
        CURLOPT_TIMEOUT => UPSTREAM_TIMEOUT,
        CURLOPT_ENCODING => '', // accept gzip
        CURLOPT_USERAGENT => USER_AGENT,
        CURLOPT_HTTPHEADER => $headers,
        CURLOPT_HEADERFUNCTION => function ($ch, string $line) use (&$resp): int {
            $p = strpos($line, ':');
            if ($p !== false) { $resp[strtolower(trim(substr($line, 0, $p)))] = trim(substr($line, $p + 1)); }
            return strlen($line);
        },
    ]);
    $body = curl_exec($ch);
    $err = $body === false ? curl_error($ch) : null;
    $status = (int)curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    curl_close($ch);
    return [$status, $body === false ? '' : (string)$body, $err, $resp];
}

/** Deletes cache files no longer useful even as stale answers. */
function prune(): void {
    foreach (glob(CACHE_DIR . '/*') ?: [] as $f) {
        if ($f === BLOCK_FILE) { continue; }
        $t = @filemtime($f);
        if ($t !== false && time() - $t > 120) { @unlink($f); }
    }
}
