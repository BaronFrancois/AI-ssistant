# Rapport autopilot — 7 août 2026

Point de départ `dd9d62a`, arrivée `457daca`. **Six commits, tous poussés sur
`origin/main`.** Rien n'a été déployé en production, comme demandé.

À chaque incrément : lint, tests, `audit:content`, `build:v3`, plus une
vérification mesurée au navigateur pour tout ce qui touche à l'interface. Trois
revues de diff par sous-agent, dont les trouvailles sont traitées plus bas.

| | Avant | Après |
|---|---|---|
| Tests | 87 | **106** |
| Jalons outillés | 9 | **13** |
| Solutions vérifiées par l'audit | 0 | **18** |
| Modules audités en cascade | 0 | **25** |
| Exécution Python | **factice** | **réelle (Pyodide)** |

---

## La trouvaille principale : le terminal ne lançait rien

Vous aviez diagnostiqué « il manque des appels de fonctions, ni output ». Les
appels manquants étaient réels et sont corrigés — mais la cause profonde est
plus radicale. `runScript` n'exécutait rien :

```js
{ id: 'o' + Date.now(), kind: 'stdout',
  text: "Bonjour, Développeur ! Bienvenue dans l'espace de travail…" }
```

Une chaîne codée en dur. Quel que soit le code écrit — une boucle, une erreur
volontaire, un fichier vide — le terminal répondait toujours cette phrase.
Aucun exercice ne pouvait rien démontrer.

Le vrai moteur existait déjà dans le dépôt : `src/lib/pythonRuntime.ts`,
Pyodide, écrit pour l'ancienne interface avec exactement cette motivation —
*« produced fake output on valid Python and eroded learner trust »*. Il n'avait
jamais été branché sur la v3.

C'est fait. Vérifié avec du code écrit à la main :

```
def carre(n): return n * n        →  carre de 0 = 0, 1 = 1, 2 = 4, 3 = 9
print(10 / 0)                     →  ZeroDivisionError, File "<exec>", line 7
```

Trois messages honnêtes, traduits FR/EN/ES : démarrage du moteur, moteur
indisponible (en précisant que le code de l'élève n'est pas en cause), et
script exécuté sans rien afficher. **Jamais de fausse réussite** — c'est ce qui
érode la confiance d'un débutant.

---

## Les quatre chantiers

### 1. Repli du volet gauche — corrigé

Votre capture montrait des slivers de contenu. Cause mesurée : le `padding:10px`
que j'avais ajouté la veille pour le fond arrondi empêchait la largeur de tomber
à zéro (en `box-sizing: border-box`, un élément ne descend pas sous ses propres
marges internes). L'`aside` restait large de 20 px.

Nouvel attribut `data-left-fold`, piloté par l'état `leftOpen` du design.
Mesuré : 20 px → 0, aucune fuite au hit-testing, dans les deux thèmes. Le volet
droit n'était pas touché — c'était bien ma régression.

### 2. Menu « Montre-moi » — corrigé

Le menu n'était pas *sous* quelque chose : il était **découpé**. Dès qu'une
hauteur est imposée par le redimensionnement de la carte Objectif, celle-ci
passe en `overflow:auto`. Mesuré : menu à y=256, section s'arrêtant à y=247 —
144 px hors champ, donc invisible en entier.

Attribut `data-menu-open` piloté par `showMenuOpen` : la carte repasse en
`overflow:visible` et monte en `z-index` le temps du menu. Vérifié : trois
points du menu visibles, ses deux entrées cliquables.

### 3. Contenu manquant — état des lieux corrigé, un module livré

**Ma première mesure était fausse et je la corrige ici.** J'avais annoncé
« 21 coquilles » en extrayant mal une constante. La réalité :

- 25 modules déclarés
- **25** ont une liste de jalons (le design a sa propre constante
  `EXTRA_MILESTONES` qui en couvre 23, que mon extraction avait ratée)
- mais seuls **4** avaient des jalons *opérationnels* (vérification + solution
  + démo). Les 21 autres tombaient sur le repli honnête.

Donc votre observation était juste sur le fond : à partir d'Algorithmique, rien
ne fonctionne vraiment.

**Livré** : le module « Fonctions & flux », 4 jalons complets, traduits EN/ES.
Fil conducteur — une fonction n'est utile que si on l'APPELLE et qu'on fait
quelque chose de ce qu'elle REND. Cycle vérifié de bout en bout au navigateur :
« Appliquer » insère le code, Run affiche `avant l'appel` **puis** `ON Y VA`,
ce qui rend visible à l'écran le point enseigné.

**Non livré, et pourquoi** : `files-errors` demande de l'écriture de fichiers.
Je n'ai pas voulu livrer des exercices sans avoir vérifié que Pyodide les
exécute correctement dans ce contexte — c'est précisément le genre de contenu
qui « marche » à l'audit et échoue devant l'élève. À trancher avec vous.

### 4. Qualité pédagogique — corrigée et verrouillée

Trois défauts trouvés en **simulant ce que vit l'élève** (enchaîner les
solutions d'un module) :

- **`write-goodbye` définissait `dire_au_revoir` sans jamais l'appeler.**
  L'élève écrivait sa première fonction et ne voyait rien.
- **Dérive des numéros de ligne.** Le design insère à un index absolu calculé
  sur le fichier de départ, mais insère dans le code *courant*. Mesuré :
  `print("fini")`, censé s'exécuter APRÈS l'appel — ce que sa propre note
  affirme —, se retrouvait AVANT lui. Les solutions portent maintenant une
  ancre textuelle résolue dans le code réel.
- **Notes qui décrivaient le geste sans dire à quoi il sert.** Réécrites.

**Le verrouillage** est le vrai livrable ici. `audit:content` charge désormais
aussi les jalons du design (il ne voyait que nos ajouts, d'où des défauts
historiques passés sous le radar) et applique quatre règles : toute solution
qui définit une fonction doit l'appeler ; toute solution doit produire une
sortie atteignable ; toute note fait au moins 30 caractères ; toute ancre
existe et est unique. Plus une **simulation de cascade** sur les 25 modules.

Preuve que le verrou mord : correctif retiré → l'audit échoue en nommant les
deux problèmes ; correctif remis → il passe.

---

## Un bug que personne n'avait vu : du code mort

Le design fait `Object.assign(MILESTONES, EXTRA_MILESTONES)` **avant** le point
d'injection du script d'additions. Les consignes corrigées de la nuit
précédente n'atteignaient donc jamais l'app.

« Conditions & boucles » affichait *« désignez la branche qui s'exécutera »*
alors qu'aucun `if/elif/else` n'est encore dans le fichier — une consigne
impossible à suivre. La version corrigée, qui dit d'insérer d'abord le bloc
d'entraînement, existait mais ne s'affichait pas.

Corrigé, et l'audit refuse désormais une surcharge non republiée.

---

## Ce que les revues ont attrapé

Trois revues de diff. Les trouvailles retenues et traitées :

- **`produitUneSortie` cassait sur les fonctions imbriquées** — faux négatif qui
  aurait rejeté du contenu valide. Corrigé.
- **Un `print` dans un `if` de premier niveau n'était pas vu** — or c'est la
  forme *même* des exercices Conditions & boucles : ils passaient l'audit pour
  une mauvaise raison. Corrigé.
- **Exécutions Python concurrentes** : Pyodide est une instance unique et
  partagée ; un double-clic sur Run faisait que les sorties d'un run
  atterrissaient dans l'autre. Verrou posé.
- **Identifiants de sortie tirés de `Date.now()`** : deux runs dans la même
  milliseconde produisaient des clés en double. Compteur.

Deux risques signalés et **non traités**, car spéculatifs (ils dépendent de CSS
futur) — je les note pour mémoire plutôt que de complexifier maintenant :
le `z-index: 60` de la carte Objectif n'est pas garanti contre un futur
`z-index` supérieur, et l'`overflow: visible` du menu suppose que la carte
reste haut dans la colonne.

---

## Points où j'ai tranché à votre place

1. **Ordre des chantiers inversé.** J'ai fait la qualité pédagogique (4) avant
   le contenu neuf (3), pour que les règles d'audit contraignent les nouveaux
   jalons dès leur écriture plutôt que de repasser dessus après.

2. **Le moteur Python n'était pas au programme.** Vous demandiez que « chaque
   solution produise une sortie visible au terminal ». C'était impossible sans
   exécution réelle — j'ai considéré que c'était le cœur de la demande, pas une
   extension. C'est le changement le plus lourd du run.

3. **Pyodide se charge depuis un CDN** (~3 s au premier Run). Le self-hosting
   est impraticable (plusieurs Mo). En cas d'indisponibilité, message honnête,
   pas de repli silencieux.

4. **Le module `files-errors` n'est pas livré** — voir plus haut. Faire du
   volume aurait été contraire à votre consigne.

5. **La phase « contexte » de l'autopilot a été sautée.** Elle voulait vous
   poser une question sur vos fichiers Obsidian ; vous dormiez.

---

## Reste à faire

- **Trancher `files-errors`** : vérifier le support fichier de Pyodide, ou
  réorienter ces jalons vers du `try/except` pur (qui, lui, marche à coup sûr).
- **19 modules encore non opérationnels** (Aisance → Expertise, hors
  `functions`). Le patron est maintenant établi et verrouillé : chaque nouveau
  module suit la même forme et l'audit refuse ce qui n'affiche rien.
- **`algo-order` / `algo-write`** : leurs jalons renvoient à l'atelier Algo, qui
  a son propre système d'exercices. Ils ne relèvent pas du même mécanisme —
  à traiter séparément.
- **Notes des solutions non traduites.** Les `note:` sont affichées à l'élève et
  restent en français dans les trois langues. C'est un manque préexistant, pas
  une régression, mais il se verra en démo anglophone.
- **Toujours pas de fichier LICENSE**, requis par Devpost.
