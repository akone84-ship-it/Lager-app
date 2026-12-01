// Kleine Such-Funktion für die Lager-App (Netlify Function, Node 18+).
// Sie speichert NICHTS – sie sucht nur Produktbilder im Internet (Browser dürfen Suchmaschinen nicht direkt abfragen)
// und holt ausgewählte Bilder ab, damit die App sie auf dem Handy speichern kann.
//
//   GET /.netlify/functions/search?q=Oral-B%20Pro%20Vitality   -> { results: [{url, thumb, title, source}], ... }
//   GET /.netlify/functions/search?img=https://…/bild.jpg       -> das Bild (nur Bilder, max. 6 MB)

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const BRAVE_KEY = process.env.BRAVE_API_KEY || '';           // optional
const MAX_IMG = 6 * 1024 * 1024;

const json = (status, obj) => new Response(JSON.stringify(obj), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
});
const t = ms => AbortSignal.timeout(ms);

/* ---------- Bildsuche ---------- */
async function searchBrave(q) {
  if (!BRAVE_KEY) return [];
  const r = await fetch('https://api.search.brave.com/res/v1/images/search?count=10&q=' + encodeURIComponent(q), {
    headers: { 'X-Subscription-Token': BRAVE_KEY, Accept: 'application/json' }, signal: t(8000),
  });
  const j = await r.json();
  return (j.results || []).map(x => ({
    url: x.properties && x.properties.url, thumb: (x.thumbnail && x.thumbnail.src) || (x.properties && x.properties.url),
    title: x.title, source: 'Web (Brave)',
  }));
}

async function searchDuckDuckGo(q) {
  const h = { 'User-Agent': UA, 'Accept-Language': 'de-DE,de;q=0.9' };
  const page = await (await fetch('https://duckduckgo.com/?q=' + encodeURIComponent(q) + '&iax=images&ia=images', { headers: h, signal: t(8000) })).text();
  const m = page.match(/vqd=["']?([\d-]+)/);
  if (!m) return [];
  const r = await fetch(`https://duckduckgo.com/i.js?l=de-de&o=json&q=${encodeURIComponent(q)}&vqd=${m[1]}&f=,,,,,&p=1`, {
    headers: { ...h, Referer: 'https://duckduckgo.com/' }, signal: t(8000),
  });
  const j = await r.json();
  return (j.results || []).slice(0, 10).map(x => ({ url: x.image, thumb: x.thumbnail || x.image, title: x.title, source: 'Web (DuckDuckGo)' }));
}

async function searchFactsDb(domain, label, q) {
  const url = `https://world.${domain}.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=6&fields=product_name,brands,image_front_url,image_front_small_url`;
  const j = await (await fetch(url, { headers: { 'User-Agent': 'Lagerverwaltung/1.0' }, signal: t(8000) })).json();
  return (j.products || []).filter(p => p.image_front_url).map(p => ({
    url: p.image_front_url, thumb: p.image_front_small_url || p.image_front_url,
    title: [p.brands, p.product_name].filter(Boolean).join(' – '), source: label,
  }));
}

async function searchCommons(q) {
  const url = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=8' +
    '&gsrsearch=' + encodeURIComponent('filetype:bitmap ' + q) + '&prop=imageinfo&iiprop=url|mime&iiurlwidth=300';
  const j = await (await fetch(url, { headers: { 'User-Agent': 'Lagerverwaltung/1.0' }, signal: t(8000) })).json();
  return Object.values((j.query && j.query.pages) || {}).map(p => p.imageinfo && p.imageinfo[0])
    .filter(i => i && /^image\/(jpeg|png|webp)$/.test(i.mime))
    .map(i => ({ url: i.url, thumb: i.thumburl || i.url, title: '', source: 'Wikimedia Commons' }));
}

async function imageSearch(q) {
  const settled = await Promise.allSettled([
    searchBrave(q), searchDuckDuckGo(q),
    searchFactsDb('openbeautyfacts', 'Open Beauty Facts', q),
    searchFactsDb('openproductsfacts', 'Open Products Facts', q),
    searchFactsDb('openfoodfacts', 'Open Food Facts', q),
    searchCommons(q),
  ]);
  const lists = settled.map(s => (s.status === 'fulfilled' ? s.value : [])).filter(l => l.length);
  const out = [], seen = new Set();
  for (let i = 0; out.length < 12 && lists.some(l => i < l.length); i++) {
    for (const l of lists) {
      const x = l[i];
      if (x && x.url && /^https?:\/\//i.test(x.url) && !seen.has(x.url) && out.length < 12) { seen.add(x.url); out.push(x); }
    }
  }
  return { results: out, sourcesTried: settled.length, sourcesFailed: settled.filter(s => s.status === 'rejected').length };
}

/* ---------- Bild-Abholung (damit die App das Bild speichern kann) ---------- */
// Nur öffentliche http(s)-Adressen, keine internen/lokalen Ziele.
function isPublicUrl(u) {
  let x; try { x = new URL(u); } catch { return false; }
  if (!/^https?:$/.test(x.protocol) || x.username || x.password) return false;
  const h = x.hostname.toLowerCase();
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal') || !h.includes('.') && !h.includes(':')) return false;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(h)) {
    const [a, b] = h.split('.').map(Number);
    if (a === 10 || a === 127 || a === 0 || a >= 224 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127)) return false;
  }
  if (h.includes(':')) return false;            // IPv6-Adressen nicht zulassen
  return true;
}

async function fetchImage(u) {
  if (!isPublicUrl(u)) return json(400, { error: 'Ungültige Adresse.' });
  let url = u;
  for (let hop = 0; hop < 4; hop++) {            // Weiterleitungen selbst prüfen
    const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'image/*' }, redirect: 'manual', signal: t(12000) });
    if (r.status >= 300 && r.status < 400 && r.headers.get('location')) {
      url = new URL(r.headers.get('location'), url).toString();
      if (!isPublicUrl(url)) return json(400, { error: 'Ungültige Weiterleitung.' });
      continue;
    }
    if (!r.ok) return json(502, { error: 'Bild nicht abrufbar (' + r.status + ').' });
    const type = (r.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!/^image\/(jpeg|png|webp|gif)$/.test(type)) return json(415, { error: 'Kein unterstütztes Bild.' });
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length > MAX_IMG) return json(413, { error: 'Bild zu groß.' });
    return new Response(buf, { status: 200, headers: { 'Content-Type': type, 'Cache-Control': 'public, max-age=3600' } });
  }
  return json(502, { error: 'Zu viele Weiterleitungen.' });
}

export default async (req) => {
  const url = new URL(req.url);
  try {
    const img = url.searchParams.get('img');
    if (img) return await fetchImage(img);
    const q = (url.searchParams.get('q') || '').trim();
    if (q.length < 2) return json(400, { error: 'Suchbegriff fehlt.' });
    return json(200, await imageSearch(q.slice(0, 120)));
  } catch (e) {
    return json(500, { error: 'Fehler: ' + (e && e.message || e) });
  }
};

export { isPublicUrl };   // für Tests
