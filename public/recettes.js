// Recettes de « Les recettes de Nox » : le site les embarque dans son bundle JS.
// Le code les extrait (sans exécuter le JS du site), trouve la bonne et recalcule les quantités.

/** Extrait le tableau de recettes (objets avec id, name, ingredients) d'un bundle JS. */
export function extraireRecettes(js) {
  const debut = js.search(/\[\{id:"[^"]+",name:"/);
  if (debut < 0) return [];
  // fin du tableau : crochets équilibrés, en ignorant les chaînes
  let prof = 0, fin = -1, chaine = null;
  for (let i = debut; i < js.length; i++) {
    const c = js[i];
    if (chaine) { if (c === '\\') i++; else if (c === chaine) chaine = null; continue; }
    if (c === '"' || c === "'" || c === '`') chaine = c;
    else if (c === '[' || c === '{') prof++;
    else if ((c === ']' || c === '}') && --prof === 0) { fin = i + 1; break; }
  }
  if (fin < 0) return [];
  // objet littéral -> JSON : retire les appels de fonction (images), guillemets sur les clés
  chaine = null;
  const src = js.slice(debut, fin);
  let out = '';
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (chaine) {
      if (c === '\\') { out += c + src[++i]; continue; }
      if (c === chaine) { out += '"'; chaine = null; continue; }
      if (c === '"' && chaine !== '"') { out += '\\"'; continue; }
      out += c; continue;
    }
    if (c === '"' || c === "'" || c === '`') { chaine = c; out += '"'; continue; }
    const cle = src.slice(i).match(/^([{,])([A-Za-z_$][\w$]*):/);
    if (cle) { out += `${cle[1]}"${cle[2]}":`; i += cle[0].length - 1; continue; }
    const appel = src.slice(i).match(/^[A-Za-z_$][\w$]*\(/);
    if (appel && /[:,\[]$/.test(out)) { // E("...") -> null
      let p = 0, j = i + appel[0].length - 1, ch = null;
      for (; j < src.length; j++) {
        const d = src[j];
        if (ch) { if (d === '\\') j++; else if (d === ch) ch = null; continue; }
        if (d === '"' || d === "'" || d === '`') ch = d; else if (d === '(') p++; else if (d === ')' && --p === 0) break;
      }
      out += 'null'; i = j; continue;
    }
    if (c === '.' && /\d/.test(src[i + 1] || '') && /[:,\[-]$/.test(out)) { out += '0.'; continue; }
    if (/^!0/.test(src.slice(i, i + 2))) { out += 'true'; i++; continue; }
    if (/^!1/.test(src.slice(i, i + 2))) { out += 'false'; i++; continue; }
    out += c;
  }
  try { return JSON.parse(out).filter(r => r?.id && r?.name && Array.isArray(r.ingredients)); } catch { return []; }
}

const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ');
const MOTS_VIDES = new Set(['de', 'des', 'du', 'la', 'le', 'les', 'a', 'au', 'aux', 'pour', 'recette', 'personnes', 'personne', 'pate', 'une', 'un', 'et', 'en', 'me', 'moi', 'donne', 'fais', 'comment', 'faire']);
const mots = s => norm(s).split(/\s+/).filter(m => m.length > 2 && !MOTS_VIDES.has(m)).map(m => m.replace(/s$/, ''));

/** Recette du site qui correspond le mieux à la question, ou null. */
export function trouverRecette(recettes, question) {
  const q = new Set(mots(question));
  let best = null, score = 0;
  for (const r of recettes) {
    const nom = mots(r.name), id = mots(r.id.replace(/-/g, ' '));
    const s = [...new Set([...nom, ...id])].filter(m => q.has(m)).length / Math.max(nom.length, 1);
    if (s > score) { score = s; best = r; }
  }
  return score >= 0.5 ? best : null;
}

const arrondir = (q, u) => {
  if (!u) return Math.max(1, Math.round(q)); // pièces (œufs…)
  if (/^(g|ml)$/.test(u)) return q >= 100 ? Math.round(q / 10) * 10 : q >= 20 ? Math.round(q / 5) * 5 : Math.round(q);
  if (/^(kg|l)$/.test(u)) return Math.round(q * 10) / 10;
  if (/^cl$/.test(u)) return q >= 20 ? Math.round(q / 5) * 5 : Math.round(q);
  return Math.round(q * 2) / 2; // cuillères, sachets… à la demi
};

/** Portions de base de la recette : { nb, unite } (yield = [singulier, pluriel, personnes]). */
export function portions(r) {
  const y = Array.isArray(r.yield) ? r.yield : null;
  return { nb: Number(r.servings) || 1, singulier: y?.[0] || 'personne', pluriel: y?.[1] || 'personnes', personnes: Number(y?.[2]) || (y ? null : Number(r.servings)) || null };
}

/** Recalcule la recette pour n personnes. Renvoie le texte prêt pour l'IA. */
export function adapterRecette(r, personnes, url) {
  const p = portions(r);
  const facteur = personnes && p.personnes ? personnes / p.personnes : 1;
  const lignes = r.ingredients.map(i => {
    if (typeof i.q !== 'number') return `- ${i.n}`;
    const q = arrondir(i.q * facteur, i.u);
    const nom = q > 1 && i.p ? i.p : i.n;
    return `- ${String(q).replace('.', ',')}${i.u ? ' ' + i.u : ''} ${nom}`.replace(/\s+/g, ' ');
  });
  const nb = Math.round(p.nb * facteur);
  return [
    `Recette « ${r.name} » du site Les recettes de Nox (${url}).`,
    `Recette d'origine : ${p.nb} ${p.nb > 1 ? p.pluriel : p.singulier}${p.personnes ? ` (${p.personnes} personnes)` : ''}.`,
    personnes && !p.personnes ? `Le site ne précise pas pour combien de personnes : estime toi-même combien en faire pour ${personnes} personnes et dis que c'est une estimation.` : '',
    facteur !== 1 ? `Quantités recalculées par le code pour ${personnes} personnes (×${String(Math.round(facteur * 100) / 100).replace('.', ',')}), soit ${nb} ${nb > 1 ? p.pluriel : p.singulier} :` : 'Quantités :',
    ...lignes,
    'Étapes :', ...(r.steps || []).map((s, k) => `${k + 1}. ${s}`),
  ].filter(Boolean).join('\n');
}

/** Télécharge le site, trouve son bundle et en extrait les recettes. */
export async function chargerRecettes(site, fetchFn = fetch) {
  const html = await fetchFn(site, { signal: AbortSignal.timeout(5000) }).then(r => r.text());
  const src = html.match(/src="([^"]*\/assets\/[^"]+\.js)"/)?.[1];
  if (!src) return [];
  const js = await fetchFn(new URL(src, site), { signal: AbortSignal.timeout(8000) }).then(r => r.text());
  return extraireRecettes(js);
}
