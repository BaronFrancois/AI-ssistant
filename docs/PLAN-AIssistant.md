# AIssistant — Curriculum Python, arbre de compétences & feuille de route

> **La vision en trois phrases.** AIssistant tient l'apprenant par la main, puis
> retire les rails un par un jusqu'à l'autonomie. Chaque compétence se gagne en
> trois gestes — **voir**, **refaire seul**, **expliquer** — façon arbre de
> compétences de jeu de rôle. L'apprenant peut tout faire dans des exercices
> guidés, **ou** rester dans un seul projet personnel et y valider ses
> compétences au fil de l'eau.

Ce document est la **boussole** du projet : objectifs pédagogiques, contenu du
curriculum, structure de l'arbre, modèle de maîtrise, et état d'avancement.

---

## 1. Principes pédagogiques

1. **Étayage puis estompage** (scaffolding & fading) — « je fais / on fait / tu
   fais ». On montre, on accompagne, puis on s'efface. L'autonomie n'est pas un
   bonus de fin : c'est la destination par défaut.
2. **Les trois clés** (formulées par François) :
   - **Répétition** — refaire, sous des angles variés, ancre le geste.
   - **Compréhension** — savoir *pourquoi*, pas seulement *comment*.
   - **Évolution** — transférer à du neuf, dans son propre projet.
3. **Un seul projet, si l'apprenant le souhaite** — plutôt que des exercices
   isolés, on peut valider les compétences **en contexte**, dans le projet que
   la personne construit. Le système détecte quand son code exerce un concept et
   propose de valider les paliers correspondants.

---

## 2. Le modèle de maîtrise — les 3 portes (30 / 30 / 30 + 10)

Chaque **compétence** (nœud de l'arbre) se remplit par paliers cumulatifs :

| Porte | Geste | Crédit | Comment c'est validé |
|------|-------|:-----:|----------------------|
| 👁️ **Voir** | Suivre la démonstration « montre-moi » | **+30 %** | La démo `GhostDemo` (générée ou enregistrée) a été jouée jusqu'au bout. |
| 💪 **Refaire seul** | Réussir l'exercice **sans IA** | **+30 %** | `step.verify(code, stdout)` passe alors qu'aucune aide n'a été utilisée (crédit `solo`). |
| 🗣️ **Expliquer** | Verbaliser le concept correctement | **+30 %** | Une *porte d'explication* : l'apprenant explique, le mentor (Gemma local) évalue. **À construire.** |
| 🌱 **Transférer** | Réutiliser le concept dans **son** projet | **+10 %** | Le code du projet personnel exerce le concept et passe une vérification contextuelle. |

**Seuils (façon Skyrim, à arbitrer) :**
- **Bronze — « Découvert »** : ≥ 30 % (vu).
- **Argent — « Appris »** : ≥ 60 % (vu + refait seul). **Débloque les nœuds suivants.**
- **Or — « Maîtrisé »** : ≥ 90 % (+ expliqué).
- **Éclat — « Ancré »** : 100 % (+ transféré dans le projet).

### Réconciliation avec l'existant

Le code actuel (`skillTree.ts`) crédite déjà l'autonomie via `HELP_CREDIT` :
`solo = 1`, `guided = 0,75`, `heavy = 0,5`. Le nouveau modèle **englobe** cet
acquis :

- « Voir » correspond à une complétion `guided`/`heavy` (aide utilisée).
- « Refaire seul » correspond à une complétion `solo`.
- Conséquence : il faut passer d'**une** complétion par étape à un **suivi par
  portes** (un petit objet `{ vu, refaitSolo, explique, transfere }` par
  compétence) — c'est l'évolution centrale de la donnée de progression.

> La porte **« Expliquer »** est la seule brique pédagogique entièrement
> nouvelle. Tout le reste réutilise ce qui existe déjà (démos, `verify`, crédit
> d'autonomie).

---

## 3. Le curriculum Python complet

Découpé en **compétences** (= nœuds de l'arbre). Chaque compétence porte des
exercices guidés *et* peut être validée en contexte projet. Les flèches notent
les **prérequis** (arêtes de l'arbre).

| # | Compétence | Prérequis | Concept clé | Exemples d'exercices (voir → refaire → expliquer) |
|---|-----------|-----------|-------------|----------------------------------------------------|
| 0 | **Premiers pas** | — | `print`, lancer un script | Afficher un message → modifier le message → « que fait `print` ? » |
| 1 | **Variables & types** | 0 | `str`, `int`, `float`, affectation | Stocker une valeur → créer la sienne → « différence `"3"` vs `3` ? » |
| 2 | **f-strings** | 1 | interpolation `f"{x}"` | Lire une f-string → injecter `{nom}` → « pourquoi le `f` ? » |
| 3 | **Opérateurs & expressions** | 1 | arithmétique, comparaison, booléens | Calculer → adapter une formule → « ordre des opérations ? » |
| 4 | **Conditions** | 3 | `if` / `elif` / `else` | Suivre un branchement → ajouter un cas → « quand `elif` ? » |
| 5 | **Boucles** | 3 | `for`, `while`, `range` | Parcourir → compter → « `for` vs `while` ? » |
| 6 | **Listes** | 5 | création, index, méthodes | Lire une liste → ajouter/filtrer → « index 0 ? » |
| 7 | **Fonctions & flux** | 2, 4 | `def`, `return`, appel | Survol du flux → adapter un appel → créer `dire_au_revoir` → « rôle de `return` ? » |
| 8 | **Dictionnaires** | 6 | clés/valeurs, accès | Lire un dict → ajouter une clé → « liste vs dict ? » |
| 9 | **Chaînes (méthodes)** | 2 | `.upper`, `.split`, `.strip`… | Transformer une chaîne → nettoyer une entrée → « immuabilité ? » |
| 10 | **Erreurs & exceptions** | 7 | tracebacks, `try` / `except` | Observer une erreur → la corriger → protéger un appel → « pourquoi pas tout `try` ? » |
| 11 | **Fichiers & I/O** | 8, 10 | `open`, lecture/écriture | Lire un fichier → écrire une sortie → « pourquoi fermer ? » |
| 12 | **Modules & imports** | 7 | `import`, bibliothèque standard | Importer `math` → utiliser une fonction → « espace de noms ? » |
| 13 | **Données (pandas)** | 6, 10, 11 | `read_csv`, `dropna`, filtres | Charger un CSV → nettoyer → « qu'est-ce qu'un DataFrame ? » |
| ★ | **Projet autonome (capstone)** | tronc validé | composer tout | Construire un petit programme de bout en bout, **sans rails**. |

> L'app couvre aujourd'hui surtout les compétences **0, 2, 7, 10** (objets
> `read-greeting`, `understand-fstring`, `adapt-greeting`, `new-function`,
> `trigger-error`). Le reste est à écrire comme données de curriculum.

---

## 4. L'arbre de compétences « à la Skyrim »

- **Constellations = modules.** Tronc « Fondations » (0→7), branche « Données »
  (8, 11, 13), branche « Robustesse » (10), branche « Outils » (12).
- **Étoiles = compétences.** Chaque étoile s'illumine par paliers
  **bronze → argent → or → éclat**, selon les portes remplies.
- **Arêtes = prérequis.** Une étoile ne s'active que si ses prérequis sont au
  moins **argent** (« appris »). On peut donc avancer sans tout maxer — mais une
  constellation ne « brille » en or que lorsque ses étoiles sont maîtrisées.
- **Anneau de progression.** Autour de chaque étoile, un anneau en 3–4 segments
  montre l'état des portes (vu / refait / expliqué / transféré) — lecture
  instantanée de « où j'en suis » sur ce concept.
- **Le fil rouge de l'autonomie.** Une jauge globale « Autonomie » = part des
  compétences atteintes **en solo** (porte « Refaire seul ») vs avec aide. C'est
  elle qui pilote l'**estompage** : plus elle monte, plus l'app propose les
  démos spontanément… moins souvent.

L'écran `ProgressTree` existe déjà ; l'évolution consiste à : (a) afficher les
nouveaux nœuds, (b) dessiner l'anneau des portes, (c) gérer les prérequis
visuellement (étoiles verrouillées/déverrouillées).

---

## 5. Le mode « un seul projet »

Deux parcours, au choix de l'apprenant (déjà présents dans l'onboarding : « J'ai
un projet en tête » / « Propose-moi des idées ») :

- **Parcours guidé** — exercices canoniques, idéaux pour découvrir un concept à
  froid (porte « Voir » + « Refaire »).
- **Parcours projet** — l'apprenant construit *son* idée. Le système :
  1. analyse son code après chaque exécution,
  2. **détecte** les concepts réellement employés (une boucle, une fonction, une
     exception gérée…),
  3. propose de **valider en contexte** les portes correspondantes (« Tu viens
     d'écrire ta première fonction — veux-tu valider la compétence *Fonctions* ? »),
  4. **bascule sur un exercice guidé** si un prérequis manque pour avancer.

C'est ce qui réalise concrètement « **tenir la main jusqu'à l'autonomie, dans la
durée et dans un vrai projet** ».

---

## 6. Cartographie sur l'app existante

| Brique du plan | État dans le code |
|----------------|-------------------|
| Boucle « voir → à toi » | ✅ `GhostDemo` (démonstration + phase pratique validée par `verify`) |
| Génération des démonstrations | ✅ `stepToGuide` (déterministe depuis le `CurriculumStep`) |
| Démos par enregistrement | ✅ `demoRecording` + `useDemoRecorder` (record/replay des snapshots de code) |
| Crédit d'autonomie | ✅ `HELP_CREDIT` (solo/guided/heavy) + crédit « guidé » quand le guide sert |
| Arbre de compétences | ◑ `skillTree.ts` (5 modules) + `ProgressTree` (visuel) — **partiel** |
| Curriculum (contenu) | ◑ `objectives.ts` — **2 objectifs seulement** |
| Layout adaptable (focus pédagogique) | ✅ panneaux redimensionnables / repliables / pilotables |
| Porte « Expliquer » | ⏳ à construire |
| Suivi par 3 portes | ⏳ à construire (remplace la complétion unique) |
| Mode « projet unique » | ⏳ à construire (détection de concepts en contexte) |

---

## 7. Avancée — état au fil des itérations

### ✅ Fait

- **Boucle pédagogique** montre-moi → à toi, avec projecteur, curseur fantôme et
  bulles (`GhostDemo`).
- **Phase « à toi »** validée par la vraie condition de réussite (`step.verify`).
- **Générateur déterministe** `stepToGuide` : la démo se construit depuis le
  `challengeType` du step (structure fixe, ton adaptable par le LLM ensuite).
- **Démos enregistrées** : un expert résout, on rejoue ses frappes ; le replay
  tape la solution dans l'éditeur puis rend la main.
- **Crédit d'autonomie** : réussir pendant le guide compte « guidé », pas
  « solo » → fondation de l'estompage.
- **Onboarding** : le tutoriel par défaut lance la démo de l'étape en cours.
- **UI / layout** : une seule sidebar droite ; panneaux gauche, droit **et**
  terminal redimensionnables, repliables (rails de réouverture), persistés, et
  **pilotables par programme** (`useLayout`) pour que le guide ajuste la vue ;
  header gauche corrigé en faible largeur ; onglet « Debug » → **« Variables »**
  (clarifié).
- **Back-office LLM** : fournisseur basculable Gemma local (LM Studio) /
  Anthropic.
- **Modèle de maîtrise à 3 portes — Phase A** ✅ : suivi par portes
  (`vu / refaitSolo / explique / transfere`) par compétence, poids 30/30/30/10,
  paliers bronze/argent/or/éclat, **persisté** (`useSkillMastery`). Badge dans
  le header (4 icônes + palier + %). Portes câblées : **« Vu »** s'ouvre au
  lancement du guide, **« Refait seul »** à une réussite en solo. *Vérifié à
  l'écran* : lancer le guide → « Découvert · 30 % ».

### ⏳ En cours / à venir (par phases)

**Phase A — Modèle de maîtrise à 3 portes** ✅ *fait* (portes « Vu » + « Refait
seul » + badge + persistance). Restent à brancher les portes « Expliquer »
(Phase B) et « Transférer » (Phase E), et à propager le modèle dans le calcul de
maîtrise global / l'arbre.

**Phase B — Porte « Expliquer »**
- Une interface où l'apprenant explique le concept ; évaluation par le mentor
  (Gemma) avec retour bienveillant ; crédit de la porte si l'explication tient.

**Phase C — Curriculum complet**
- Écrire les compétences 1, 3, 4, 5, 6, 8, 9, 11, 12, 13 comme données
  (`objectives.ts` / `skillTree.ts`), avec exercices et `verify`.

**Phase D — Arbre enrichi**
- Visualiser les nouveaux nœuds, l'anneau des portes, les prérequis
  verrouillés/déverrouillés, la jauge « Autonomie ».

**Phase E — Mode projet unique**
- Détection des concepts employés dans le code du projet ; validation des portes
  en contexte ; bascule vers un exercice guidé si un prérequis manque.

**Phase F — Estompage visible**
- Réduire spontanément la prééminence des aides à mesure que l'autonomie monte.

---

## 8. Décisions à arbitrer

- **Pondération exacte des portes** : 30/30/30/10, ou 33/33/34 sans la porte
  « transférer » ? (le « transférer » est ce qui lie à ton idée de projet unique).
- **Seuil de déblocage** : argent (60 %) pour avancer — trop permissif ? trop strict ?
- **Porte « Expliquer »** : explication **écrite** (zone de texte) ou **orale**
  (dictée) ? Évaluation stricte ou indulgente ?
- **Détection de concepts** (mode projet) : analyse statique simple (regex/AST
  Python) ou délégation au LLM ?

---

## 9. Prochaine étape recommandée

**Phase A** d'abord (le modèle à 3 portes), parce qu'elle transforme la donnée
de progression et conditionne tout le reste (arbre, estompage, projet). Une fois
la donnée en place, la **porte « Expliquer »** (Phase B) est le geste qui rend
ta vision « compréhension » tangible.

> *Document vivant — à mettre à jour à chaque itération. La section « Avancée »
> sert de journal de bord.*
