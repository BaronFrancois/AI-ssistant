# AIssistant — Suivi de projet

> Fichier vivant : mis à jour au fil des sessions de développement.  
> **Dernière mise à jour :** 30 mai 2026

---

## Vision

Plateforme d'apprentissage Python intégrée : éditeur + terminal + parcours guidé + mentor IA.  
L'objectif est un parcours **non bloquant**, visuel et adaptatif, où l'élève voit concrètement où il en est et comment progresser.

---

## ✅ Fait (livré)

### Hub d'apprentissage
- [x] Panneau **Parcours** (droite) remplace le chat flottant et le « ? » inline
- [x] Missions structurées (`objectives.ts`) avec validation locale (`verify`)
- [x] Niveaux d'aide 1 / 2 / 3 (didactic level)
- [x] Onboarding projet (idée, import, templates)

### Mentor & aide
- [x] **LearningMentor** dans le panneau Parcours
- [x] **LineMentorPanel** (clic ligne vide, niveau 3) — popup déplaçable
- [x] **MissionHelpPanel** inline (aide mission, indices, flux)
- [x] Streaming des réponses LLM (texte progressif)
- [x] Anti-formules répétitives dans les prompts serveur
- [x] **Options cliquables** (Option A/B/C…) extraites du markdown LLM
- [x] **Quêtes dynamiques** → bloc « Quête choisie » dans Étape en cours
- [x] Sync échanges ligne vide → panneau Mentor

### Coach & code
- [x] Annotations coach cliquables (Run, Valider, focus code)
- [x] Flux d'exécution (double-clic, surlignage ligne/token)
- [x] Scan code local + analyse Gemini (`/api/gemini/analyze`)
- [x] Highlight mission « Alice » corrigé

### Gamification (v1)
- [x] **Battle pass** visuel (5 paliers, XP, Saison 1)
- [x] Filtrage missions selon palier + niveau d'aide

### UI / style
- [x] Système **skeuomorphique** hors éditeur (`ui-skeuo-*` dans `index.css`)
  - Boutons relief / hover / enfoncé (logique des boutons « Solutions »)
  - Cartes de choix lisibles (label + description, contraste renforcé)
  - Variantes surface claire (popup mentor) et sombre (panneau Parcours)

### Technique
- [x] API : `/api/gemini/explain`, `/coach`, `/analyze`, `/health`
- [x] Fallback hors-ligne (réponses + typewriter simulé)
- [x] Build Vite + serveur Express (`npm run dev`)

---

## 🔄 En cours / à peaufiner

- [ ] Étendre le skeuomorphisme à **ProjectOnboarding**, **MissionHelpPanel**
- [x] Validation automatique des **quêtes choisies** (Alice, au-revoir, variable) + surlignage
- [ ] Boutons de choix aussi dans l'aide mission (feedback coach)
- [ ] Quêtes journalières générées par le LLM selon le palier battle pass
- [ ] Intégrer le code source exact des boutons de référence (si fourni) pour affiner les dégradés

---

## 📋 À faire (priorités suggérées)

### 1. Arbre de compétences (prochaine grosse feature)
- [x] **v1** : modules pondérés (`skillTree.ts`), crédit partiel solo / guidé (75 %) / heavy (50 %)
- [x] Persistance locale `localStorage` (`stepProgress`)
- [x] `ProgressTree` connecté aux étapes du parcours + crédit obtenu par module
- [x] Vérification locale des quêtes mentor (`taskVerification.ts`) + surlignage code
- [x] Propositions graduées Essentiel / Approfondir / Bonus dans le mentor ligne
- [ ] Validation LLM générique (endpoint analyze `verify`) en complément des heuristiques
- [ ] Visualisation graphe / prérequis interactifs
- [ ] Missions générées par profil

### 2. Parcours adaptatif
- [ ] Missions générées / reformulées par le LLM selon le profil
- [ ] Historique de progression persisté (localStorage → puis compte utilisateur)
- [ ] Saisons battle pass avec récompenses métier (badges, déblocages UI)

### 3. Mentor
- [ ] Mémoire de session (éviter de reposer les mêmes options)
- [ ] Format structuré côté serveur (JSON) en plus du markdown pour les choix
- [ ] Voix / tonalité adaptée au palier battle pass

### 4. Éditeur (reste flat / pro — volontaire)
- [ ] L'environnement code + terminal **ne** passe **pas** en skeuomorphisme
- [ ] Continuer polish flux, sélection mot à mot, aide inline

### 5. Qualité & ops
- [x] Tests parseur `mentorActions.ts` (formats Option A/B/C, paliers, quêtes) — Vitest
- [x] Tests missions `verify()` (`objectives` + `taskVerification` + `pythonRuntime` fallback + `editorLearningHint`)
- [x] CI build + lint + test (GitHub Actions `.github/workflows/ci.yml`)
- [x] Documentation `.env` / déploiement (README réécrit + `DEPLOY-VERCEL.md`)
- [x] **Interpréteur réel** : `mockPython.ts` remplacé par Pyodide (`pythonRuntime.ts`, CPython WASM lazy, fallback diagnostics)
- [x] Journal LLM : assumé **dev-only** (désactivé sur Vercel, `notice` côté client) — store partagé KV à brancher plus tard si besoin prod
- [ ] **Vérif Pyodide navigateur** : confirmer en réel (print/fonctions/f-strings/boucles) via `npm run dev` — le test auto ne couvre que le fallback hors-réseau
- [ ] **Bug à resserrer** : `taskVerification.ts` + step `new-function` comptent une fonction *seulement définie* comme « appelée » (le `def …(` matche le check d'appel) ; distinguer def vs appel réel

---

## Architecture rapide

| Zone | Fichiers clés |
|------|----------------|
| Missions | `src/lib/curriculum/objectives.ts`, `progression.ts`, `questPass.ts`, `skillTree.ts`, `taskVerification.ts`, `stepProgress.ts` |
| Mentor UI | `LearningMentor.tsx`, `LineMentorPanel.tsx`, `MentorMessageExtras.tsx` |
| Choix LLM | `src/lib/mentorActions.ts` |
| Style UI | `src/index.css` (`.ui-skeuo-*`, `.ui-surface--*`) |
| Coach | `src/lib/coach/annotations.ts`, `CoachOverlay.tsx` |
| API | `server.ts` |
| État global | `src/App.tsx` |

---

## Notes de session

### 30 mai 2026 (suite)
- Arbre de compétences v1 : modules pondérés, crédit partiel selon aide, persistance localStorage
- Vérification auto quêtes mentor (Alice / au-revoir / variable) + surlignage éditeur si non fait
- CTAs gradués Essentiel · Approfondir · Bonus dans le mentor ligne

### 30 mai 2026
- Journal LLM : `logs/llm-latest.md` + API `/api/llm-log/recent` + panneau « Journal LLM » dans Parcours

### 28 mai 2026 (suite)
- Parseur options élargi : titres libres `**Rendre le jeu… (L'option "Dialogue")**`
- Nettoyage intro verbeuse (Bonjour / félicitations) + `conversationTurn` côté API
- Prompt serveur : format liste obligatoire pour les choix interactifs

### 28 mai 2026
- Streaming mentor + quêtes cliquables + battle pass v1
- Fix parseur options `**Option A (Interactivité) :**` (deux-points dans le gras)
- Refonte lisibilité + skeuomorphisme panneau Parcours / mentor / choix

---

## Comment mettre à jour ce fichier

À chaque session significative : cocher les items livrés, ajouter une ligne dans **Notes de session**, ajuster **À faire**.
