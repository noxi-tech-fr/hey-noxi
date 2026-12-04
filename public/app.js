import { nettoyerHistorique, versHtml, domaine, reponseDemo } from './noxi.js';

const $ = s => document.querySelector(s);
const CLE = 'hey-noxi-historique';
let demo = new URLSearchParams(location.search).has('demo');
let historique = nettoyerHistorique(JSON.parse(localStorage.getItem(CLE) || '[]'));

function bulle(m) {
  const div = document.createElement('div');
  div.className = 'bulle ' + m.role;
  if (m.role === 'moi') div.textContent = m.texte;
  else {
    div.innerHTML = versHtml(m.texte);
    if (m.sources?.length) {
      const s = document.createElement('div'); s.className = 'sources';
      for (const src of m.sources) {
        const a = document.createElement('a'); a.href = src.url; a.target = '_blank'; a.rel = 'noopener';
        a.textContent = domaine(src.url, src.titre); s.append(a);
      }
      div.append(s);
    }
  }
  $('#fil').append(div);
  div.scrollIntoView({ behavior: 'smooth', block: 'start' });
  return div;
}

function afficher() {
  $('#fil').innerHTML = '';
  historique.forEach(bulle);
  $('#app').className = historique.length ? 'chat' : 'accueil';
  $('#mode').textContent = demo ? 'mode démo' : '';
}

async function demander(question) {
  const avant = historique.slice();
  historique.push({ role: 'moi', texte: question });
  afficher();
  const attente = bulle({ role: 'ia', texte: '🐉 Noxi fouille le web…' }); attente.classList.add('attente');
  let r;
  if (!demo) {
    try {
      const res = await fetch('/api/demander', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question, historique: avant }) });
      const data = await res.json();
      if (res.status === 503) demo = true;
      else if (!res.ok) throw new Error(data.error);
      else r = data;
    } catch (e) { r = { reponse: `Oups, Noxi n'a pas pu répondre (${e.message || 'réseau'}). Réessaie dans un instant.`, sources: [] }; }
  }
  if (demo && !r) { await new Promise(ok => setTimeout(ok, 900)); r = reponseDemo(question); }
  historique.push({ role: 'ia', texte: r.reponse, sources: r.sources });
  historique = historique.slice(-20);
  localStorage.setItem(CLE, JSON.stringify(historique));
  afficher();
}

$('#form').addEventListener('submit', e => {
  e.preventDefault();
  const q = $('#q').value.trim(); if (!q) return;
  $('#q').value = ''; demander(q);
});
document.querySelectorAll('.chip').forEach(b => b.addEventListener('click', () => demander(b.textContent)));
$('#nouveau').addEventListener('click', () => { historique = []; localStorage.removeItem(CLE); afficher(); $('#q').focus(); });
afficher();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js');
