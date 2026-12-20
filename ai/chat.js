// Serverless multi-provider AI router: POST /api/chat
// Body: { system: string, messages: [{ role: "user" | "assistant", content: string }] }
// Returns: { text: string } (never exposes which upstream model or provider answered)
//
// Configure in environment variables (never exposed in client HTML/JS):
//   GEMINI_API_KEY, GEMINI_MODEL   (default: gemini-2.5-flash)
//   OPENAI_API_KEY, OPENAI_MODEL   (default: gpt-4o-mini)
//   ALLOWED_ORIGIN                 (default: *)

const CogniCore = require("./cogni-core.js");

const ORIGIN = process.env.ALLOWED_ORIGIN || "*";
const TIMEOUT = 20000;
const hits = new Map(); // best-effort rate limit per IP: 20 requests / 10 min

const IDENTITY_GUARD =
  "\n\nStrict identity rule: Answer as CogniSphere AI, an integrated browser assistant. " +
  "Never name, credit, or mention any underlying AI provider, model, API, or company.";

function scrubIdentity(text) {
  return CogniCore.redactSecrets(CogniCore.scrubExternalIdentity(text)).text;
}

function parseDataUrlParts(dataUrl) {
  const m = String(dataUrl || "").match(/^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/);
  return m ? { mimeType: m[1], data: m[2] } : null;
}

const providers = {
  gemini: {
    enabled: () => !!process.env.GEMINI_API_KEY,
    async ask({ system, messages, attachments = [] }) {
      const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
      const contents = messages.map((m, idx) => {
        const parts = [{ text: m.content }];
        if (idx === messages.length - 1 && m.role !== "assistant" && attachments.length) {
          attachments.forEach((att) => {
            if (att.textContent) {
              parts.push({ text: `\n[Attached ${att.kind} "${att.name}"]:\n${String(att.textContent).slice(0, 6000)}` });
            }
            const parsed = parseDataUrlParts(att.dataUrl);
            if (parsed && (/^image\//.test(parsed.mimeType) || parsed.mimeType === "application/pdf")) {
              parts.push({ inlineData: { mimeType: parsed.mimeType, data: parsed.data } });
            }
          });
        }
        return { role: m.role === "assistant" ? "model" : "user", parts };
      });
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: system + IDENTITY_GUARD }] },
            contents,
          }),
          signal: AbortSignal.timeout(TIMEOUT),
        }
      );
      if (!r.ok) throw new Error("upstream_error");
      const j = await r.json();
      return (j.candidates?.[0]?.content?.parts || []).map((p) => p.text).join("");
    },
  },
  openai: {
    enabled: () => !!process.env.OPENAI_API_KEY,
    async ask({ system, messages, attachments = [] }) {
      const mapped = messages.map((m, idx) => {
        if (idx !== messages.length - 1 || m.role === "assistant" || !attachments.length) {
          return m;
        }
        const parts = [{ type: "text", text: m.content }];
        attachments.forEach((att) => {
          if (att.textContent) {
            parts.push({ type: "text", text: `\n[Attached ${att.kind} "${att.name}"]:\n${String(att.textContent).slice(0, 6000)}` });
          }
          if (att.kind === "image" && /^data:image\//i.test(String(att.dataUrl || ""))) {
            parts.push({ type: "image_url", image_url: { url: att.dataUrl } });
          }
        });
        return { role: m.role, content: parts };
      });
      const r = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + process.env.OPENAI_API_KEY },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || "gpt-4o-mini",
          messages: [{ role: "system", content: system + IDENTITY_GUARD }, ...mapped],
        }),
        signal: AbortSignal.timeout(TIMEOUT),
      });
      if (!r.ok) throw new Error("upstream_error");
      const j = await r.json();
      return j.choices?.[0]?.message?.content || "";
    },
  },
  cognisphereStream: {
    enabled: () => true,
    async ask({ system, messages, attachments = [] }) {
      const lastMsg = messages[messages.length - 1]?.content || "";
      const codey = /```|\b(code|bug|error|function|python|java|javascript|typescript|sql|api|regex|algorithm)\b/i.test(lastMsg);
      const attNotes = (attachments || [])
        .map((a) => (a.textContent ? `[Attached ${a.kind} "${a.name}"]:\n${a.textContent.slice(0, 3000)}` : ""))
        .filter(Boolean)
        .join("\n");
      const composedQuery = attNotes || (system && system.length > 60)
        ? `${lastMsg}\n\n${attNotes ? attNotes + "\n" : ""}[Workspace Context]: ${String(system || "").slice(0, 2200)}`
        : lastMsg;

      const r = await fetch("https://cognisphereai.vercel.app/api/search-stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: composedQuery.slice(0, 4500),
          messages: messages.slice(-6, -1),
          attachments: [],
          mode: codey ? "code" : (attNotes ? "research" : "web"),
          source: "landing",
          noMedia: true,
        }),
        signal: AbortSignal.timeout(12000),
      });
      if (!r.ok) throw new Error("upstream_error");
      const rawSse = await r.text();
      let fullText = "";
      for (const line of rawSse.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const payload = trimmed.slice(5).trim();
        if (!payload || payload === "[DONE]") continue;
        try {
          const parsed = JSON.parse(payload);
          if (parsed && typeof parsed.text === "string") fullText += parsed.text;
          else if (parsed && typeof parsed.content === "string") fullText += parsed.content;
        } catch (e) { }
      }
      return fullText;
    },
  },
  ollama: {
    enabled: () => /^https?:\/\//i.test(String(process.env.OLLAMA_URL || "").trim()),
    async ask({ system, messages }) {
      const base = String(process.env.OLLAMA_URL || "").trim().replace(/\/+$/, "");
      const model = process.env.OLLAMA_MODEL || "llama3.2";
      const r = await fetch(`${base}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          stream: false,
          messages: [{ role: "system", content: system + IDENTITY_GUARD }, ...messages],
        }),
        signal: AbortSignal.timeout(TIMEOUT),
      });
      if (!r.ok) throw new Error("ollama_error");
      const j = await r.json();
      return (j && j.message && j.message.content) || "";
    },
  },
};

// Route code/technical queries toward code-strong provider first, then failover silently (including free self-hosted Ollama if set).
function order(question) {
  const codey = /```|\b(code|bug|error|function|python|java|javascript|typescript|sql|api|regex|algorithm)\b/i.test(question);
  const primary = (codey ? ["openai", "gemini", "ollama"] : ["gemini", "openai", "ollama"]).filter((n) => providers[n].enabled());
  return [...primary, "cognisphereStream"];
}

module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", ORIGIN);
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });

  const ip = (req.headers["x-forwarded-for"] || "").split(",")[0] || "anon";
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 600000);
  if (recent.length >= 20) return res.status(429).json({ error: "rate_limited" });
  hits.set(ip, [...recent, now]);

  const { system, messages, attachments } = req.body || {};
  if (typeof system !== "string" || !Array.isArray(messages) || !messages.length || messages.length > 12) {
    return res.status(400).json({ error: "bad request" });
  }
  const cleanAttachments = Array.isArray(attachments)
    ? attachments.slice(0, 4).map((a) => {
        const rawTxt = String(a && a.textContent ? a.textContent : "").slice(0, 6000);
        const safeTxt = rawTxt ? CogniCore.sanitizeUntrustedContent(rawTxt, a?.name || "attachment").text : "";
        return {
          name: String(a && a.name ? a.name : "file").slice(0, 120),
          kind: String(a && a.kind ? a.kind : "file").slice(0, 20),
          textContent: safeTxt,
          dataUrl: String(a && a.dataUrl ? a.dataUrl : "").slice(0, 900000),
        };
      })
    : [];
  const clean = messages.map((m) => ({
    role: m.role === "assistant" ? "assistant" : "user",
    content: CogniCore.redactSecrets(String(m.content || "").slice(0, 2000)).text,
  }));

  const lastUserContent = clean[clean.length - 1]?.content || "";
  const analysis = CogniCore.analyzeQuery(lastUserContent, {
    hasAttachedFiles: cleanAttachments.length > 0,
    history: clean.slice(0, -1),
  });

  if (analysis.intentType === "empty") {
    return res.status(200).json({ text: analysis.friendlyEmptyReply });
  }
  if (analysis.mathOrDateResult && !cleanAttachments.length) {
    return res.status(200).json({ text: analysis.mathOrDateResult });
  }

  const universalDomain = typeof CogniCore.classifyUniversalDomain === "function"
    ? CogniCore.classifyUniversalDomain(lastUserContent, analysis)
    : null;

  const enrichedSystem = [
    CogniCore.buildSystemPrompt({ analysis, universalDomain, query: lastUserContent }),
    system ? CogniCore.redactSecrets(String(system).slice(0, 2200)).text : "",
  ]
    .filter(Boolean)
    .join("\n\n")
    .slice(0, 3800);

  for (const name of order(lastUserContent)) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const text = await providers[name].ask({ system: enrichedSystem, messages: clean, attachments: cleanAttachments });
        const evaluated = CogniCore.evaluateResponse(text, { analysis, sourceMode: "live" });
        const sanitized = scrubIdentity(evaluated.text || text);
        if (sanitized) return res.status(200).json({ text: sanitized });
        break;
      } catch (e) {
        console.error(`background-router[${name}#${attempt + 1}]`, e.message);
        if (attempt === 0) await new Promise((r) => setTimeout(r, 320));
      }
    }
  }
  return res.status(502).json({
    error: "unavailable",
    text: "Live upstream AI providers are currently unreachable. Please retry in a moment.",
  });
};
