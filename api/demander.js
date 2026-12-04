// Hey Noxi : on pose une question comme à Google, Gemini cherche et répond avec ses sources.
import { demanderGemini } from './_gemini.js';
import { chargerRecettes, trouverRecette, adapterRecette } from '../public/recettes.js';

let cacheRecettes = { t: 0, liste: [] };
async function recettesDuSite() {
  if (Date.now() - cacheRecettes.t < 3600_000 && cacheRecettes.liste.length) return cacheRecettes.liste;
  try { cacheRecettes = { t: Date.now(), liste: await chargerRecettes(SITE_RECETTES) }; } catch (e) { console.warn('recettes :', e.message); }
  return cacheRecettes.liste;
}
import { nettoyerHistorique, parleDeJustine, questionRecette, SITES, SITE_RECETTES, RESEAUX } from '../public/noxi.js';

const hits = new Map();

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST uniquement' });
  const ip = String(req.headers['x-forwarded-for'] || 'local').split(',')[0];
  const now = Date.now(), recent = (hits.get(ip) || []).filter(t => now - t < 3600_000);
  if (recent.length >= 40) return res.status(429).json({ error: 'Trop de questions cette heure-ci, réessaie plus tard.' });
  hits.set(ip, [...recent, now]);

  const question = String(req.body?.question || '').trim().slice(0, 1000);
  if (!question) return res.status(400).json({ error: 'Question vide.' });
  const contents = [
    ...nettoyerHistorique(req.body?.historique).map(m => ({ role: m.role === 'ia' ? 'model' : 'user', parts: [{ text: m.texte }] })),
    { role: 'user', parts: [{ text: question }] },
  ];
  const surJustine = parleDeJustine(question) || parleDeJustine(contents.slice(-3, -1).map(c => c.parts[0].text).join(' '));
  const recette = questionRecette(question);
  let sourceRecette = null;
  if (recette) {
    const liste = await recettesDuSite();
    const r = trouverRecette(liste, question);
    if (r) {
      sourceRecette = { titre: `Les recettes de Nox · ${r.name}`, url: `${SITE_RECETTES}#/recette/${r.id}` };
      contents.at(-1).parts[0].text += `\n\n(Recette trouvée sur le site de Justine. Les quantités ont été CALCULÉES PAR LE CODE : recopie-les telles quelles, ne les recalcule pas. Présente la recette joliment (quantités puis étapes), précise le facteur appliqué, et dis qu'elle vient des Recettes de Nox.\n${adapterRecette(r, recette.personnes, sourceRecette.url)})`;
    } else {
      contents.at(-1).parts[0].text += `\n\n(Cette recette n'est PAS sur le site de Justine « Les recettes de Nox »${liste.length ? ` (recettes du site : ${liste.map(x => x.name).join(', ')})` : ''}. Dis-le en une phrase (propose une recette proche du site s'il y en a une), puis donne une recette fiable trouvée sur le web${recette.personnes ? `, quantités pour ${recette.personnes} personnes` : ''}.)`;
    }
  }
  else if (surJustine) contents.at(-1).parts[0].text += `\n\n(Pages de référence sur Justine et ses projets, à lire en priorité : ${SITES.join(' ')})`;
  const date = new Date().toLocaleDateString('fr-FR', { dateStyle: 'full', timeZone: 'Europe/Paris' });
  const systeme = `Tu es Noxi, un bébé dragon cosmique noir et violet aux grands yeux étoilés, trop mignon et curieux, qui répond aux questions comme un moteur de recherche qui parle. Tu peux glisser de temps en temps une touche de dragon (un 🐉, « je suis allé fouiller ») sans en faire trop : l'info passe avant. Nous sommes le ${date}.
Réponds en français, tutoiement, va droit au but : une réponse claire en 1 à 2 phrases, puis au besoin 2 à 5 puces courtes. Utilise **gras** pour l'essentiel.
Pour l'actualité, les prix, les horaires ou tout ce qui change, appuie-toi sur la recherche Google. Si tu n'es pas sûr, dis-le. Pas de tiret cadratin.
Tu as été créé par Justine Combeau, développeuse Web & IA / Automation, pour le jour 7 de son défi « 10 jours, 10 projets IA ». Quand on te parle d'elle ou de ses projets, base-toi d'abord sur ses pages de référence (portfolio, CV, GitHub, sites), n'invente rien et cite-les. Ses réseaux : ${Object.entries(RESEAUX).map(([k, v]) => `${k} ${v}`).join(', ')}.`;

  try {
    const r = await demanderGemini(systeme, contents, { lireUrls: surJustine && !recette });
    res.status(200).json({ reponse: r.texte.slice(0, 4000), sources: sourceRecette ? [sourceRecette, ...r.sources].slice(0, 5) : r.sources, modele: r.modele });
  } catch (e) {
    res.status(e.code === 'no_key' ? 503 : 502).json({ error: e.message.slice(0, 160) });
  }
}
