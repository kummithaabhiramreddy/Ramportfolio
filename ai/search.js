// Backend Web Search & Official Website Discovery Endpoint: POST /api/search
// Supports optional environment keys securely (never exposed to browser):
//   BRAVE_SEARCH_API_KEY, SERPER_API_KEY, BING_SEARCH_API_KEY
// Falls back to public non-gated JSON discovery (Wikipedia extlinks, GitHub repos/homepages, HN Algolia).

const CogniCore = require('./cogni-core.js');

const ORIGIN = process.env.ALLOWED_ORIGIN || '*';
const TIMEOUT = 6500;
const hits = new Map();

function scoreAuthorityTier(urlStr, queryTokens = []) {
  try {
    const u = new URL(String(urlStr || '').trim());
    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    const fullLow = u.href.toLowerCase();
    let score = 0;
    if (/\.(?:gov|gov\.in|edu|edu\.in|ac\.in)$/i.test(host)) score += 35;
    if (/^(?:docs\.python\.org|python\.org|platform\.openai\.com|developers\.openai\.com|openai\.com|developer\.android\.com|careers\.google\.com|buildyourfuture\.withgoogle\.com|srkrcodingclub\.in|srkrec\.ac\.in|srkrec\.edu\.in|srkrexams\.in|nodejs\.org|react\.dev|developer\.mozilla\.org)$/.test(host)) {
      score += 40;
    }
    if (/^(?:github\.com|en\.wikipedia\.org)$/.test(host)) score += 16;
    if (/\b(?:shiksha|collegedunia|careers360|quora|reddit)\b/i.test(host)) score -= 8;
    queryTokens.forEach(t => {
      if (host.includes(t)) score += 18;
      else if (fullLow.includes(t)) score += 6;
    });
    const tier = score >= 30 ? 'official' : (score >= 12 ? 'verified_secondary' : 'secondary');
    return { score, tier, host };
  } catch (e) {
    return { score: -10, tier: 'secondary', host: '' };
  }
}

async function searchBrave(query) {
  if (!process.env.BRAVE_SEARCH_API_KEY) return [];
  const r = await fetch(`https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}&count=6`, {
    headers: { 'X-Subscription-Token': process.env.BRAVE_SEARCH_API_KEY, Accept: 'application/json' },
    signal: AbortSignal.timeout(TIMEOUT)
  });
  if (!r.ok) return [];
  const j = await r.json();
  return (j.web?.results || []).map(x => ({ title: x.title || '', url: x.url || '', snippet: x.description || '', provider: 'brave' }));
}

async function searchSerper(query) {
  if (!process.env.SERPER_API_KEY) return [];
  const r = await fetch('https://google.serper.dev/search', {
    method: 'POST',
    headers: { 'X-API-KEY': process.env.SERPER_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ q: query, num: 6 }),
    signal: AbortSignal.timeout(TIMEOUT)
  });
  if (!r.ok) return [];
  const j = await r.json();
  return (j.organic || []).map(x => ({ title: x.title || '', url: x.link || '', snippet: x.snippet || '', provider: 'serper' }));
}

async function searchBing(query) {
  if (!process.env.BING_SEARCH_API_KEY) return [];
  const r = await fetch(`https://api.bing.microsoft.com/v7.0/search?q=${encodeURIComponent(query)}&count=6`, {
    headers: { 'Ocp-Apim-Subscription-Key': process.env.BING_SEARCH_API_KEY },
    signal: AbortSignal.timeout(TIMEOUT)
  });
  if (!r.ok) return [];
  const j = await r.json();
  return (j.webPages?.value || []).map(x => ({ title: x.name || '', url: x.url || '', snippet: x.snippet || '', provider: 'bing' }));
}

async function searchOpenSources(query) {
  const out = [];
  const [gh, wiki] = await Promise.all([
    fetch(`https://api.github.com/search/repositories?q=${encodeURIComponent(query)}&per_page=3`, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: AbortSignal.timeout(TIMEOUT)
    }).then(r => (r.ok ? r.json() : null)).catch(() => null),
    fetch(`https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&origin=*&srlimit=3&srsearch=${encodeURIComponent(query)}`, {
      signal: AbortSignal.timeout(TIMEOUT)
    }).then(r => (r.ok ? r.json() : null)).catch(() => null)
  ]);

  if (gh && Array.isArray(gh.items)) {
    gh.items.forEach(item => {
      if (item.homepage && /^https?:\/\//i.test(item.homepage)) {
        out.push({ title: `${item.full_name} (Official Site)`, url: item.homepage, snippet: item.description || '', provider: 'github_homepage' });
      }
      if (item.html_url) {
        out.push({ title: item.full_name, url: item.html_url, snippet: item.description || '', provider: 'github' });
      }
    });
  }
  if (wiki && wiki.query && Array.isArray(wiki.query.search)) {
    wiki.query.search.slice(0, 2).forEach(s => {
      out.push({
        title: s.title,
        url: `https://en.wikipedia.org/wiki/${encodeURIComponent(String(s.title || '').replace(/\s+/g, '_'))}`,
        snippet: String(s.snippet || '').replace(/<[^>]+>/g, ''),
        provider: 'wikipedia'
      });
    });
  }
  return out;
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
  if (recent.length >= 30) return res.status(429).json({ ok: false, error: 'rate_limited' });
  hits.set(ip, [...recent, now]);

  const rawQuery = String((req.body && req.body.query) || '').trim();
  const query = CogniCore.redactSecrets(rawQuery).text.slice(0, 300);
  if (!query) return res.status(400).json({ ok: false, error: 'Missing query' });

  const qTokens = CogniCore.extractTopicKeywords(query);
  const batches = await Promise.all([
    searchBrave(query).catch(() => []),
    searchSerper(query).catch(() => []),
    searchBing(query).catch(() => []),
    searchOpenSources(query).catch(() => [])
  ]);
  const combined = batches.flat();
  const seenHost = new Set();
  const ranked = [];
  combined.forEach(item => {
    if (!item || !/^https?:\/\//i.test(item.url || '')) return;
    const auth = scoreAuthorityTier(item.url, qTokens);
    if (!auth.host || seenHost.has(auth.host)) return;
    seenHost.add(auth.host);
    ranked.push({
      title: String(item.title || auth.host).slice(0, 120),
      url: item.url,
      snippet: String(item.snippet || '').slice(0, 280),
      sourceTier: auth.tier,
      authorityScore: auth.score,
      provider: item.provider || 'open'
    });
  });
  ranked.sort((a, b) => b.authorityScore - a.authorityScore);
  const limit = Math.min(8, Math.max(1, Number((req.body && req.body.limit) || 5)));

  return res.status(200).json({
    ok: true,
    query,
    results: ranked.slice(0, limit)
  });
};
