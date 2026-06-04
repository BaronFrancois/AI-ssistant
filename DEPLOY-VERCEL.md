# Déploiement Vercel — AIssistant

L'app = front Vite (React) + backend Gemini. Sur Vercel le front est servi en
statique (`dist/`) et le backend tourne en **serverless functions** sous `api/`.

## Architecture sur Vercel

| Route appelée par le front | Fichier serverless |
|----------------------------|--------------------|
| `POST /api/gemini/explain` | `api/gemini/explain.ts` |
| `POST /api/gemini/coach`   | `api/gemini/coach.ts` |
| `POST /api/gemini/analyze` | `api/gemini/analyze.ts` |
| `GET  /api/llm-log/recent` | `api/llm-log/recent.ts` |
| `GET  /api/llm-log/latest` | `api/llm-log/latest.ts` |
| `GET  /api/health`         | `api/health.ts` |

La logique réelle vit dans `api/_lib/core.ts` (préfixe `_` = pas une route).
Le serveur Express local (`server.ts`, `npm run dev`) importe le **même** core :
une seule source de vérité, dev et prod identiques.

## Déployer

### Option A — via le dashboard (recommandé)
1. Pousser le repo sur GitHub.
2. vercel.com → **Add New Project** → importer le repo.
3. Framework auto-détecté = Vite. `vercel.json` force déjà :
   - Build command : `vite build`
   - Output : `dist`
4. **Settings → Environment Variables** : ajouter
   - `GEMINI_API_KEY` = ta clé Google Gemini (Production + Preview)
5. Deploy.

### Option B — via CLI
```bash
npm i -g vercel
vercel            # premier deploy (preview)
vercel env add GEMINI_API_KEY     # coller la clé
vercel --prod     # deploy production
```

## Variables d'environnement

| Var | Rôle | Obligatoire |
|-----|------|-------------|
| `GEMINI_API_KEY` | clé API Gemini, **côté serveur uniquement** | oui (sinon mode hors-ligne) |
| `GEMINI_MODEL` | nom du modèle (défaut `gemini-2.5-flash`) | non — utile si un modèle est retiré |
| `LLM_LOG` | `0` pour désactiver le journal LLM | non |

> **Modèle retiré ?** Google retire régulièrement les anciens modèles (404
> `NOT_FOUND`). Pas besoin de toucher au code : poser `GEMINI_MODEL` sur un
> modèle courant. Lister les modèles dispo :
> `GET https://generativelanguage.googleapis.com/v1beta/models?key=...`

Sans `GEMINI_API_KEY`, l'app fonctionne quand même : les handlers basculent sur
les réponses *offline/fallback* déjà codées.

## Points d'attention spécifiques Vercel

- **Logs LLM éphémères.** Le système de fichiers Vercel est read-only sauf
  `/tmp`, et `/tmp` est vidé entre les invocations. `llmLog.ts` écrit donc dans
  `/tmp/logs` en best-effort : aucune erreur ne casse une requête, mais le
  journal n'est **pas persistant**. Pour de l'historique durable → brancher un
  store externe (Vercel KV, Postgres, Blob).
- **Timeout fonctions.** Le streaming Gemini peut dépasser 10s ; les routes
  `gemini/*` déclarent `maxDuration: 60` (max plan Hobby).
- **SPA fallback.** `vercel.json` redirige tout sauf `/api/*` vers `index.html`.

## Vérif locale avant push
```bash
npm install
npm run vercel-build     # doit produire dist/
npm run dev              # Express local sur http://localhost:3000
```
