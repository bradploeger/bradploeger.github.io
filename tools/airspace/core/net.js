export async function getJSON(url, opts = {}) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), opts.timeout || 30000);
  try {
    const r = await fetch(url, { signal: ctl.signal, cache: opts.cache || 'default' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}
