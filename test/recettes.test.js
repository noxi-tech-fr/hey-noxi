import test from 'node:test';
import assert from 'node:assert/strict';
import { extraireRecettes, trouverRecette, adapterRecette, chargerRecettes } from '../public/recettes.js';

// Extrait au format du bundle minifié du site (clés sans guillemets, E("…"), .5, !0)
const BUNDLE = `var x=1,E=e=>e,Pf=[{id:"pate-crepes",name:"Pâte à crêpes",category:"base",image:E("123-abc"),servings:12,yield:["crêpe","crêpes",6],ingredients:[{q:250,u:"g",n:"de farine"},{q:4,u:"",n:"œuf",p:"œufs"},{q:50,u:"cl",n:"de lait"},{q:.5,u:"c. à café",n:"de vanille"},{n:"1 pincée de sel"}],steps:["Mélangez.","Cuisez, environ 1 min: chaud."],vege:!0},{id:"soupe-legumes",name:"Soupe de légumes",servings:4,ingredients:[{q:1,u:"kg",n:"de légumes"}],steps:[]}],y=2;`;

test('extraction des recettes du bundle', () => {
  const r = extraireRecettes(BUNDLE);
  assert.equal(r.length, 2);
  assert.equal(r[0].ingredients[3].q, 0.5);
  assert.equal(r[0].image, null);
  assert.equal(r[0].vege, true);
  assert.deepEqual(extraireRecettes('rien ici'), []);
});

test('trouver la bonne recette', () => {
  const r = extraireRecettes(BUNDLE);
  assert.equal(trouverRecette(r, 'recette de crêpes pour 30 personnes')?.id, 'pate-crepes');
  assert.equal(trouverRecette(r, 'une soupe de légumes')?.id, 'soupe-legumes');
  assert.equal(trouverRecette(r, 'recette de tiramisu'), null);
});

test('crêpes pour 30 personnes : ×5, 60 crêpes, œufs entiers', () => {
  const t = adapterRecette(extraireRecettes(BUNDLE)[0], 30, 'u');
  assert.match(t, /×5/);
  assert.match(t, /60 crêpes/);
  assert.match(t, /- 1250 g de farine/);
  assert.match(t, /- 20 œufs/);
  assert.match(t, /- 250 cl de lait/);
  assert.match(t, /- 2,5 c\. à café de vanille/);
  assert.match(t, /1 pincée de sel/);
});

test('chargement depuis le site', async () => {
  const faux = async (u) => ({ text: async () => String(u).includes('/assets/') ? BUNDLE : '<script type="module" src="/assets/index-X.js"></script>' });
  const r = await chargerRecettes('https://exemple.test/', faux);
  assert.equal(r.length, 2);
});
