import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const EMBED_MODEL = process.env.EMBED_MODEL || "gemini-embedding-001";
// Models are tried in order. If one hits its (per-model) quota or doesn't exist, the next is used.
const MODELS = (process.env.GEN_MODELS || process.env.GEN_MODEL || "gemini-2.5-flash-lite,gemini-2.5-flash,gemini-3.1-flash-lite")
  .split(",").map((s) => s.trim()).filter(Boolean);

const cooldown = new Map(); // model -> timestamp until which we skip it
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const status = (e) => Number(e?.status ?? e?.code ?? (/\b(429|404|503)\b/.exec(String(e?.message)) || [])[1]);
const isQuota = (e) => status(e) === 429 || /RESOURCE_EXHAUSTED/.test(String(e?.message));
const isMissing = (e) => status(e) === 404 || /NOT_FOUND/.test(String(e?.message));
const isBusy = (e) => status(e) === 503 || /UNAVAILABLE/.test(String(e?.message));

// Embed many texts (batched). taskType: RETRIEVAL_DOCUMENT or RETRIEVAL_QUERY
export async function embed(texts, taskType = "RETRIEVAL_DOCUMENT") {
  const out = [];
  for (let i = 0; i < texts.length; i += 50) {
    const res = await ai.models.embedContent({
      model: EMBED_MODEL,
      contents: texts.slice(i, i + 50),
      config: { taskType },
    });
    out.push(...res.embeddings.map((e) => e.values));
  }
  return out;
}

// Generation that must return JSON, with model fallback + retry
export async function generateJSON(prompt) {
  let lastErr;
  for (const model of MODELS) {
    if ((cooldown.get(model) || 0) > Date.now()) continue;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await ai.models.generateContent({
          model, contents: prompt, config: { responseMimeType: "application/json", temperature: 0.3 },
        });
        return JSON.parse(res.text);
      } catch (e) {
        lastErr = e;
        console.warn(`[gemini] ${model}: ${String(e.message).slice(0, 120)}`);
        if (isQuota(e)) { cooldown.set(model, Date.now() + 10 * 60 * 1000); break; }
        if (isMissing(e)) { cooldown.set(model, Date.now() + 60 * 60 * 1000); break; }
        if (isBusy(e) && attempt === 0) { await sleep(1500); continue; }
        if (e instanceof SyntaxError && attempt === 0) continue; // malformed JSON: retry once
        break;
      }
    }
  }
  if (!lastErr || isQuota(lastErr))
    throw new Error("The AI quota is used up for now (free-tier daily limit on all configured models). Try again later or add another model in GEN_MODELS.");
  throw lastErr;
}
