// Appel à l'API Gemini sans dépendance, avec recherche Google intégrée (grounding).
// GEMINI_API_KEY : clé sur https://aistudio.google.com/apikey (variable Vercel).
// GEMINI_MODEL (optionnel) : modèles séparés par des virgules, essayés dans l'ordre.
// HEY_NOXI_WEB=0 (optionnel) : désactive la recherche Google.
const API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const DEFAULT_MODELS = 'gemini-flash-lite-latest,gemini-3.8-flash';

async function callModel(model, body, apiKey) {
  const res = await fetch(`${API_BASE}/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`Gemini ${model} HTTP ${res.status} : ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  const cand = data.candidates?.[0];
  const texte = cand?.content?.parts?.map(p => p.text || '').join('').trim();
  if (!texte) throw new Error(`Gemini ${model} : réponse vide`);
  const vus = new Set();
  const lus = (cand.urlContextMetadata?.urlMetadata || [])
    .filter(u => /SUCCESS/.test(u.urlRetrievalStatus || '')).map(u => ({ uri: u.retrievedUrl, title: new URL(u.retrievedUrl).hostname }));
  const sources = [...lus, ...(cand.groundingMetadata?.groundingChunks || []).map(c => c.web)]
    .filter(w => w?.uri && !vus.has(w.uri) && vus.add(w.uri))
    .slice(0, 5).map(w => ({ titre: String(w.title || 'source').slice(0, 80), url: w.uri }));
  return { texte, sources };
}

/** contents : historique au format Gemini. lireUrls : ajoute l'outil URL context. Renvoie { texte, sources, modele }. */
async function demanderGemini(systeme, contents, { lireUrls = false } = {}) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw Object.assign(new Error('GEMINI_API_KEY manquante'), { code: 'no_key' });
  const web = process.env.HEY_NOXI_WEB !== '0';
  const base = { systemInstruction: { parts: [{ text: systeme }] }, contents, generationConfig: { temperature: 0.4, maxOutputTokens: 900 } };
  const models = String(process.env.GEMINI_MODEL || DEFAULT_MODELS).split(',').map(m => m.trim()).filter(Boolean);
  let last;
  for (const m of models) {
    const essais = [];
    if (web && lireUrls) essais.push([{ google_search: {} }, { url_context: {} }]);
    if (web) essais.push([{ google_search: {} }]);
    essais.push(null);
    for (const tools of essais) {
      try {
        const r = await callModel(m, tools ? { ...base, tools } : base, apiKey);
        return { ...r, modele: m };
      } catch (e) { last = e; console.warn('hey-noxi :', e.message.slice(0, 140)); }
    }
  }
  throw last;
}

export { demanderGemini };
