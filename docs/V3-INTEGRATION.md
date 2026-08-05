# Design v3 — intégration dans l'app

> Vague 1 (5 août 2026) : la maquette v3 devient l'interface servie par défaut,
> avec le chat mentor branché sur l'API Gemini. Réf. produit : `PLAN-API-GOOGLE.md`.

## Le pipeline

```
design/v3/AIssistant.dc.html   export Claude design — PRISTINE, ne pas éditer
design/v3/support.js           runtime du design — PRISTINE
scripts/v3-bridge.methods.js   pont API (méthodes de classe injectées)
            │
            ▼   npm run build:v3        (relancé par npm run dev / build / Vercel)
public/v3/index.html           maquette + pont API — GÉNÉRÉ, ne pas éditer
public/v3/support.js           runtime avec React/Babel auto-hébergés (vendor/)
```

Nouvel export du design → remplacer les fichiers de `design/v3/`, relancer
`npm run build:v3`. Chaque greffe est protégée par une assertion : si l'export
change au point de casser un ancrage, le build **échoue avec un message clair**
(ajuster alors `scripts/build-v3.mjs`).

Les fichiers `public/v3/vendor/` (React, ReactDOM, Babel) sont suivis dans git
**et** vérifiés par le build : absents ou tronqués, `build:v3` les retélécharge
depuis unpkg/jsdelivr, et échoue bruyamment s'il n'y parvient pas — jamais de
squelette `{{ }}` silencieux en production.

## Routage

| URL | Sert |
|---|---|
| `/` | redirige vers `/v3/` (dev : `server.ts` · prod : `vercel.json` redirects) |
| `/v3/` | la maquette branchée (statique) |
| `/legacy` | l'ancienne interface React (fallback SPA, conservée pour transition) |
| `/api/*` | endpoints Gemini partagés (inchangés) |

## Ce qui est branché (vague 1)

- **Chat libre du mentor** → `POST /api/gemini/explain` en streaming, avec
  contexte (fichier actif, étape en cours, consigne, code complet,
  `conversationTurn`). Affichage progressif dans la bulle, nettoyage markdown
  léger (`mdLight`).
- **Conservé en local, par choix** : visite guidée de l'UI (`UI_RE`) et
  détection « utilisateur perdu » (`LOST_RE`) — instantanées et gratuites ;
  le LLM n'intervient qu'ensuite via les boutons proposés.
- **Replis en cascade** : pas de clé → le serveur répond en mode `offline`
  (badge « Mode hors-ligne » sur la bulle) ; réseau coupé / fichier ouvert en
  double-clic → réponse scriptée d'origine de la maquette.

## Ce qui reste simulé (vagues suivantes)

Démo guidée « Explique-moi » et diff « Montre-moi la solution » (contenus
auteur : voulu pour l'instant — extension `analyze:guided-demo` et
`coach:reveal` structuré prévues), analyse d'écran (endpoint vision, vague 3),
import de projet (vague 3), exécution Python (mini-transpileur de la maquette —
Pyodide à greffer), auth / crédits / paiement (vague 2), i18n.

## Petits écrans (1080p et moins)

Deux paliers, appliqués par le build (`scripts/v3-responsive.css` + seuil patché) :
≤ 1010 px de hauteur utile → carte Objectif condensée, **consigne visible** ;
< 780 px → mode compact d'origine de la maquette (consigne repliée).
Les volets gauche/droit restent réductibles (chevrons) et redimensionnables —
leurs poignées sont désormais visibles (fine bande au bord, plus marquée au survol).

## Tester en local

```bash
npm install
npm run dev          # http://localhost:3000 → redirige vers /v3/
# sans clé dans .env : le mentor répond en mode hors-ligne (badge sur la bulle)
# avec GEMINI_API_KEY : vraies réponses Gemini en streaming
```
