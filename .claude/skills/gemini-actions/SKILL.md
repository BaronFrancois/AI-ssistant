---
name: gemini-actions
description: Référence et méthode de la couche LLM d'AIssistant (Gemini uniquement — concours Google). À charger AVANT toute modification du mentor : prompts, provider, format de sortie (choix/QUÊTES), voix TTS, ou ajout d'actions structurées qui pilotent l'UI (surligner une ligne, lancer le script, poser une tâche). Couvre api/_lib/core.ts, le parsing client (mentorActions.ts) et le pont texte↔app.
---

# Gemini Actions — couche LLM d'AIssistant

Contrainte absolue : **modèles Google uniquement** (Gemini). Ne jamais proposer ni configurer Claude/GPT/autre. Pour le SDK Gemini à jour, utiliser `context7` (pas le skill `claude-api`, qui est Anthropic).

## Où vit la logique

- **Serveur (source de vérité)** : `api/_lib/core.ts`
  - `getConfiguredProvider()` : `LLM_PROVIDER` = `openrouter` (défaut actuel) ou `gemini`.
  - `getLiveModel()` : `LLM_MODEL` prioritaire → défaut `google/gemini-2.5-flash` (réglé en prod). TTS : `GEMINI_TTS_MODEL` / `GEMINI_TTS_VOICE`.
  - Handlers : `handleExplain`, `handleCoach`, `handleAnalyze`, `handleTts`. Streaming via `pipeLiveStream`. Journal via `LLM_LOG=1` → `logs/llm-latest.md`.
  - `getGeminiClient()` utilise `GEMINI_API_KEY` même quand le provider est OpenRouter (utile pour TTS, qui est Gemini-only).
- **Endpoints** : `api/gemini/{explain,coach,analyze,tts}.ts` (Vercel) + routes miroir dans `server.ts` (local).
- **Parsing client** : `src/lib/mentorActions.ts` (`parseMentorMessage`, `QUESTS_MARKER_RE`, `extractInlineChoices`). Rendu : `MentorMessageExtras.tsx` (choix + actions), `MentorMarkdown.tsx` (corps en markdown).

## Contrat de sortie que le client sait rendre

- **Choix cliquables** (conversation) : lignes `1. **Titre** : description` → cartes. `handleChoice` envoie un message.
- **QUÊTES** (actions) : bloc terminal
  ```
  ---
  QUÊTES:
  - libellé court | instruction
  ```
  Marqueur **tolérant** (`QUÊTES`/`QUETES`, `---` optionnel). Chaque ligne → bouton ➤. Le clic passe par **`onQuestAction`** (≠ choix) → `acceptMentorQuest` dans `App.tsx`.

## Le pont texte ↔ app (leviers déterministes existants)

Dans `App.tsx`, une action peut déclencher :
- **Surligner une ligne** : `setFocusSpot({ lineIndex, highlightText }); setFocusSpotKey(k => k+1)` (lineIndex 0-based ; highlightText = texte présent sur la ligne).
- **Exécuter** : `onRunScript()`.
- **Poser l'objectif** : `setMicroQuest({ label, task })`.

`acceptMentorQuest` parse déjà « ligne N » et l'intention d'exécution. Pour fiabiliser, préférer des **actions typées** plutôt que du NL.

## Principe directeur (UX)

- Réponse **courte** + **1 à 3 actions** concrètes max. Jamais de pavé.
- Détail différé au **survol** (`ContextualAiBubble`) plutôt que dans le chat.
- Erreurs en **langage humain** (cf. friendly-traceback), pas de traceback brute.
- Plus interactif ≠ plus bavard : c'est l'**environnement** (lint, viz, objectif) qui porte la charge, le LLM agit par actions précises.

## Direction recommandée : sortie structurée / function calling

Faire émettre au modèle des **actions typées** que l'app exécute de façon déterministe, p.ex. :
`set_task`, `highlight_line`, `flag_error`, `give_hint`, `run_script`.
- Définir le schéma (responseSchema / function declarations Gemini — vérifier l'API exacte via `context7`).
- Parser → dispatcher vers les leviers ci-dessus.
- Avantage : proactif, fiable, peu bavard ; unifie « choix » et « quêtes » sous un même système de schémas.

## Checklist avant de livrer un changement mentor

1. Provider/modèle restent Google ? (`LLM_MODEL=google/...`).
2. Sortie respecte le format choix/QUÊTES OU le schéma d'actions ?
3. Testé en vrai (taper → réponse → boutons agissent) — voir le skill `beginner-ux-check`.
4. Réponse courte + action concrète + pont vers l'éditeur quand pertinent ?
5. `npx tsc --noEmit` propre.
