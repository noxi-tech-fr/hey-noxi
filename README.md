# Hey Noxi ✨

Jour 7/10 du défi « 10 jours, 10 projets IA ». On pose une question comme à Google, **Gemini cherche sur le web (recherche Google intégrée) et répond en quelques lignes avec ses sources**.

- Historique de la conversation gardé dans le navigateur (questions de suivi possibles)
- Réponse courte + puces, sources cliquables
- Mode démo sans clé : `/?demo`

## Lancer en local (PowerShell)

```powershell
$env:GEMINI_API_KEY = "ta-cle"   # facultatif, sinon mode démo
node dev.js                       # http://localhost:3000
npm test
```

## Déployer sur Vercel

Importer le repo, puis ajouter la variable `GEMINI_API_KEY` (https://aistudio.google.com/apikey).
Options : `GEMINI_MODEL` (par défaut `gemini-flash-lite-latest,gemini-3.8-flash`), `HEY_NOXI_WEB=0` pour couper la recherche web.

Stack : vanilla JS, fonction Vercel `api/demander.js`, API Gemini + Google Search grounding, tests `node --test`.
