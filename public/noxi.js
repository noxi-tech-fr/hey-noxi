// Logique pure, partagée navigateur / serveur / tests.

/** Garde les 10 derniers messages valides { role: 'moi'|'ia', texte }. */
export function nettoyerHistorique(h) {
  if (!Array.isArray(h)) return [];
  return h.filter(m => m && (m.role === 'moi' || m.role === 'ia') && typeof m.texte === 'string' && m.texte.trim())
    .slice(-10).map(m => ({ role: m.role, texte: m.texte.slice(0, 2000) }));
}

const echapper = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Mini Markdown sûr : **gras**, *italique*, listes à puces, paragraphes. */
export function versHtml(md) {
  const enLigne = t => echapper(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/(^|\W)\*(\S.*?)\*(?=\W|$)/g, '$1<em>$2</em>');
  const out = []; let liste = false;
  for (const brut of String(md).split('\n')) {
    const l = brut.trim();
    const puce = l.match(/^[-*•]\s+(.*)/) || l.match(/^\d+[.)]\s+(.*)/);
    if (puce) { if (!liste) { out.push('<ul>'); liste = true; } out.push(`<li>${enLigne(puce[1])}</li>`); continue; }
    if (liste) { out.push('</ul>'); liste = false; }
    if (l) out.push(`<p>${enLigne(l.replace(/^#+\s*/, ''))}</p>`);
  }
  if (liste) out.push('</ul>');
  return out.join('');
}

/** Domaine lisible d'une source. */
export function domaine(url, titre) {
  if (titre && /\.[a-z]{2,}$/i.test(titre)) return titre;
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return titre || 'source'; }
}

/** Réponses du mode démo (sans clé). */
export const DEMO = [
  { cle: /justine|tes projets|créé/i, reponse: "**Justine Combeau** est développeuse **Web & IA / Automation**, en Bachelor 3 IA & Automation à Digital Campus Paris, et cherche une **alternance** (3 j entreprise / 2 j école).\n- **10 jours, 10 projets IA** : Veille & Co, Studio de contenus, NoXi, NoXi Planner, NoXi Insights, Courses… et moi 🐉\n- Stack : Node.js, React, Supabase, Gemini, n8n, Make", sources: [{ titre: 'portfolio', url: 'https://mon-portfolio-justine-combeau.vercel.app/' }, { titre: 'github.com', url: 'https://github.com/justinecombeaubts' }] },
  { cle: /météo|meteo|temps/i, reponse: "À Paris aujourd'hui : **nuageux, 7 °C**, petite pluie possible en fin de journée.\n- Matin : 4 °C\n- Après-midi : 8 °C\n- Pense au parapluie ☔", sources: [{ titre: 'meteofrance.com', url: 'https://meteofrance.com' }] },
  { cle: /recette|cuisiner|crêpe|crepe/i, reponse: "Pour **12 crêpes** : 250 g de farine, 4 œufs, 50 cl de lait, 1 pincée de sel, 50 g de beurre fondu.\n- Mélange farine et œufs\n- Ajoute le lait petit à petit\n- Laisse reposer **1 h**\n- Cuis 1 min de chaque côté", sources: [{ titre: 'marmiton.org', url: 'https://www.marmiton.org' }] },
  { cle: /alternance/i, reponse: "Une **alternance** alterne école et entreprise, ici **3 jours en entreprise / 2 jours à l'école**.\n- Contrat d'apprentissage ou de professionnalisation\n- Salaire selon l'âge et l'année\n- Formation payée par l'OPCO", sources: [{ titre: 'service-public.fr', url: 'https://www.service-public.fr' }] },
];
export function reponseDemo(question) {
  return DEMO.find(d => d.cle.test(question)) || { reponse: "Mode démo : je connais seulement la **météo**, les **crêpes**, l'**alternance** et **Justine**. Branche une clé Gemini et je vole chercher tout le reste 🐉", sources: [] };
}

// Sites de Justine : Noxi les lit (outil URL context) quand la question parle d'elle ou de ses projets.
export const SITES = [
  'https://mon-portfolio-justine-combeau.vercel.app/',
  'https://mon-portfolio-justine-combeau.vercel.app/cv/CV_JustineCombeau.pdf',
  'https://github.com/justinecombeaubts',
  'https://github.com/noxi-tech-fr',
  'https://noxi-tracker.vercel.app/',
  'https://courses-ia.vercel.app/',
  'https://les-recettes-de-nox.vercel.app/',
  'https://edustudy-hub.vercel.app/',
  'https://coc-dashboard-beta.vercel.app/',
  'https://github.com/noxi-tech-fr/hey-noxi',
  'https://github.com/noxi-tech-fr/veille-ia-digest',
  'https://github.com/noxi-tech-fr/generateur-contenus-ia',
  'https://github.com/noxi-tech-fr/noxi-tracker',
  'https://github.com/noxi-tech-fr/noxi-planner',
  'https://github.com/noxi-tech-fr/courses-ia',
  'https://github.com/noxi-tech-fr/analyse-reseaux-ia',
];
// Réseaux (connexion requise, non lisibles par l'IA) : donnés comme liens.
export const RESEAUX = { Instagram: 'https://www.instagram.com/noxi.tech_/', LinkedIn: 'https://www.linkedin.com/in/justine-combeau/', Portfolio: 'https://mon-portfolio-justine-combeau.vercel.app/#projets' };

/** La question parle-t-elle de Justine, de Noxi ou de ses projets ? */
export function parleDeJustine(q) {
  return /justine|combeau|noxi|nox\b|ta créatrice|ton créateur|qui t'a (créé|fait|codé)|portfolio|\bcv\b|ses projets|tes projets|veille ?& ?co|studio de contenus|courses|edustudy|recettes de nox|coc dashboard|10 jours|défi/i.test(String(q));
}

export const SITE_RECETTES = 'https://les-recettes-de-nox.vercel.app/';
/** Question de cuisine ? Renvoie { personnes } (nombre ou null), sinon null. */
export function questionRecette(q) {
  q = String(q);
  if (!/recette|cuisiner|pr[ée]parer|ingr[ée]dients|g[aâ]teau|cr[êe]pes?|tarte|soupe|plat\b|dessert/i.test(q)) return null;
  const m = q.match(/(\d+)\s*(personnes?|pers\b|parts?|convives|invit[ée]s)/i) || q.match(/pour\s+(\d+)/i);
  return { personnes: m ? Number(m[1]) : null };
}
