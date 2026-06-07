# AIssistant

Plateforme d'apprentissage **Python** pour grands débutants : éditeur + terminal +
parcours guidé par missions + **mentor IA** (Google Gemini). L'objectif est un
parcours non bloquant, visuel et adaptatif, où l'élève voit où il en est et quoi
faire ensuite.

## Stack

- **Front** : React 19 + Vite 6 + Tailwind 4 (TypeScript)
- **API** : handlers partagés (`api/_lib/core.ts`) exposés à la fois par
  - un serveur **Express** local (`server.ts`, via `tsx`) pour le dev,
  - des **fonctions serverless Vercel** (`api/*.ts`) en production.
- **LLM** : `@google/genai`, modèle `gemini-2.5-flash` (surchargable via `GEMINI_MODEL`).

## Démarrer en local

Prérequis : Node.js ≥ 20.

```bash
npm install
cp .env.example .env          # puis renseigner GEMINI_API_KEY
npm run dev                   # éditeur + API Express sur http://localhost:xxxx
```

La clé Gemini se crée sur **https://aistudio.google.com/apikey** (format `AIza…`,
39 caractères). Sans clé, l'app reste utilisable : les handlers basculent sur des
réponses **hors-ligne** scriptées (voir `buildOfflineExplainText`).

## Scripts

| Commande | Rôle |
|----------|------|
| `npm run dev` | Serveur de dev (Vite + Express via tsx) |
| `npm run build` | Build front (Vite) + bundle serveur (esbuild) |
| `npm run lint` | Typecheck (`tsc --noEmit`) |
| `npm test` | Tests unitaires (Vitest) |
| `npm run test:watch` | Vitest en watch |

## API

| Endpoint | Rôle |
|----------|------|
| `POST /api/gemini/explain` | Explication / dialogue mentor (streaming) |
| `POST /api/gemini/coach` | Coaching de mission (evaluate / hint / reveal) |
| `POST /api/gemini/analyze` | Scan code ou flux d'exécution (JSON) |
| `GET /api/health` | Diagnostic (présence/forme de la clé, modèle) |
| `GET /api/llm-log/recent`, `/latest` | Journal des échanges LLM (voir limite ci-dessous) |

Chaque réponse porte l'en-tête **`X-Mentor-Source`** : `gemini` (LLM en direct),
`offline` (pas de clé) ou `fallback` (appel LLM échoué).

## Déploiement

Voir **[DEPLOY-VERCEL.md](DEPLOY-VERCEL.md)**. L'essentiel :

- Définir `GEMINI_API_KEY` dans **Settings → Environment Variables** (Production),
  valeur brute sans guillemets. L'app **n'utilise pas** l'AI Gateway de Vercel.
- `vercel.json` build le front via `buildCommand`; les fonctions sont auto-détectées.
- Le projet est en `"type": "module"` : les imports relatifs des fonctions
  serverless **doivent porter l'extension `.js`** (sinon `ERR_MODULE_NOT_FOUND` au
  runtime ESM).

> ℹ️ **Journal LLM = dev-only.** En prod (Vercel), le seul stockage accessible
> (`/tmp`) est éphémère et propre à chaque instance ; la journalisation persistée y
> est donc **désactivée** (`isLlmLogEnabled()` renvoie `false`, les endpoints
> renvoient un `notice`). Forçable avec `LLM_LOG=1`. Pour un vrai journal en prod,
> brancher un store partagé (Vercel KV / Postgres).

## Architecture

| Zone | Fichiers clés |
|------|---------------|
| Logique LLM partagée | `api/_lib/core.ts` |
| Missions / parcours | `src/lib/curriculum/*` |
| Pédagogie (concepts, tokenize) | `src/lib/didactic/*` |
| Parseur réponses mentor | `src/lib/mentorActions.ts` (+ tests) |
| Repli hors-ligne mentor | `src/lib/lineMentorFallback.ts` |
| Mentor UI | `MentorDock.tsx`, `LearningMentor.tsx`, `LineMentorPanel.tsx` |
| État global | `src/App.tsx` |

Suivi produit : **[ROADMAP.md](ROADMAP.md)** · UX mentor : **[PLAN-UX-MENTOR.md](PLAN-UX-MENTOR.md)**.

> ℹ️ L'exécution Python utilise **Pyodide** (vrai CPython compilé en WebAssembly,
> `src/lib/pythonRuntime.ts`), chargé paresseusement depuis le CDN au premier Run.
> Si Pyodide ne peut pas charger, on retombe sur les diagnostics statiques
> (`src/lib/pythonDiagnostics.ts`) — jamais sur une fausse sortie.
