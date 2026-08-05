# AIssistant — Documentation de la maquette

Maquette haute-fidélité d'une application d'apprentissage de Python pour grands débutants, construite et itérée en design-first. Ce document récapitule ce qui a été fait, **pourquoi**, et ce qui est simulé en attendant la phase de développement.

Fichier principal : `AIssistant v3.dc.html` (les v1/v2 antérieures sont conservées dans `uploads/`).

---

## 1. Vision produit

Un IDE pédagogique où un **mentor IA** accompagne un débutant complet, de la lecture de son premier script jusqu'à l'autonomie. Trois principes directeurs, issus des tests utilisateurs :

1. **Le premier réflexe d'un débutant est de parler au LLM.** Le mentor doit donc détecter la confusion (pas seulement répondre), et proposer de *montrer* plutôt que d'expliquer en texte.
2. **On apprend en faisant, jamais en subissant.** Toute aide donnée par l'IA est tracée : un jalon validé « avec l'IA » ne compte qu'à moitié et doit être refait seul.
3. **On apprend mieux sur SON code.** L'import de projet personnel génère questions et exercices taillés sur le code réel de l'utilisateur.

## 2. Les quatre onglets

### Éditeur (l'écran principal)
- IDE simplifié : arborescence de fichiers, onglets, éditeur avec coloration syntaxique, terminal simulé (bouton Run).
- **Carte Objectif** : l'étape en cours du module (titre, consigne, points de progression), avec « Montre-moi » et « Vérifier ».
- **Menu « Montre-moi »** (2 niveaux, décision utilisateur) :
  - *Explique-moi* — démo guidée : le curseur du mentor désigne les lignes une à une avec des bulles explicatives, **sans donner la réponse**. Barre de contrôle (précédent / lecture / suivant) placée sous la bulle, **démarrage en pause** — un débutant avance à son rythme.
  - *Montre-moi la solution* — pop-up façon « diff VS Code » ancrée sur les lignes concernées : lignes −/+ colorées, puis **Appliquer** (l'IA modifie le code → validation « assistée ») ou **Je le tape moi-même** (validation en direct à la frappe/au clic → validation pleine).
- **Détection d'utilisateur perdu** (double déclencheur, décision utilisateur) : mots-clés de détresse (« je comprends rien », « perdu », messages très courts…) OU 2 échecs de vérification consécutifs → le mentor propose spontanément Explique-moi / Montre-moi la solution en boutons dans le chat.
- **Bulles de survol façon VS Code** : survoler `print`, `len`, `range`, `def`, `.upper()`… ouvre signature + explication + champ « **Je teste et je vois** » : on change les paramètres, le résultat (ou l'erreur) s'affiche en direct. Intention : essayer sans risque, sans quitter le code.
- **Mentor conscient du contexte** : ligne « Je vois : … » (fichier, étape, état) + bouton d'analyse d'écran (simulé) qui résume l'état réel et conseille la prochaine action. Ses réponses déclenchées par un clic portent un badge « Réponse à votre clic … » pour que l'utilisateur relie cause et effet.
- **Visite guidée de l'UI** : une question sur l'interface (« comment j'ajoute un bloc ? ») déclenche un tour de l'écran courant, zone par zone.

### Algo
- **Exercices d'ordonnancement** : remettre les étapes d'un plan dans l'ordre (glisser-déposer), parcours progressif Découverte → Expertise, liste « Parcours » à gauche.
- **Mes propres algos (bac à sable)** : objectif / entrées / sorties + blocs (Action, Si, Boucle…) → pseudo-code généré en direct, bouton « Vérifier avec l'IA ». Intention : penser le plan avant le code.

### Compétences
- Carte complète : 4 paliers × axes × modules, **tous les modules ont des jalons réels** en 3 temps : *comprendre* (lire/désigner) → *accompagné* (faire avec la démo) → *autonome* (faire seul).
- **Progression honnête** : jalon validé avec l'IA = violet, badge « Fait avec l'IA — à refaire seul », compte 0,5 dans les pourcentages. Refait seul → 100 %.
- En workflow **Perso**, cet onglet affiche les questions/exercices du projet importé à la place du parcours.

### Connaissances
- Fiches Python (méthodes, jargon : fonction, méthode, classe, objet, paramètre/argument, indentation…) organisées en **thèmes repliables** (chevron + compteur ; Jargon ouvert par défaut).
- Chaque fiche : description, exemple, **Test rapide** (quiz 3 choix, feedback expliqué) et **Essayer ici** → **Bac d'essai** : grande modale reprenant le vrai éditeur (gutter, coloration, terminal simulé) + 2 défis cochables par fiche. Rien n'en sort ; « Ouvrir dans l'Éditeur » crée un fichier Perso.
- **Recherche intelligente** : mots-clés + intentions en langage courant (« je voudrais faire un tri » → réponse du mentor + fiche `sorted()`).
- Bannière projet (mode Perso) : les notions du code importé, avec CTA « Garder dans Perso » qui crée un onglet Perso persistant.

## 3. Workflows Cours / Perso

- Volet gauche : deux encarts empilés, **Lessons** (fichiers de leçon) et **My work** (n'apparaît qu'après un import). L'actif est enfoncé et lisible, l'autre atténué. Le workflow actif filtre Compétences, Algo et Connaissances.
- **Importer son projet** (bouton en haut du volet) : modale avec deux voies — importer des fichiers, ou **proposer une idée** (le mentor la découpe en 4 étapes et crée `projet.py`).
- **Contrôle du langage** à l'import : non-Python → « Pour le moment, AIssistant ne gère que Python et ses frameworks ». Un bouton de démonstration simule l'import d'un projet JS.
- Projet d'exemple « Jeu du nombre mystère » (2 fichiers) : le mentor pose 3 questions de compréhension + 3 exercices personnalisés, chacun ciblant les **vraies lignes** du code (audités). Les exercices à modification de code ont de vraies solutions en diff, et « Vérifier » contrôle le code réel.

## 4. Monétisation & compte
- Boutons **Connexion** et **Crédits** empilés (icône + valeur + sous-texte). Chacun ouvre une **modale** : blur d'arrière-plan, bouton close **rouge** (convention appliquée partout), fermeture au clic sur l'arrière-plan.
- Modèle « coups de main » : crédits consommés par l'aide IA (les formules sont une coquille visuelle).

## 5. Internationalisation
- Sélecteur de langue (drapeau CSS + code FR/EN/ES + recherche) à côté du thème. Périmètre maquette : **FR, EN, ES** (décision : les 10 langues attendront la prod).
- Se traduisent : nav, chrome (Fichier/Dossier/Importer, Cours/Perso, Feedback, formules), carte Objectif (10 jalons détaillés), Connaissances (titres, recherche, boutons de fiche), boutons du mentor, Vérifier.
- **Code : identifiants toujours en anglais** (`say_hello`, `name`) — bonne pratique industrie ; commentaires et messages traduits. `main.py` est regénéré au changement de langue.
- En prod : traduction du contenu pédagogique par le LLM.

## 6. Système UI
- Thème sombre (défaut) et **thème clair gris chaud unifié** (décision : plus de beige, boutons blancs, pas d'ombre sous l'éditeur).
- Langage visuel : pilules en relief (`--glass-raise`) ; **l'état actif est enfoncé** (`--glass-press`) — appliqué partout (nav, Cours/Perso, chips de thèmes). Les corbeilles ont un relief et passent au rouge au survol. Close de modale toujours rouge.
- Volets gauche et droit **réductibles** (chevrons) et **redimensionnables** (poignée à glisser).

## 7. Simulé vs réel (pour la phase de dev)
| Simulé dans la maquette | En production |
|---|---|
| Réponses du mentor scriptées, détection par regex | Vrais appels LLM (+ capture d'écran pour l'analyse) |
| Exécution Python : mini-transpileur JS (sous-ensemble pédagogique, garde anti-boucle infinie) | Pyodide ou sandbox serveur |
| Import de projet : projet d'exemple embarqué | Upload réel + analyse LLM du code |
| Exercices perso codés en dur pour l'exemple | Générés par le LLM depuis le code importé |
| Progression en mémoire (perdue au rechargement) | Persistance compte utilisateur |
| Auth / formules : coquilles visuelles | Vrai auth + paiement |
| Traduction : FR/EN/ES du chrome + 10 jalons | Tout le contenu, toutes langues, via LLM |

## 8. Qualité
- **Boucle d'audit automatisée** (rejouable) : extraction du code réel du fichier, puis vérification que chaque « Appliquer » produit un code qui passe son test de validation (10 jalons cours + 3 perso), que les 28 exemples de fiches s'exécutent sans erreur, et que le projet d'exemple tourne. Derniers bugs corrigés par cette boucle : `is None` non traduit, variables globales masquées dans les fonctions.

## 9. Reste à faire / pistes
- **Objectif en mini-tuto visuel par étapes** (idée validée, non implémentée) : remplacer la consigne texte par un petit carrousel illustré étape par étape, pour expliquer sans surcharger.
- Test de synthèse d'un module (pour consolider les jalons « faits avec l'IA »).
- Vrais dossiers imbriqués dans le workspace ; drag & drop de fichiers à l'import.
