// Serverless Autonomous Deep Research Engine: POST /api/research
// Actions: 'plan' | 'research' | 'history' | 'clear'
// Uses free/open-source academic & web sources (OpenAlex, arXiv, Wikipedia, GitHub, endoflife.date, optional SearXNG)
// Enforces strict SSRF validation (CogniCore.isSafePublicUrl) and prompt-injection sanitization.

const CogniCore = require('./cogni-core.js');

const ORIGIN = process.env.ALLOWED_ORIGIN || '*';
const TIMEOUT = 5500;
const hits = new Map();
const evidenceStore = new Map(); // sessionId -> { id, query, depth, retrievedAt, claims, conflicts, sources }
const MAX_SESSIONS = 40;

function extractSafePageFields(htmlRaw, urlStr) {
  const html = String(htmlRaw || '');
  const titleM = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleM ? titleM[1].replace(/\s+/g, ' ').trim().slice(0, 140) : urlStr;
  const pubM = html.match(/<meta[^>]+(?:property=["']article:published_time["']|name=["'](?:date|pubdate|citation_publication_date)["'])[^>]+content=["']([^"']{4,40})["']/i);
  const publishedTime = pubM ? pubM[1].trim() : '';
  const headings = [];
  const hRe = /<h[1-4][^>]*>([\s\S]*?)<\/h[1-4]>/gi;
  let hm;
  while ((hm = hRe.exec(html)) !== null && headings.length < 12) {
    const ht = hm[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    if (ht && ht.length >= 3) headings.push(ht.slice(0, 100));
  }
  const stripped = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const safe = CogniCore.sanitizeUntrustedContent(stripped.slice(0, 4000), urlStr);
  return {
    title,
    publishedTime,
    headings,
    excerpt: safe.cleanText,
    hadInjection: safe.hadInjection
  };
}

async function fetchOpenAlexWorks(query, limit = 3) {
  try {
    const r = await fetch(`https://api.openalex.org/works?search=${encodeURIComponent(query)}&sort=publication_date:desc&per-page=${limit}`, {
      headers: { Accept: 'application/json', 'User-Agent': 'CogniSphereAI-Research/1.0' },
      signal: AbortSignal.timeout(TIMEOUT)
    });
    if (!r.ok) return [];
    const j = await r.json();
    return (j.results || []).map(w => ({
      title: String(w.title || 'Research Work').slice(0, 120),
      publisher: (w.primary_location && w.primary_location.source && w.primary_location.source.display_name) || 'OpenAlex Research',
      url: (w.primary_location && w.primary_location.landing_page_url) || w.doi || w.id || '',
      publishedTime: String(w.publication_date || w.publication_year || ''),
      excerpt: `${w.title || ''}. Published ${w.publication_date || w.publication_year || 'recently'}. Citations: ${w.cited_by_count || 0}.`,
      kind: 'academic'
    })).filter(x => CogniCore.isSafePublicUrl(x.url));
  } catch (e) {
    return [];
  }
}

async function fetchArxivPreprints(query, limit = 3) {
  try {
    const r = await fetch(`https://export.arxiv.org/api/query?search_query=all:${encodeURIComponent(query)}&start=0&max_results=${limit}&sortBy=submittedDate&sortOrder=descending`, {
      signal: AbortSignal.timeout(TIMEOUT)
    });
    if (!r.ok) return [];
    const xml = await r.text();
    const entries = xml.split('<entry>').slice(1);
    const out = [];
    entries.forEach(entry => {
      const tM = entry.match(/<title>([\s\S]*?)<\/title>/i);
      const idM = entry.match(/<id>([\s\S]*?)<\/id>/i);
      const pubM = entry.match(/<published>([\s\S]*?)<\/published>/i);
      const sumM = entry.match(/<summary>([\s\S]*?)<\/summary>/i);
      const url = idM ? idM[1].trim() : '';
      if (!CogniCore.isSafePublicUrl(url)) return;
      out.push({
        title: tM ? tM[1].replace(/\s+/g, ' ').trim() : 'arXiv Preprint',
        publisher: 'arXiv',
        url,
        publishedTime: pubM ? pubM[1].trim().slice(0, 10) : '',
        excerpt: sumM ? sumM[1].replace(/\s+/g, ' ').trim().slice(0, 600) : '',
        kind: 'academic'
      });
    });
    return out;
  } catch (e) {
    return [];
  }
}

async function fetchEndOfLifeSlug(slug, label) {
  try {
    const r = await fetch(`https://endoflife.date/api/${slug}.json`, { signal: AbortSignal.timeout(4000) });
    if (!r.ok) return null;
    const arr = await r.json();
    if (!Array.isArray(arr) || !arr.length) return null;
    const top = arr[0];
    return {
      title: `${label} Official Release Tracker`,
      publisher: 'endoflife.date',
      url: `https://endoflife.date/${slug}`,
      publishedTime: String(top.latestReleaseDate || top.releaseDate || ''),
      excerpt: `${label} version ${top.latest || top.cycle} (released ${top.latestReleaseDate || top.releaseDate || 'recent'}). Active cycles tracked: ${arr.slice(0, 3).map(c => c.cycle).join(', ')}.`,
      kind: 'primary'
    };
  } catch (e) {
    return null;
  }
}

async function fetchUrlSafe(urlStr) {
  if (!CogniCore.isSafePublicUrl(urlStr)) {
    return { ok: false, url: urlStr, error: 'blocked_unsafe_or_private_url' };
  }
  try {
    const r = await fetch(urlStr, {
      headers: { Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8' },
      redirect: 'follow',
      signal: AbortSignal.timeout(TIMEOUT)
    });
    if (!r.ok) return { ok: false, url: urlStr, status: r.status, error: `http_${r.status}` };
    const finalUrl = r.url || urlStr;
    if (!CogniCore.isSafePublicUrl(finalUrl)) {
      return { ok: false, url: urlStr, error: 'blocked_redirect_to_private_url' };
    }
    const robotsHdr = String(r.headers.get('x-robots-tag') || '').toLowerCase();
    if (/noai|noindex/.test(robotsHdr)) {
      return { ok: false, url: finalUrl, error: 'restricted_by_robots_header' };
    }
    const ctype = String(r.headers.get('content-type') || '').toLowerCase();
    if (!/(?:text\/|json|xml|javascript|html)/i.test(ctype) && ctype) {
      return { ok: false, url: finalUrl, error: `unsupported_content_type:${ctype}` };
    }
    const body = await r.text();
    const fields = extractSafePageFields(body, finalUrl);
    return { ok: true, url: finalUrl, ...fields };
  } catch (e) {
    return { ok: false, url: urlStr, error: e && e.message ? e.message : 'fetch_failed' };
  }
}

async function runDeepResearch(query, explicitUrls = [], fetchFn = fetch) {
  const today = new Date().toISOString().slice(0, 10);
  const analysis = CogniCore.analyzeQuery(query);
  const uDom = CogniCore.classifyUniversalDomain(query, analysis);
  const plan = CogniCore.buildResearchPlan(query, analysis, uDom);

  const evidence = [];
  const failedUrls = [];

  // 1. Direct safe public URL inspection when supplied
  const safeUrls = (explicitUrls || []).filter(u => CogniCore.isSafePublicUrl(u)).slice(0, 3);
  if (safeUrls.length) {
    const pages = await Promise.all(safeUrls.map(u => fetchUrlSafe(u)));
    pages.forEach(pg => {
      if (pg.ok && pg.excerpt) {
        evidence.push({
          title: pg.title,
          publisher: new URL(pg.url).hostname.replace(/^www\./, ''),
          url: pg.url,
          publishedTime: pg.publishedTime,
          retrievedAt: today,
          excerpt: pg.excerpt
        });
      } else {
        failedUrls.push({ url: pg.url, reason: pg.error || 'unavailable' });
      }
    });
  }

  // 2. Discovery & primary trackers for active research plan
  if (plan.shouldResearch) {
    const low = query.toLowerCase();
    const tasks = [];
    if (plan.prefersAcademicFeed || /\bai\s+research\b/i.test(low)) {
      tasks.push(fetchOpenAlexWorks(plan.topic, 3));
      tasks.push(fetchArxivPreprints(plan.topic, 2));
    }
    const eolSlugs = [
      [/\breact\b/, 'react', 'React'],
      [/\bangular\b/, 'angular', 'Angular'],
      [/\bpython\b/, 'python', 'Python'],
      [/\bnode\b/, 'nodejs', 'Node.js']
    ];
    eolSlugs.forEach(([re, slug, lbl]) => {
      if (re.test(low)) tasks.push(fetchEndOfLifeSlug(slug, lbl).then(x => (x ? [x] : [])));
    });

    // Public Wikipedia & GitHub discovery (always used alongside primary sources, never sole authority)
    tasks.push(
      fetchFn(`https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrlimit=2&gsrsearch=${encodeURIComponent(plan.subQueries[0] || plan.topic)}&prop=extracts|info&exintro=1&explaintext=1&exchars=900&inprop=url&format=json&origin=*`, {
        signal: AbortSignal.timeout(TIMEOUT)
      }).then(r => (r.ok ? r.json() : null)).then(j =>
        Object.values(j?.query?.pages || {}).map(p => ({
          title: p.title || 'Reference',
          publisher: 'Wikipedia',
          url: p.fullurl || `https://en.wikipedia.org/wiki/${encodeURIComponent(String(p.title || '').replace(/\s+/g, '_'))}`,
          publishedTime: '',
          retrievedAt: today,
          excerpt: p.extract || ''
        }))
      ).catch(() => [])
    );

    const results = await Promise.allSettled(tasks);
    results.forEach(r => {
      if (r.status === 'fulfilled' && Array.isArray(r.value)) {
        r.value.forEach(it => { if (it && it.url) evidence.push({ ...it, retrievedAt: it.retrievedAt || today }); });
      }
    });
  }

  const verified = CogniCore.crossVerifyClaims(evidence, query);
  const sessionId = `res_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const summaryObj = {
    id: sessionId,
    query: CogniCore.redactSecrets(query).text.slice(0, 220),
    plan,
    domain: uDom,
    ...verified,
    failedUrls,
    retrievedAt: today
  };

  if (evidenceStore.size >= MAX_SESSIONS) {
    const oldestKey = evidenceStore.keys().next().value;
    if (oldestKey) evidenceStore.delete(oldestKey);
  }
  evidenceStore.set(sessionId, summaryObj);
  return summaryObj;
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
  if (recent.length >= 25) return res.status(429).json({ ok: false, error: 'rate_limited' });
  hits.set(ip, [...recent, now]);

  const { action = 'research', query = '', urls = [] } = req.body || {};
  if (action === 'history') {
    const sessions = Array.from(evidenceStore.values()).reverse().map(s => ({
      id: s.id,
      query: s.query,
      depth: s.plan?.depth || 'standard',
      sourceCount: s.evidence?.length || 0,
      conflictsCount: s.conflicts?.length || 0,
      retrievedAt: s.retrievedAt
    }));
    return res.status(200).json({ ok: true, sessions });
  }
  if (action === 'clear') {
    evidenceStore.clear();
    return res.status(200).json({ ok: true, cleared: true });
  }

  const cleanQ = CogniCore.redactSecrets(String(query || '').trim()).text.slice(0, 300);
  if (!cleanQ) return res.status(400).json({ ok: false, error: 'Missing query' });

  if (action === 'plan') {
    const analysis = CogniCore.analyzeQuery(cleanQ);
    const uDom = CogniCore.classifyUniversalDomain(cleanQ, analysis);
    return res.status(200).json({ ok: true, plan: CogniCore.buildResearchPlan(cleanQ, analysis, uDom) });
  }

  if (action !== 'research') {
    return res.status(400).json({ ok: false, error: 'Unsupported action' });
  }

  const blockedUrls = (Array.isArray(urls) ? urls : []).filter(u => u && !CogniCore.isSafePublicUrl(u));
  if (blockedUrls.length && (!Array.isArray(urls) || blockedUrls.length === urls.length)) {
    return res.status(400).json({ ok: false, error: 'URLs blocked by SSRF security policy (private/local addresses not allowed)' });
  }

  const report = await runDeepResearch(cleanQ, Array.isArray(urls) ? urls : []);
  return res.status(200).json({ ok: true, report });
};

module.exports.runDeepResearch = runDeepResearch;
module.exports.fetchUrlSafe = fetchUrlSafe;
