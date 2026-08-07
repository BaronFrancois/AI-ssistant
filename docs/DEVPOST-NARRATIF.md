# Dossier Devpost — récit et pièces

> Squelette du narratif (500-1000 mots exigés) et inventaire des preuves.
> Les passages entre crochets sont à remplir par vous : ce sont ceux où seule
> votre expérience compte. Le reste est rédigé, vous pouvez le garder tel quel
> ou le retoucher.
>
> **Ce que le règlement demande explicitement du récit** : comment l'équipe
> utilise l'IA au quotidien · ce que font les humains contre ce que fait l'IA ·
> les emplois et opportunités économiques créés ou rendus possibles au-delà des
> fondateurs (réels et potentiels) · l'histoire de la construction.

---

## Le récit (à traduire en anglais avant dépôt)

### 1. Le problème, en une personne plutôt qu'en statistique

[Décrivez UNE personne réelle : qui, quel âge, pourquoi elle veut apprendre
Python, où elle a abandonné avant. Si c'est vous, dites-le — c'est plus fort.]

Les cours en ligne pour débutants supposent tous la même chose : qu'on sache
déjà lire une erreur, nommer ce qu'on ne comprend pas, et poser une question
formulée correctement. Le grand débutant, lui, ne sait pas *ce qu'il ne sait
pas*. Il tape « ça marche pas », ferme l'onglet, et n'y revient plus.

### 2. Ce qu'est AIssistant

Un atelier Python où un mentor IA regarde le même écran que l'élève. Il ne
répond pas dans un chat séparé : il lit le code réel, surligne la ligne dont il
parle, joue une démonstration guidée dans l'éditeur, et détecte quand la
question trahit une détresse plutôt qu'un manque d'information. Vingt-cinq
modules, du premier `print()` à l'architecture, en français, anglais et
espagnol. Le code s'exécute vraiment, dans le navigateur.

Le modèle économique tient en une phrase : **apprendre est gratuit, seules les
réponses du mentor sont comptées**, parce que ce sont les seules qui coûtent à
produire. Trente par mois offertes, 5,99 € par mois pour cinq cents, ou 5 € pour
un pack de trois cents sans engagement. Les crédits non consommés ne meurent
pas, et un mois sans usage met l'abonnement en pause tout seul — un débutant qui
décroche ne doit pas payer pour un service qu'il n'utilise pas.

### 3. Ce que fait l'IA en production, et ce que font les humains

[Cette section est celle que le jury lit le plus attentivement — critère
« AI-Native Operations ». Soyez concrète et vérifiable.]

L'IA n'est pas une fonctionnalité d'AIssistant : c'est l'opérateur du service.

- **Elle enseigne.** Chaque explication, analyse de code, démonstration guidée
  et lecture à voix haute est produite par Gemini en direct, en production. Rien
  n'est pré-écrit.
- **Elle décide de dépenses réelles.** Les retours des utilisateurs sont évalués
  par un second modèle, qui juge seul s'ils sont utiles, s'ils décrivent un bug
  reproductible ou s'ils relèvent de l'abus — et attribue les crédits en
  conséquence, jusqu'à trente par mois. Personne ne relit. C'est une décision
  économique prise par une IA, en continu.
- **Elle construit le produit.** [Décrivez votre semaine type : agents qui
  planifient, relisent le plan, appliquent, relisent le diff, mesurent dans le
  navigateur ; les commits, les audits de contenu automatisés.]

Ce que fait l'humaine : **elle décide et elle arbitre.** [Donnez deux ou trois
exemples réels — par exemple : refuser de charger la solution à l'ouverture d'un
jalon parce que cela aurait validé l'exercice sans que l'élève écrive une ligne ;
décider qu'ouvrir la solution compte comme une aide mais que demander une
explication n'en est pas une ; retirer une section trop confuse plutôt que de
l'améliorer.] Ce sont des jugements de valeur pédagogique. Aucun modèle ne les
prend à ma place.

### 4. Les emplois et opportunités que ça crée

[Exigé par le règlement, souvent bâclé par les candidats — c'est une occasion.]

- Au-delà de la fondatrice : [auteurs de contenu pédagogique rémunérés à la
  fiche ? traducteurs pour de nouvelles langues ? mentors humains pour les
  élèves bloqués ?]
- Pour les utilisateurs eux-mêmes : c'est l'objet du produit. Chaque personne
  qui passe de « je n'y arriverai jamais » à « j'ai écrit ma première fonction »
  gagne un accès concret au marché du travail le plus ouvert du monde.
  [Une phrase sur votre ambition chiffrée à un an.]

### 5. L'histoire de la construction

[Le récit le plus vendeur que vous ayez, et il est vrai : une personne seule,
en quelques semaines, avec des agents. Racontez un moment précis plutôt qu'un
résumé — par exemple la nuit où le contenu a été écrit et audité, ou le bug de
sauvegarde qui n'avait jamais fonctionné et qu'une mesure a révélé. Un fait
concret vaut dix adjectifs.]

---

## Les pièces à joindre

| Pièce | Où la prendre | État |
|---|---|---|
| Dépôt GitHub partagé avec `testing@devpost.com` et `judging@hacker.fund` | GitHub → Settings → Collaborators | à faire |
| Vidéo de 3 minutes | à tourner | à faire |
| Récit 500-1000 mots, en anglais | ce document, une fois rempli | à faire |
| Preuve de revenus : export Stripe | Dashboard → Paiements → Exporter (filtrer sur les produits AIssistant) | après le 1er paiement réel |
| Compte de résultat simplifié | `docs/DEVPOST-PL.csv` | pré-rempli, à confirmer |
| Dépenses marketing (même à zéro) | même fichier | 0 € — à déclarer explicitement |
| ID d'entreprise | SIREN / SIRET de l'entité qui encaisse | à ajouter |
| Preuves d'exécution IA | journaux Cloud Run, usage API AI Studio, en-tête `X-Mentor-Source: gemini`, route `/api/llm-log` | captures à prendre |
| Preuves clients : noms, e-mails, téléphones, témoignages | à collecter auprès des premiers utilisateurs | **le point bloquant** |

## Ce qui manque objectivement, à la date d'aujourd'hui

1. **Des utilisateurs réels.** C'est le critère numéro un et il est à zéro.
2. **Du chiffre d'affaires réel.** Stripe est en mode test ; aucun euro encaissé.
3. **Des témoignages** avec coordonnées, que seuls des utilisateurs peuvent donner.

Les trois se règlent avec la même action : mettre le site entre les mains de
trente débutants francophones et leur parler. Rien dans le code ne les remplace.
