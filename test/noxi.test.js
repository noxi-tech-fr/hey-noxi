import test from 'node:test';
import assert from 'node:assert/strict';
import { nettoyerHistorique, versHtml, domaine, reponseDemo } from '../public/noxi.js';

test('historique : filtre et limite à 10', () => {
  const h = [...Array(14)].map((_, i) => ({ role: i % 2 ? 'ia' : 'moi', texte: 'm' + i }));
  h.push({ role: 'pirate', texte: 'x' }, null, { role: 'moi', texte: '  ' });
  const r = nettoyerHistorique(h);
  assert.equal(r.length, 10);
  assert.equal(r.at(-1).texte, 'm13');
  assert.deepEqual(nettoyerHistorique('nope'), []);
});

test('markdown : gras, puces, échappement', () => {
  const html = versHtml('Salut **toi** <script>\n- un\n- deux\nfin');
  assert.equal(html, '<p>Salut <strong>toi</strong> &lt;script&gt;</p><ul><li>un</li><li>deux</li></ul><p>fin</p>');
});

test('domaine des sources', () => {
  assert.equal(domaine('https://www.marmiton.org/x', 'Recette'), 'marmiton.org');
  assert.equal(domaine('https://vertexaisearch.cloud.google.com/abc', 'lemonde.fr'), 'lemonde.fr');
});

test('mode démo', () => {
  assert.match(reponseDemo('quelle météo demain ?').reponse, /Paris/);
  assert.match(reponseDemo('qui a gagné ?').reponse, /Mode démo/);
});

import { parleDeJustine, SITES } from '../public/noxi.js';
test('détection des questions sur Justine', () => {
  assert.ok(parleDeJustine('Quels sont les projets de Justine ?'));
  assert.ok(parleDeJustine("Qui t'a créé ?"));
  assert.ok(!parleDeJustine('Quelle météo demain ?'));
  assert.ok(SITES.length <= 20);
});

import { questionRecette } from '../public/noxi.js';
test('questions de recette', () => {
  assert.deepEqual(questionRecette('recette de crêpes pour 30 personnes'), { personnes: 30 });
  assert.deepEqual(questionRecette('comment cuisiner une tarte'), { personnes: null });
  assert.equal(questionRecette('météo demain'), null);
});
