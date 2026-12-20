// Backend Multimodal Visual Proxy: POST /api/media
// Supports optional UNSPLASH_ACCESS_KEY / PEXELS_API_KEY / SERPER_API_KEY from env (never exposed to browser),
// plus public Wikimedia/Wikipedia pageimages, Nominatim OpenStreetMap geocoding, and OSRM routing.

const CogniCore = require('./cogni-core.js');

const ORIGIN = process.env.ALLOWED_ORIGIN || '*';
const TIMEOUT = 6000;
const hits = new Map();

async function searchProducts(query, limit = 5) {
  const out = [];
  if (process.env.SERPER_API_KEY) {
    try {
      const r = await fetch('https://google.serper.dev/shopping', {
        method: 'POST',
        headers: { 'X-API-KEY': process.env.SERPER_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: query, gl: 'in', num: limit }),
        signal: AbortSignal.timeout(TIMEOUT)
      });
      if (r.ok) {
        const j = await r.json();
        (j.shopping || []).slice(0, limit).forEach(p => {
          if (!p || !p.title) return;
          out.push({
            name: String(p.title).slice(0, 88),
            price: p.price || '',
            brand: String(p.title).split(/\s+/)[0] || '',
            rating: p.rating ? `${p.rating}${p.ratingCount ? ` (${p.ratingCount})` : ''}` : '',
            marketplace: p.source || 'Online Store',
            discount: p.delivery || '',
            spec: p.snippet || '',
            thumb: p.imageUrl || '',
            gallery: p.imageUrl ? [p.imageUrl] : [],
            sourceUrl: p.link || ''
          });
        });
      }
    } catch (e) { }
  }
  return out;
}

async function searchImages(query, limit = 4, intentOverride = null) {
  const intent = intentOverride || CogniCore.classifyVisualIntent(query);
  const searchQuery = intent.imageQuery || query;
  const retrievedAt = new Date().toISOString().slice(0, 10);
  const out = [];
  const seen = new Set();
  const pushImg = (item) => {
    if (!item || !/^https?:\/\//i.test(item.thumb || item.url || '')) return;
    if (!CogniCore.verifyEntityImageMatch(item, intent)) return;
    const key = (item.orig || item.thumb || item.url).split('?')[0].toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push({
      title: String(item.title || searchQuery).slice(0, 90),
      subject: intent.subject || searchQuery,
      thumb: item.thumb || item.url,
      orig: item.orig || item.thumb || item.url,
      source: item.source || 'Verified Public Archive',
      sourceUrl: item.sourceUrl || '',
      attribution: item.attribution || 'Verified Source',
      retrievedAt,
      verified: true
    });
  };

  if (process.env.SERPER_API_KEY) {
    try {
      const r = await fetch('https://google.serper.dev/images', {
        method: 'POST',
        headers: { 'X-API-KEY': process.env.SERPER_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: searchQuery, gl: 'in', num: limit + 4 }),
        signal: AbortSignal.timeout(TIMEOUT)
      });
      if (r.ok) {
        const j = await r.json();
        (j.images || []).forEach(p => pushImg({
          title: p.title || searchQuery,
          thumb: p.thumbnailUrl || p.imageUrl,
          orig: p.imageUrl,
          source: p.source || 'Web Image',
          sourceUrl: p.link || '',
          attribution: p.source || 'Web Search'
        }));
      }
    } catch (e) { }
  }

  if (process.env.UNSPLASH_ACCESS_KEY) {
    try {
      const r = await fetch(`https://api.unsplash.com/search/photos?query=${encodeURIComponent(searchQuery)}&per_page=${limit + 2}`, {
        headers: { Authorization: `Client-ID ${process.env.UNSPLASH_ACCESS_KEY}` },
        signal: AbortSignal.timeout(TIMEOUT)
      });
      if (r.ok) {
        const j = await r.json();
        (j.results || []).forEach(p => pushImg({
          title: p.alt_description || searchQuery,
          thumb: p.urls?.small,
          orig: p.urls?.regular,
          source: 'Unsplash',
          sourceUrl: p.links?.html,
          attribution: p.user?.name ? `Unsplash · ${p.user.name}` : 'Unsplash'
        }));
      }
    } catch (e) { }
  }

  if (out.length < limit && process.env.PEXELS_API_KEY) {
    try {
      const r = await fetch(`https://api.pexels.com/v1/search?query=${encodeURIComponent(searchQuery)}&per_page=${limit + 2}`, {
        headers: { Authorization: process.env.PEXELS_API_KEY },
        signal: AbortSignal.timeout(TIMEOUT)
      });
      if (r.ok) {
        const j = await r.json();
        (j.photos || []).forEach(p => pushImg({
          title: p.alt || searchQuery,
          thumb: p.src?.medium,
          orig: p.src?.large,
          source: 'Pexels',
          sourceUrl: p.url,
          attribution: p.photographer ? `Pexels · ${p.photographer}` : 'Pexels'
        }));
      }
    } catch (e) { }
  }

  if (out.length < limit) {
    const [openverseRes, commonsRes] = await Promise.all([
      fetch(`https://api.openverse.org/v1/images/?q=${encodeURIComponent(searchQuery)}&page_size=10`, {
        signal: AbortSignal.timeout(TIMEOUT)
      }).then(r => (r.ok ? r.json() : null)).catch(() => null),
      fetch(`https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=8&prop=imageinfo&iiprop=url|extmetadata|mime&iiurlwidth=480&format=json&origin=*&gsrsearch=${encodeURIComponent(searchQuery)}`, {
        signal: AbortSignal.timeout(TIMEOUT)
      }).then(r => (r.ok ? r.json() : null)).catch(() => null)
    ]);

    if (openverseRes && Array.isArray(openverseRes.results)) {
      openverseRes.results.forEach(item => {
        pushImg({
          title: item.title || searchQuery,
          thumb: item.thumbnail || item.url,
          orig: item.url,
          source: `Openverse (${item.source || 'CC'})`,
          sourceUrl: item.foreign_landing_url || item.url,
          attribution: item.creator ? `${item.creator} (${item.license || 'CC'})` : 'Openverse'
        });
      });
    }

    Object.values(commonsRes?.query?.pages || {}).forEach(p => {
      const ii = p.imageinfo?.[0];
      const mime = String(ii?.mime || '').toLowerCase();
      if (!ii || !/^image\/(?:jpeg|jpg|png|webp|svg\+xml)$/.test(mime)) return;
      const metaDesc = ii.extmetadata?.ImageDescription?.value || '';
      pushImg({
        title: String(p.title || '').replace(/^File:/i, '').replace(/\.[^.]+$/, ''),
        description: metaDesc,
        thumb: ii.thumburl || ii.url,
        orig: ii.url,
        source: 'Wikimedia Commons',
        sourceUrl: ii.descriptionurl || '',
        attribution: 'Wikimedia Commons'
      });
    });
  }

  return out.slice(0, limit);
}

async function geocodePlace(place) {
  const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=2&q=${encodeURIComponent(place)}`, {
    headers: { 'User-Agent': 'CogniSphereAI/1.0 (https://github.com/kummithaabhiramreddy/Ramportfolio)' },
    signal: AbortSignal.timeout(TIMEOUT)
  });
  if (!r.ok) return [];
  const j = await r.json();
  return Array.isArray(j) ? j.map(x => ({
    name: x.display_name,
    lat: Number(x.lat),
    lon: Number(x.lon),
    boundingbox: Array.isArray(x.boundingbox) ? x.boundingbox.map(Number) : null
  })).filter(x => Number.isFinite(x.lat) && Number.isFinite(x.lon)) : [];
}

async function computeRoute(fromPlace, toPlace) {
  const [a, b] = await Promise.all([geocodePlace(fromPlace), geocodePlace(toPlace)]);
  if (!a.length || !b.length) return { markers: [...a.slice(0, 1), ...b.slice(0, 1)], route: null };
  const p1 = a[0];
  const p2 = b[0];
  try {
    const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${p1.lon},${p1.lat};${p2.lon},${p2.lat}?overview=simplified&geometries=geojson`, {
      signal: AbortSignal.timeout(TIMEOUT)
    });
    if (r.ok) {
      const j = await r.json();
      const rt = j.routes && j.routes[0];
      if (rt) {
        return {
          markers: [p1, p2],
          route: {
            distanceKm: Number((rt.distance / 1000).toFixed(2)),
            durationMin: Math.max(1, Math.round(rt.duration / 60)),
            coords: Array.isArray(rt.geometry?.coordinates) ? rt.geometry.coordinates.map(([lon, lat]) => [lat, lon]) : []
          }
        };
      }
    }
  } catch (e) { }
  return { markers: [p1, p2], route: null };
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', ORIGIN);
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'POST only' });

  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0] || 'anon';
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter(t => now - t < 600000);
  if (recent.length >= 40) return res.status(429).json({ ok: false, error: 'rate_limited' });
  hits.set(ip, [...recent, now]);

  const { action, query, from, to, limit } = req.body || {};
  const q = String(query || '').trim().slice(0, 220);
  if (action === 'images') {
    if (!q) return res.status(400).json({ ok: false, error: 'Missing query' });
    const images = await searchImages(q, Math.min(6, Math.max(1, Number(limit) || 4)));
    return res.status(200).json({ ok: true, images });
  }
  if (action === 'products') {
    if (!q) return res.status(400).json({ ok: false, error: 'Missing query' });
    const products = await searchProducts(q, Math.min(6, Math.max(1, Number(limit) || 5)));
    return res.status(200).json({ ok: true, products });
  }
  if (action === 'map') {
    if (from && to) {
      const routed = await computeRoute(String(from).slice(0, 140), String(to).slice(0, 140));
      return res.status(200).json({ ok: true, ...routed });
    }
    if (!q) return res.status(400).json({ ok: false, error: 'Missing location' });
    const markers = await geocodePlace(q);
    return res.status(200).json({ ok: true, markers, route: null });
  }
  return res.status(400).json({ ok: false, error: 'Unsupported action' });
};
