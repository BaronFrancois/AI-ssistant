# Inventaire des compétences

> Généré par `node scripts/inventaire-competences.mjs` depuis les données
> réelles de l'app (export design + ajouts de contenu + traductions).
> Ne pas éditer à la main : relancer la commande.

**5 opérationnels · 0 à vérifier · 20 partiels · 0 à faire** sur 25 modules.

Jalons de l'éditeur : 77 — vérifiés 23, solution 23, EN 23, ES 23.
Fiches du bac d'essai : 32 — défis propres 31, EN 32, ES 32.

🟢 outillé et traduit · 🔵 outillé ailleurs, à tester à la main · 🟡 jalons écrits mais sans vérification · 🔴 aucun jalon propre

## Vue d'ensemble

| | Module | Branche | Niveau | Prio | Jalons | Vérifiés | Solutions | EN | ES |
|---|---|---|---|---|---|---|---|---|---|
| 🟢 | Syntaxe & lecture | Bases Python | Découverte | 1 | 5 | 5 | 5 | ✅ | ✅ |
| 🟢 | Variables & types simples | Bases Python | Découverte | 1 | 5 | 5 | 5 | ✅ | ✅ |
| 🟢 | Conditions & boucles | Bases Python | Découverte | 1 | 5 | 5 | 5 | ✅ | ✅ |
| 🟢 | Collections | Bases Python | Découverte | 1 | 4 | 4 | 4 | ✅ | ✅ |
| 🟡 | Ordonner un algorithme | Algorithmique | Découverte | 1 | 3 | atelier | atelier | ✅ | ✅ |
| 🟡 | Écrire son algorithme | Algorithmique | Découverte | 1 | 3 | atelier | atelier | ✅ | ✅ |
| 🟢 | Fonctions & flux | Projet structuré | Aisance | 2 | 4 | 4 | 4 | ✅ | ✅ |
| 🟡 | Fichiers & erreurs | Projet structuré | Aisance | 2 | 3 | 0 | 0 | ✅ | ✅ |
| 🟡 | Programmation objet | Projet structuré | Aisance | 2 | 3 | 0 | 0 | ✅ | ✅ |
| 🟡 | Modules & packaging | Projet structuré | Aisance | 2 | 3 | 0 | 0 | ✅ | ✅ |
| 🟡 | Typing & contrats | Fiabilité | Maîtrise | 3 | 3 | 0 | 0 | ✅ | ✅ |
| 🟡 | Tests & TDD | Fiabilité | Maîtrise | 3 | 3 | 0 | 0 | ✅ | ✅ |
| 🟡 | Debug & qualité | Fiabilité | Maîtrise | 3 | 3 | 0 | 0 | ✅ | ✅ |
| 🟡 | Data Python | Python appliqué | Maîtrise | 3 | 3 | 0 | 0 | ✅ | ✅ |
| 🟡 | Web & API | Python appliqué | Maîtrise | 3 | 3 | 0 | 0 | ✅ | ✅ |
| 🟡 | Async & concurrence | Python appliqué | Maîtrise | 3 | 3 | 0 | 0 | ✅ | ✅ |
| 🟡 | Bases de données | Production | Expertise | 4 | 3 | 0 | 0 | ✅ | ✅ |
| 🟡 | Frameworks & production | Production | Expertise | 4 | 3 | 0 | 0 | ✅ | ✅ |
| 🟡 | Performance & profilage | Performance | Expertise | 4 | 3 | 0 | 0 | ✅ | ✅ |
| 🟡 | Mémoire & structures | Performance | Expertise | 4 | 3 | 0 | 0 | ✅ | ✅ |
| 🟡 | Sécurité applicative | Performance | Expertise | 4 | 3 | 0 | 0 | ✅ | ✅ |
| 🟡 | Architecture & patterns | Architecture | Expertise | 4 | 3 | 0 | 0 | ✅ | ✅ |
| 🟡 | Cloud & CI/CD | Production | Expertise | 4 | 3 | 0 | 0 | ✅ | ✅ |
| 🟡 | Observabilité | Architecture | Expertise | 4 | 3 | 0 | 0 | ✅ | ✅ |
| 🟡 | Contribution open source | Architecture | Expertise | 4 | 3 | 0 | 0 | ✅ | ✅ |

## Ce que je ferais en premier

Par ordre de rencontre par un débutant — un module de niveau Expertise ne
sera pas atteint avant des mois, il peut rester au repli honnête sans mentir
à personne. Ce qui compte avant le concours, c'est le début du parcours.

1. **Ordonner un algorithme** (Découverte) — Tester à la main l'atelier Algo : les 3 jalons s'y valident-ils vraiment ? (hors OBJ_SPEC)
2. **Écrire son algorithme** (Découverte) — Tester à la main l'atelier Algo : les 3 jalons s'y valident-ils vraiment ? (hors OBJ_SPEC)
3. **Fichiers & erreurs** (Aisance) — Outiller la vérification (OBJ_SPEC) de 3 jalons : fe-read-open, fe-try, fe-log
4. **Programmation objet** (Aisance) — Outiller la vérification (OBJ_SPEC) de 3 jalons : oop-read, oop-instance, oop-model
5. **Modules & packaging** (Aisance) — Outiller la vérification (OBJ_SPEC) de 3 jalons : mp-import, mp-split, mp-structure
6. **Typing & contrats** (Maîtrise) — Outiller la vérification (OBJ_SPEC) de 3 jalons : ty-read, ty-annotate, ty-contract

Puis, sans urgence : 15 modules de niveau Maîtrise/Expertise, dans le même format.

## Module par module

### 🟢 Syntaxe & lecture

`syntax-basics` — branche Bases Python · niveau Découverte · progression affichée 66 %

*Lire un script Python et suivre son exécution ligne par ligne.*

| Jalon | Temps | Vérification | Démo | Solution | EN | ES |
|---|---|---|---|---|---|---|
| Lire le script de haut en bas | Compréhension | ✅ | ✅ | ✅ | ✅ | ✅ |
| Repérer l'ordre d'exécution | Compréhension | ✅ | ✅ | ✅ | ✅ | ✅ |
| Comprendre les espaces de bloc | Compréhension | ✅ | ✅ | ✅ | ✅ | ✅ |
| Ajouter une ligne dans le bloc | Accompagnée | ✅ | ✅ | ✅ | ✅ | ✅ |
| Écrire hors du bloc | Autonomie | ✅ | ✅ | ✅ | ✅ | ✅ |

**Rien à faire** — jalons vérifiés, trois temps couverts, traduit.

### 🟢 Variables & types simples

`variables` — branche Bases Python · niveau Découverte · progression affichée 25 %

*Stocker, nommer et convertir des données simples sans se tromper de type.*

| Jalon | Temps | Vérification | Démo | Solution | EN | ES |
|---|---|---|---|---|---|---|
| Comprendre la f-string | Compréhension | ✅ | — | ✅ | ✅ | ✅ |
| Réutiliser une variable | Compréhension | ✅ | ✅ | ✅ | ✅ | ✅ |
| Changer la valeur d'entrée | Accompagnée | ✅ | ✅ | ✅ | ✅ | ✅ |
| Glisser un nombre dans un texte | Accompagnée | ✅ | ✅ | ✅ | ✅ | ✅ |
| Écrire sa propre fonction | Autonomie | ✅ | ✅ | ✅ | ✅ | ✅ |

**Rien à faire** — jalons vérifiés, trois temps couverts, traduit.

### 🟢 Conditions & boucles

`control-flow` — branche Bases Python · niveau Découverte · progression affichée 0 %

*Faire prendre des décisions et répéter des actions au programme.*

| Jalon | Temps | Vérification | Démo | Solution | EN | ES |
|---|---|---|---|---|---|---|
| Lire un if/elif/else | Compréhension | ✅ | ✅ | ✅ | ✅ | ✅ |
| Dérouler une boucle à la main | Compréhension | ✅ | ✅ | ✅ | ✅ | ✅ |
| Écrire sa première condition | Accompagnée | ✅ | ✅ | ✅ | ✅ | ✅ |
| Répéter avec for et range | Accompagnée | ✅ | ✅ | ✅ | ✅ | ✅ |
| Le compteur malin | Autonomie | ✅ | — | ✅ | ✅ | ✅ |

**Rien à faire** — jalons vérifiés, trois temps couverts, traduit.

### 🟢 Collections

`collections` — branche Bases Python · niveau Découverte · progression affichée 0 %

*Organiser des groupes de données et les parcourir efficacement.*

| Jalon | Temps | Vérification | Démo | Solution | EN | ES |
|---|---|---|---|---|---|---|
| Lire une liste et ses index | Compréhension | ✅ | ✅ | ✅ | ✅ | ✅ |
| Construire une liste | Accompagnée | ✅ | ✅ | ✅ | ✅ | ✅ |
| Retrouver par clé | Accompagnée | ✅ | ✅ | ✅ | ✅ | ✅ |
| L'inventaire | Autonomie | ✅ | — | ✅ | ✅ | ✅ |

**Rien à faire** — jalons vérifiés, trois temps couverts, traduit.

### 🟢 Fonctions & flux

`functions` — branche Projet structuré · niveau Aisance · progression affichée 0 %

*Découper un programme en fonctions réutilisables et testables.*

| Jalon | Temps | Vérification | Démo | Solution | EN | ES |
|---|---|---|---|---|---|---|
| Suivre le flux d'un appel | Compréhension | ✅ | ✅ | ✅ | ✅ | ✅ |
| print ou return ? | Compréhension | ✅ | ✅ | ✅ | ✅ | ✅ |
| Écrire une fonction à paramètres | Accompagnée | ✅ | ✅ | ✅ | ✅ | ✅ |
| Composer deux fonctions | Autonomie | ✅ | ✅ | ✅ | ✅ | ✅ |

**Rien à faire** — jalons vérifiés, trois temps couverts, traduit.

### 🟡 Fichiers & erreurs

`files-errors` — branche Projet structuré · niveau Aisance · progression affichée 0 %

*Lire/écrire des fichiers et gérer les erreurs sans masquer les bugs.*

| Jalon | Temps | Vérification | Démo | Solution | EN | ES |
|---|---|---|---|---|---|---|
| Lire un with open() | Compréhension | — | — | — | — | — |
| Rattraper une saisie invalide | Accompagnée | — | — | — | — | — |
| Le journal | Autonomie | — | — | — | — | — |

**À faire :**

- Outiller la vérification (OBJ_SPEC) de 3 jalons : fe-read-open, fe-try, fe-log
- Écrire la solution (OBJ_SOL) de 3 jalons : fe-read-open, fe-try, fe-log
- Traduire 3 jalons (EN/ES) : fe-read-open, fe-try, fe-log

### 🟡 Programmation objet

`oop` — branche Projet structuré · niveau Aisance · progression affichée 0 %

*Modéliser des concepts du domaine avec des classes claires.*

| Jalon | Temps | Vérification | Démo | Solution | EN | ES |
|---|---|---|---|---|---|---|
| Lire une classe | Compréhension | — | — | — | — | — |
| Fabriquer des objets | Accompagnée | — | — | — | — | — |
| Modéliser un compte | Autonomie | — | — | — | — | — |

**À faire :**

- Outiller la vérification (OBJ_SPEC) de 3 jalons : oop-read, oop-instance, oop-model
- Écrire la solution (OBJ_SOL) de 3 jalons : oop-read, oop-instance, oop-model
- Traduire 3 jalons (EN/ES) : oop-read, oop-instance, oop-model

### 🟡 Modules & packaging

`modules-packaging` — branche Projet structuré · niveau Aisance · progression affichée 0 %

*Structurer un projet en modules avec des dépendances maîtrisées.*

| Jalon | Temps | Vérification | Démo | Solution | EN | ES |
|---|---|---|---|---|---|---|
| Lire un import | Compréhension | — | — | — | — | — |
| Découper en deux fichiers | Accompagnée | — | — | — | — | — |
| Structurer un mini-projet | Autonomie | — | — | — | — | — |

**À faire :**

- Outiller la vérification (OBJ_SPEC) de 3 jalons : mp-import, mp-split, mp-structure
- Écrire la solution (OBJ_SOL) de 3 jalons : mp-import, mp-split, mp-structure
- Traduire 3 jalons (EN/ES) : mp-import, mp-split, mp-structure

### 🟡 Typing & contrats

`typing-contracts` — branche Fiabilité · niveau Maîtrise · progression affichée 0 %

*Annoter le code pour le rendre sûr, lisible et auto-documenté.*

| Jalon | Temps | Vérification | Démo | Solution | EN | ES |
|---|---|---|---|---|---|---|
| Lire des annotations | Compréhension | — | — | — | — | — |
| Annoter ses fonctions | Accompagnée | — | — | — | — | — |
| Tenir un contrat | Autonomie | — | — | — | — | — |

**À faire :**

- Outiller la vérification (OBJ_SPEC) de 3 jalons : ty-read, ty-annotate, ty-contract
- Écrire la solution (OBJ_SOL) de 3 jalons : ty-read, ty-annotate, ty-contract
- Traduire 3 jalons (EN/ES) : ty-read, ty-annotate, ty-contract

### 🟡 Tests & TDD

`tests-tdd` — branche Fiabilité · niveau Maîtrise · progression affichée 0 %

*Prouver que le code marche et le faire évoluer sans peur.*

| Jalon | Temps | Vérification | Démo | Solution | EN | ES |
|---|---|---|---|---|---|---|
| Lire un test | Compréhension | — | — | — | — | — |
| Écrire son premier test | Accompagnée | — | — | — | — | — |
| Le test d’abord | Autonomie | — | — | — | — | — |

**À faire :**

- Outiller la vérification (OBJ_SPEC) de 3 jalons : td-read, td-write, td-first
- Écrire la solution (OBJ_SOL) de 3 jalons : td-read, td-write, td-first
- Traduire 3 jalons (EN/ES) : td-read, td-write, td-first

### 🟡 Debug & qualité

`debug-quality` — branche Fiabilité · niveau Maîtrise · progression affichée 0 %

*Diagnostiquer, nettoyer et garder un code lisible dans le temps.*

| Jalon | Temps | Vérification | Démo | Solution | EN | ES |
|---|---|---|---|---|---|---|
| Lire un message d'erreur | Compréhension | — | — | — | — | — |
| Chasser un bug au print() | Accompagnée | — | — | — | — | — |
| Nettoyer sans casser | Autonomie | — | — | — | — | — |

**À faire :**

- Outiller la vérification (OBJ_SPEC) de 3 jalons : dq-read, dq-print, dq-refactor
- Écrire la solution (OBJ_SOL) de 3 jalons : dq-read, dq-print, dq-refactor
- Traduire 3 jalons (EN/ES) : dq-read, dq-print, dq-refactor

### 🟡 Data Python

`data-python` — branche Python appliqué · niveau Maîtrise · progression affichée 0 %

*Charger, nettoyer et analyser des données réelles.*

| Jalon | Temps | Vérification | Démo | Solution | EN | ES |
|---|---|---|---|---|---|---|
| Lire un CSV à la main | Compréhension | — | — | — | — | — |
| Nettoyer des données | Accompagnée | — | — | — | — | — |
| Premières statistiques | Autonomie | — | — | — | — | — |

**À faire :**

- Outiller la vérification (OBJ_SPEC) de 3 jalons : dp-read, dp-clean, dp-stats
- Écrire la solution (OBJ_SOL) de 3 jalons : dp-read, dp-clean, dp-stats
- Traduire 3 jalons (EN/ES) : dp-read, dp-clean, dp-stats

### 🟡 Web & API

`web-api` — branche Python appliqué · niveau Maîtrise · progression affichée 0 %

*Consommer et exposer des services web fiables.*

| Jalon | Temps | Vérification | Démo | Solution | EN | ES |
|---|---|---|---|---|---|---|
| Lire une réponse JSON | Compréhension | — | — | — | — | — |
| Appeler une API | Accompagnée | — | — | — | — | — |
| Exposer un endpoint | Autonomie | — | — | — | — | — |

**À faire :**

- Outiller la vérification (OBJ_SPEC) de 3 jalons : wa-read, wa-call, wa-endpoint
- Écrire la solution (OBJ_SOL) de 3 jalons : wa-read, wa-call, wa-endpoint
- Traduire 3 jalons (EN/ES) : wa-read, wa-call, wa-endpoint

### 🟡 Async & concurrence

`async-python` — branche Python appliqué · niveau Maîtrise · progression affichée 0 %

*Gérer des tâches simultanées sans bloquer le programme.*

| Jalon | Temps | Vérification | Démo | Solution | EN | ES |
|---|---|---|---|---|---|---|
| Repérer les await | Compréhension | — | — | — | — | — |
| Lancer deux tâches de front | Accompagnée | — | — | — | — | — |
| Paralléliser un vrai cas | Autonomie | — | — | — | — | — |

**À faire :**

- Outiller la vérification (OBJ_SPEC) de 3 jalons : as-read, as-gather, as-real
- Écrire la solution (OBJ_SOL) de 3 jalons : as-read, as-gather, as-real
- Traduire 3 jalons (EN/ES) : as-read, as-gather, as-real

### 🟡 Bases de données

`databases` — branche Production · niveau Expertise · progression affichée 0 %

*Persister et interroger des données de façon fiable.*

| Jalon | Temps | Vérification | Démo | Solution | EN | ES |
|---|---|---|---|---|---|---|
| Lire un SELECT | Compréhension | — | — | — | — | — |
| Créer, lire, modifier | Accompagnée | — | — | — | — | — |
| Modéliser un petit schéma | Autonomie | — | — | — | — | — |

**À faire :**

- Outiller la vérification (OBJ_SPEC) de 3 jalons : db-read, db-crud, db-model
- Écrire la solution (OBJ_SOL) de 3 jalons : db-read, db-crud, db-model
- Traduire 3 jalons (EN/ES) : db-read, db-crud, db-model

### 🟡 Frameworks & production

`frameworks-deploy` — branche Production · niveau Expertise · progression affichée 0 %

*Livrer un service maintenable et observable en production.*

| Jalon | Temps | Vérification | Démo | Solution | EN | ES |
|---|---|---|---|---|---|---|
| Lire l'arborescence d'un projet | Compréhension | — | — | — | — | — |
| Ajouter une route | Accompagnée | — | — | — | — | — |
| Préparer la mise en ligne | Autonomie | — | — | — | — | — |

**À faire :**

- Outiller la vérification (OBJ_SPEC) de 3 jalons : fd-read, fd-route, fd-ship
- Écrire la solution (OBJ_SOL) de 3 jalons : fd-read, fd-route, fd-ship
- Traduire 3 jalons (EN/ES) : fd-read, fd-route, fd-ship

### 🟡 Performance & profilage

`perf-profiling` — branche Performance · niveau Expertise · progression affichée 0 %

*Mesurer avant d'optimiser : trouver le vrai goulot d'étranglement.*

| Jalon | Temps | Vérification | Démo | Solution | EN | ES |
|---|---|---|---|---|---|---|
| Lire un profil | Compréhension | — | — | — | — | — |
| Mesurer avant de toucher | Accompagnée | — | — | — | — | — |
| Optimiser le vrai goulot | Autonomie | — | — | — | — | — |

**À faire :**

- Outiller la vérification (OBJ_SPEC) de 3 jalons : pp-read, pp-measure, pp-fix
- Écrire la solution (OBJ_SOL) de 3 jalons : pp-read, pp-measure, pp-fix
- Traduire 3 jalons (EN/ES) : pp-read, pp-measure, pp-fix

### 🟡 Mémoire & structures

`memory-data` — branche Performance · niveau Expertise · progression affichée 0 %

*Choisir la structure de données qui tient la charge et la mémoire.*

| Jalon | Temps | Vérification | Démo | Solution | EN | ES |
|---|---|---|---|---|---|---|
| Choisir sa structure | Compréhension | — | — | — | — | — |
| Dédoublonner avec un set | Accompagnée | — | — | — | — | — |
| Tenir la charge | Autonomie | — | — | — | — | — |

**À faire :**

- Outiller la vérification (OBJ_SPEC) de 3 jalons : md-read, md-set, md-scale
- Écrire la solution (OBJ_SOL) de 3 jalons : md-read, md-set, md-scale
- Traduire 3 jalons (EN/ES) : md-read, md-set, md-scale

### 🟡 Sécurité applicative

`security` — branche Performance · niveau Expertise · progression affichée 0 %

*Écrire du code qui résiste aux entrées hostiles et protège les secrets.*

| Jalon | Temps | Vérification | Démo | Solution | EN | ES |
|---|---|---|---|---|---|---|
| Repérer la faille | Compréhension | — | — | — | — | — |
| Assainir les entrées | Accompagnée | — | — | — | — | — |
| Protéger les secrets | Autonomie | — | — | — | — | — |

**À faire :**

- Outiller la vérification (OBJ_SPEC) de 3 jalons : se-read, se-sanitize, se-secrets
- Écrire la solution (OBJ_SOL) de 3 jalons : se-read, se-sanitize, se-secrets
- Traduire 3 jalons (EN/ES) : se-read, se-sanitize, se-secrets

### 🟡 Architecture & patterns

`architecture` — branche Architecture · niveau Expertise · progression affichée 0 %

*Découpler un système pour qu'il reste modifiable à plusieurs.*

| Jalon | Temps | Vérification | Démo | Solution | EN | ES |
|---|---|---|---|---|---|---|
| Lire un découpage | Compréhension | — | — | — | — | — |
| Appliquer un pattern | Accompagnée | — | — | — | — | — |
| Découpler un module | Autonomie | — | — | — | — | — |

**À faire :**

- Outiller la vérification (OBJ_SPEC) de 3 jalons : ar-read, ar-pattern, ar-decouple
- Écrire la solution (OBJ_SOL) de 3 jalons : ar-read, ar-pattern, ar-decouple
- Traduire 3 jalons (EN/ES) : ar-read, ar-pattern, ar-decouple

### 🟡 Cloud & CI/CD

`devops-cloud` — branche Production · niveau Expertise · progression affichée 0 %

*Automatiser build, tests et déploiement d'un service réel.*

| Jalon | Temps | Vérification | Démo | Solution | EN | ES |
|---|---|---|---|---|---|---|
| Lire un pipeline | Compréhension | — | — | — | — | — |
| Automatiser les tests | Accompagnée | — | — | — | — | — |
| Déployer sans les mains | Autonomie | — | — | — | — | — |

**À faire :**

- Outiller la vérification (OBJ_SPEC) de 3 jalons : dc-read, dc-ci, dc-deploy
- Écrire la solution (OBJ_SOL) de 3 jalons : dc-read, dc-ci, dc-deploy
- Traduire 3 jalons (EN/ES) : dc-read, dc-ci, dc-deploy

### 🟡 Observabilité

`observability` — branche Architecture · niveau Expertise · progression affichée 0 %

*Voir ce que fait le système en production : logs, métriques, traces.*

| Jalon | Temps | Vérification | Démo | Solution | EN | ES |
|---|---|---|---|---|---|---|
| Lire des logs | Compréhension | — | — | — | — | — |
| Logger utile | Accompagnée | — | — | — | — | — |
| Poser une métrique | Autonomie | — | — | — | — | — |

**À faire :**

- Outiller la vérification (OBJ_SPEC) de 3 jalons : ob-read, ob-log, ob-metric
- Écrire la solution (OBJ_SOL) de 3 jalons : ob-read, ob-log, ob-metric
- Traduire 3 jalons (EN/ES) : ob-read, ob-log, ob-metric

### 🟡 Contribution open source

`open-source` — branche Architecture · niveau Expertise · progression affichée 0 %

*Lire un code inconnu, proposer un patch, tenir une revue.*

| Jalon | Temps | Vérification | Démo | Solution | EN | ES |
|---|---|---|---|---|---|---|
| Lire un code inconnu | Compréhension | — | — | — | — | — |
| Reproduire une issue | Accompagnée | — | — | — | — | — |
| Proposer un patch | Autonomie | — | — | — | — | — |

**À faire :**

- Outiller la vérification (OBJ_SPEC) de 3 jalons : os-read, os-issue, os-pr
- Écrire la solution (OBJ_SOL) de 3 jalons : os-read, os-issue, os-pr
- Traduire 3 jalons (EN/ES) : os-read, os-issue, os-pr

### 🟡 Ordonner un algorithme

`algo-order` — branche Algorithmique · niveau Découverte · progression affichée 40 %

*Remettre les étapes d'un plan dans le bon ordre avant d'écrire une seule ligne.*

| Jalon | Temps | Vérification | Démo | Solution | EN | ES |
|---|---|---|---|---|---|---|
| Ranger un plan simple | Compréhension | — | — | — | — | — |
| Ranger avec conditions | Accompagnée | — | — | — | — | — |
| Ranger un plan expert | Autonomie | — | — | — | — | — |

**À faire :**

- Tester à la main l'atelier Algo : les 3 jalons s'y valident-ils vraiment ? (hors OBJ_SPEC)
- Traduire 3 jalons (EN/ES) : ao-do, ao-hard, ao-expert

### 🟡 Écrire son algorithme

`algo-write` — branche Algorithmique · niveau Découverte · progression affichée 0 %

*Décrire son plan en langage d'algo, puis le traduire en Python.*

| Jalon | Temps | Vérification | Démo | Solution | EN | ES |
|---|---|---|---|---|---|---|
| Poser objectif, entrées, sorties | Compréhension | — | — | — | — | — |
| Poser les blocs | Accompagnée | — | — | — | — | — |
| Traduire en Python | Autonomie | — | — | — | — | — |

**À faire :**

- Tester à la main l'atelier Algo : les 3 jalons s'y valident-ils vraiment ? (hors OBJ_SPEC)
- Traduire 3 jalons (EN/ES) : aw-goal, aw-blocks, aw-code

## Bac d'essai — fiches et défis

| Fiche | Catégorie | Défis | Quiz | Exemple | EN | ES |
|---|---|---|---|---|---|---|
| Fonction | Jargon | 2 | ✅ | — | ✅ | ✅ |
| Méthode | Jargon | 2 | ✅ | — | ✅ | ✅ |
| Classe | Jargon | 2 | ✅ | — | ✅ | ✅ |
| Objet | Jargon | 2 | ✅ | — | ✅ | ✅ |
| Paramètre & argument | Jargon | 2 | ✅ | — | ✅ | ✅ |
| Module & bibliothèque | Jargon | 2 | ✅ | — | ✅ | ✅ |
| Syntaxe | Jargon | 2 | ✅ | — | ✅ | ✅ |
| Indentation | Jargon | 2 | ✅ | — | ✅ | ✅ |
| Booléen | Jargon | 2 | ✅ | — | ✅ | ✅ |
| Chaîne (string) | Jargon | 2 | ✅ | — | ✅ | ✅ |
| Bug & exception | Jargon | 2 | ✅ | — | ✅ | ✅ |
| Algorithme | Jargon | 2 | ✅ | — | ✅ | ✅ |
| Commentaire | Jargon | 2 | ✅ | — | ✅ | ✅ |
| print() | Bases | 2 | ✅ | ✅ | ✅ | ✅ |
| input() | Bases | 2 | ✅ | ✅ | ✅ | ✅ |
| Variables | Bases | 2 | ✅ | ✅ | ✅ | ✅ |
| len() | Bases | 2 | ✅ | ✅ | ✅ | ✅ |
| f-string | Texte | 2 | ✅ | ✅ | ✅ | ✅ |
| .upper() / .lower() | Texte | 2 | ✅ | ✅ | ✅ | ✅ |
| .strip() | Texte | 2 | ✅ | ✅ | ✅ | ✅ |
| .split() | Texte | 2 | ✅ | ✅ | ✅ | ✅ |
| .replace() | Texte | 2 | ✅ | ✅ | ✅ | ✅ |
| Listes | Listes | 2 | ✅ | ✅ | ✅ | ✅ |
| .append() | Listes | 2 | ✅ | ✅ | ✅ | ✅ |
| Dictionnaires | Listes | 2 | ✅ | ✅ | ✅ | ✅ |
| if / elif / else | Décisions | 2 | ✅ | ✅ | ✅ | ✅ |
| for … in | Boucles | 2 | ✅ | ✅ | ✅ | ✅ |
| while | Boucles | 2 | ✅ | ✅ | ✅ | ✅ |
| range() | Boucles | 2 | ✅ | ✅ | ✅ | ✅ |
| def / return | Fonctions | 2 | ✅ | ✅ | ✅ | ✅ |
| try / except | Erreurs | 2 | ✅ | ✅ | ✅ | ✅ |
| sorted() | Listes | ⚠️ générique | — | — | ✅ | ✅ |

## Le reste de la carte (traductions)

| Table | Entrées | EN | ES | Manquants |
|---|---|---|---|---|
| Branches de la carte | 8 | 7 | 7 | `architecture` |
| Paliers | 4 | 4 | 4 | — |
| Temps (phases) | 3 | 3 | 3 | — |
| Thèmes des fiches | 6 | 6 | 6 | — |
| Catégories des fiches | 8 | 8 | 8 | — |
