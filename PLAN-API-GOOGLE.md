# PLAN — Implémentation API Google (design v3 → app réelle)

> Établi le 5 août 2026 après test local de `AIssistant v3.dc.html` (maquette OK :
> 4 onglets, mentor simulé, détection « perdu », modales formules/feedback — zéro erreur console).
> Référence maquette : `AIssistant - Documentation.md` (§7 « Simulé vs réel »).

---

## 0. Contexte concours — à verrouiller d'abord

**Build with Gemini XPRIZE** (Devpost) — dépôt avant le **17 août 2026, 13h00 PT = 22h00 Paris**.

Exigences du règlement qui impactent la technique :
- « Projects that include LLM functionality **must use the Gemini API** for at least one
  LLM call **in the deployed application** » → en prod : `LLM_PROVIDER=gemini` (appel direct
  `@google/genai`, clé AI Studio), **pas OpenRouter**. Le code le permet déjà.
- « A Project must use **at least one product from Google Cloud** » → le plus simple :
  **Firebase (Auth + Firestore)** pour comptes + persistance de progression — deux besoins
  déjà listés dans la maquette (« Progression en mémoire → persistance compte utilisateur »).
  À défaut, vérifier auprès du forum Devpost si l'API Gemini seule suffit.
- Dossier de soumission : vidéo < 3 min, URL du repo, **preuves d'utilisateurs (témoignages),
  de revenus, et de fonctionnement en prod** (logs, usage API). Critères de jugement :
  viabilité business (vrais utilisateurs, vrais revenus), « AI live in production », impact
  catégorie — pour nous : **Education & Human Potential**.

Conséquence : en 12 jours, on ne porte pas tout v3. On priorise (voir §4).

---

## 1. Ce qui existe déjà côté backend (rien à refaire)

`api/_lib/core.ts` (partagé Express local / fonctions Vercel), provider Gemini direct ou OpenRouter :

| Endpoint | Rôle | État |
|---|---|---|
| `POST /api/gemini/explain` | Dialogue mentor, streaming, fallback hors-ligne | ✅ prêt |
| `POST /api/gemini/coach` | Mission : `evaluate` / `hint` / `reveal` | ✅ prêt |
| `POST /api/gemini/analyze` | `scan` (résumé par ligne) / `flow` (trace d'exécution) en JSON | ✅ prêt |
| `POST /api/gemini/tts` | Voix mentor (`gemini-2.5-flash-preview-tts`) | ✅ prêt |
| `GET /api/health`, `/api/llm-log/*` | Diagnostic + journal (dev-only en prod) | ✅ prêt |

Modèle : `gemini-2.5-flash` (surchargable `GEMINI_MODEL`). L'exécution Python réelle est
déjà réglée **sans API** : Pyodide (`src/lib/pythonRuntime.ts`) remplace le mini-transpileur
JS de la maquette.

---

## 2. Fonctionnalités v3 → branchement API Google

Pour chaque élément simulé de la maquette : quoi brancher, sur quoi, et l'effort.

### A. Brancher sur l'existant (effort faible)
1. **Chat mentor + « Votre question »** → `explain` (streaming déjà géré).
   Garder la détection de détresse **locale** (`LOST_RE` de la maquette : gratuit, instantané) ;
   le LLM n'intervient que pour la réponse. Les boutons proposés dans le chat
   (« Explique-moi » / « Montre-moi la solution ») passent par la sortie structurée (cf. B1).
2. **Écoute passive / voix** → `tts` tel quel.
3. **Vérifier (jalons)** → heuristiques locales existantes (`taskVerification.ts`) en premier ;
   `coach:evaluate` en second avis quand l'heuristique doute (item déjà en ROADMAP).

### B. Étendre un endpoint existant (effort moyen)
1. **Réponses mentor avec actions cliquables** → `explain` : ajouter un mode
   `responseMimeType: application/json` (schéma `{text, actions[]}`) au lieu du parsing
   markdown de `mentorActions.ts`. (Déjà prévu ROADMAP §3 « format structuré ».)
2. **« Explique-moi » — démo guidée au curseur** → `analyze` : nouveau mode `guided-demo`
   calqué sur `flow` : `{steps: [{line, bubble, cursorAnchor}]}` **sans donner la solution**
   (contrainte explicite dans le prompt). Le front anime le curseur mentor de la maquette.
3. **« Montre-moi la solution » — diff VS Code + Appliquer / Je le tape** → `coach:reveal` :
   renvoyer un diff structuré `{lineStart, remove[], add[], rationale}` au lieu de texte,
   ancré sur les vraies lignes. Le front v3 a déjà l'UI (pop-up diff, validation à la frappe).
4. **Traduction du contenu pédagogique** (10 jalons × langues) → job **batch** Gemini avec
   cache (fichiers JSON versionnés), pas de traduction à la volée. FR/EN/ES d'abord.

### C. Créer (effort plus gros — dans l'ordre de valeur)
1. **Import de projet perso** (différenciateur n°1 de la maquette) →
   `POST /api/gemini/project-analyze` : fichiers uploadés → JSON
   `{comprehensionQuestions[], exercises[{anchorLines, instruction, solutionDiff}]}`,
   ancrés sur les **vraies lignes** (la maquette fixe la barre avec son projet d'exemple audité).
   Inclut la voie « proposer une idée » → découpage en 4 étapes + génération `projet.py`.
   Garde-fou langage : « Python uniquement » (contrôle local à l'import, comme la maquette).
2. **Analyse d'écran « Je vois »** → `POST /api/gemini/vision` : capture du DOM
   (`html-to-image`, déjà dans package.json) envoyée en partie image à `gemini-2.5-flash`
   (multimodal) → `{summary, nextAction}`. C'est LA démo « wow » pour la vidéo du concours.
3. **Recherche intelligente Connaissances** (« je voudrais faire un tri » → fiche `sorted()`)
   → au choix : classification Gemini JSON `{cardId, mentorSentence}` (simple, suffisant pour
   32 fiches) ou embeddings `gemini-embedding` si le catalogue grossit.
4. **Algo : « Vérifier avec l'IA »** (bac à sable pseudo-code) → `POST /api/gemini/algo-review` :
   `{verdict, issues[], hint}` sur le plan de l'élève.

### D. Hors API Gemini (mais nécessaires prod/concours)
- **Auth + persistance progression** → Firebase Auth + Firestore (coche « Google Cloud »).
- **Crédits « coups de main »** → compteur serveur (Firestore) décrémenté par appel mentor ;
  les formules de la maquette (Gratuit 30/mois · 5,99 €/mois 500 · pack 5 € 300) deviennent réelles.
- **Paiement** → Stripe (la maquette l'annonce déjà : « Paiement par Stripe »).
- **Preuve de prod pour le dossier** : le journal LLM est dev-only sur Vercel → brancher un
  mini-log persistant (Firestore/Vercel KV) : horodatage, endpoint, modèle, latence. Sert aussi
  de preuve d'« AI live in production ».

---

## 3. Note d'intégration du design

La maquette v3 est un fichier autonome (React UMD + Babel au chargement, ~190 Ko de code
embarqué, données scriptées : `OBJ_DEMO`, `OBJ_SOL`, `REF_CARDS`, `SAMPLE_PROJECT`,
`LOST_RE`…). Le portage = extraire ces écrans en composants dans `src/` (l'app Vite existante),
remplacer les constantes scriptées par les appels ci-dessus, et conserver Pyodide pour le Run.
Les données scriptées restent utiles telles quelles comme **fallback hors-ligne** (l'app a déjà
cette philosophie : `X-Mentor-Source: offline/fallback`).

---

## 4. Priorisation sur 12 jours (proposition)

**Vague 1 — l'app concourt (J1–J4)**
Porter le shell v3 (nav 4 onglets, éditeur, carte Objectif, mentor dock) branché sur
`explain`/`coach`/`analyze`/`tts` existants · `LLM_PROVIDER=gemini` · déploiement Vercel
(pipeline `DEPLOY-VERCEL.md` déjà prêt) · Firebase Auth + progression.

**Vague 2 — l'app encaisse et se prouve (J5–J8)**
Crédits réels + Stripe + modale formules · log d'usage persistant · B1/B2/B3 (actions
structurées, démo guidée, diff solution).

**Vague 3 — les démos qui marquent (J9–J11)**
C1 import projet (au moins la voie « idée → 4 étapes ») · C2 analyse d'écran · vidéo < 3 min ·
dossier Devpost (témoignages, chiffres, captures).

**J12 : marge.** Tout ce qui reste (C3, C4, D-traduction batch, ES) passe après le 17 août.

---

## 5. Incitation aux retours (décision produit)

Constat maquette : bouton **Feedback** (Un bug / Une idée, contexte joint automatiquement)
+ économie de crédits déjà en place.

Recommandation : **crédits gratuits, pas de réduction.**
- Monnaie interne existante, coût marginal ≈ un appel Flash (fractions de centime) ;
  une réduction, elle, rogne la preuve de **revenus** que le concours juge.
- Le crédit ramène l'utilisateur dans le produit (il revient le dépenser) — une réduction
  ne parle qu'aux payants.
- Barème simple : retour envoyé = **+3** · bug reproductible confirmé = **+10** ·
  témoignage publiable (avec accord explicite) = **+10**. Plafond mensuel (ex. 30) anti-farming ;
  1er retour du mois crédité instantanément, les suivants après modération.
- Règles d'hygiène : récompenser **l'acte de répondre, jamais la teneur positive** ;
  signaler « récompensé » si un témoignage est réutilisé publiquement ; consentement pour citer.
- Bonus : micro-NPS 1 clic après un jalon réussi (moment de satisfaction) → vivier de
  témoignages pour le dossier Devpost.
