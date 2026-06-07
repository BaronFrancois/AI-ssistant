# Plan UX — Interaction utilisateur ↔ LLM (AIssistant)

But : rendre l'échange élève↔mentor **rapide, cohérent et lisible** pour un
débutant total en Python, et unifier la fenêtre LLM en une modale flottante
redimensionnable + clipsable à droite, sans doublon.

## 1. Diagnostic (état actuel, daté 2026-06-04)

Surfaces LLM existantes :
| Surface | Lieu | Rôle | Problème |
|---------|------|------|----------|
| `LearningMentor` | dans `RightSidebar` (300px figé) | chat libre principal | étroit, illisible pour de longues réponses ; non redimensionnable |
| `LineMentorPanel` | dans `Editor` (clic sur une ligne) | aide ligne-à-ligne | son échange est **recopié** dans LearningMentor → **doublon** |
| `MissionHelpPanel` | dans `Editor` | guidage de mission | 3ᵉ point d'entrée d'aide |
| `CoachOverlay` / `ErrorCoachPopup` | overlays | coaching contextuel | encore d'autres entrées |
| `FloatingCopilot` | — | — | **code mort** (jamais rendu) |

Problèmes clés :
1. **Doublon de contenu** : `lineExchange` réinjecte le Q&R ligne dans la chat principale (LearningMentor `useEffect` l.95-114).
2. **Fenêtre LLM trop petite** : coincée dans 300px, pas de resize, mauvaise lecture.
3. **Trop de points d'entrée d'aide** (chat, ligne, mission, erreur, overlay) → l'élève ne sait pas où cliquer.
4. **Pas de « prochaine action » unique** évidente pour un débutant.
5. **Provenance opaque** (résolu : badge IA/Script ajouté) — l'élève voyait des réponses de secours sans le savoir.
6. **Interpréteur factice** (`mockPython.ts`) → sorties fausses sur du Python valide → érode la confiance (chantier séparé, priorité produit n°1).

## 2. Modèle d'interaction cible

- **Une seule fenêtre LLM** = `MentorDock` : modale flottante déplaçable + redimensionnable, ou **clipsée à droite** (remplace l'emplacement sidebar). Plus de mentor dupliqué.
- **Tout converge dans le dock** : chat libre, aide mission, aide ligne, aide erreur alimentent la même conversation (avec un fil d'« contexte » indiquant la source : ligne X, mission Y, erreur Z).
- **CTA primaire unique** toujours visible : « Prochaine étape » contextuelle (demander de l'aide → éditer → Run → valider). Les actions secondaires restent contextuelles.
- **Provenance visible** (fait) : badge IA·Gemini vs Script local sur chaque réponse.

## 3. Spéc fenêtre `MentorDock`

- 2 modes : `float` (modale au-dessus de tout, drag par l'en-tête, resize libre) et `dock-right` (clipsée bord droit, hauteur pleine).
- Drag : pointer events sur la barre de titre. Resize : poignées (coin bas-gauche en float).
- Bornes : min 320×280, max = viewport. Persistance position/taille/mode dans `localStorage`.
- Bouton bascule float↔dock, bouton minimiser (réduit en pastille flottante), `Esc` minimise.
- En `dock-right`, ne recouvre pas l'éditeur (pousse le layout) ; en `float`, overlay (n'empêche pas d'éditer derrière, pas de backdrop bloquant).
- z-index au-dessus des overlays coach.

## 4. Cohérence des CTA (parcours débutant canonique)

1. Onboarding → projet créé.
2. « Étape en cours » affiche la mission + **un seul** CTA primaire.
3. « Demander de l'aide » → ouvre le dock avec le contexte mission pré-rempli.
4. Le mentor répond + propose 1–3 **quêtes/choix** (boutons), pas du texte noyé.
5. L'élève édite → la ligne à toucher est **surlignée** ; le bouton Run clignote quand le code est prêt.
6. Run → vérification auto → palier validé → mission suivante.

Règles : jamais 2 panneaux d'aide ouverts en même temps ; chaque réponse finit par **une** action concrète ; vocabulaire constant (« Demander de l'aide », « Vérifier ma mission », « Run Script »).

## 5. Stratégie de test (rôle : élève qui ne connaît pas Python)

Via `chrome-devtools-mcp` sur le dev server local, scénarios scriptés :
- **S1 — Premier contact** : onboarding → comprendre quoi faire sans lire de doc. Mesure : nb de clics avant 1ʳᵉ exécution réussie ; points de blocage.
- **S2 — Demander de l'aide** : ouvrir le mentor, poser « je comprends pas », vérifier réponse IA (badge vert) + 1 action claire.
- **S3 — Corriger une erreur** : introduire une faute, suivre le coaching jusqu'à résolution.
- **S4 — Resize/dock** : flottant ↔ clipsé droite, redimensionner, recharger (persistance).
- **S5 — Anti-doublon** : aide ligne + chat → vérifier qu'aucun message n'apparaît deux fois.
Critères : ≤ 3 clics jusqu'au 1ᵉ succès ; zéro panneau dupliqué ; chaque écran a une action évidente ; réponses < 4 s perçues (streaming).

## 6. Exécution (phases)

- [x] **P0** Provenance IA/Script (badge + header `X-Mentor-Source`).
- [x] **P1a** Supprimer le code mort `FloatingCopilot`.
- [x] **P1b** `MentorDock` : float/dock-right/resize/persistance ; héberge `LearningMentor` ; retiré de la sidebar. *(commit d585d7e)*
- [x] **P1c** Supprimer le doublon : réinjection `lineExchange` retirée de la chat principale.
- [ ] **P2** Unifier aide ligne/mission/erreur → flux unique dans le dock (fil de contexte).
- [ ] **P3** CTA primaire unique « Prochaine étape » + nettoyage des entrées d'aide redondantes.
- [ ] **P4** Tests naïfs S1–S5 via chrome-devtools, itérations.
- [x] **P5** (séparé) `mockPython` remplacé par Pyodide (`src/lib/pythonRuntime.ts`) — vrai CPython WASM, lazy + fallback diagnostics.

> Document évolutif. Feedback utilisateur attendu après P1 pour orienter P2/P3.
