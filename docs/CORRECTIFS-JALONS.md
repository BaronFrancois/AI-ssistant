# Trois défauts de jalons — diagnostic et correctifs

> Constatés par Jess en test réel le 7 août, mesurés dans les données (pas
> supposés). Ordre d'exécution conseillé : B (le plus visible), A, C.

## A · Les modules d'algorithmique n'ouvrent pas l'atelier Algo

**Symptôme.** « Ordonner un algorithme » et « Écrire son algorithme » se
sélectionnent dans Compétences, mais l'écran reste sur l'éditeur. Leurs trois
jalons parlent pourtant de l'atelier (« Dans l'atelier Algo, remettez les
étapes… »).

**Cause, vérifiée dans l'export.** Choisir un module ne fait que changer
`state.module` — jamais `state.view`. Trois handlers concernés :

```
design/v3/AIssistant.dc.html:3864   onSelect: () => this.setState({ branch: b.id, module: b.modules[0], … })
design/v3/AIssistant.dc.html:3897   onSelect: () => this.setState({ branch: b.id, module: id, … })
design/v3/AIssistant.dc.html:4001   onSelect: () => this.setState({ module: id, objIndex: 0, … })
```

C'est cohérent pour 23 modules sur 25 : ils vivent tous dans l'éditeur. Les deux
modules d'algo sont les seuls dont la pratique est ailleurs.

**Correctif.** Une table `VUE_MODULE = { 'algo-order': 'algo', 'algo-write': 'algo' }`
(greffée par `build-v3.mjs`, l'export reste intouché), consommée par les trois
handlers : `view: VUE_MODULE[id] || 'ide'`. Penser au retour : depuis l'atelier,
l'onglet Éditeur doit rester accessible — on force la vue à la sélection, pas en
permanence.

**Vérification.** Compétences → Algorithmique → chacun des deux modules ouvre
l'atelier Algo ; les 23 autres continuent d'ouvrir l'éditeur.

## B · La démo guidée joue sur le mauvais code — 11 jalons

**Symptôme** (capture de Jess). Jalon « Suivre le flux d'un appel » : la bulle
dit « Cette ligne DÉFINIT crier », mais l'éditeur affiche le fichier de départ,
où `crier` n'existe pas. La bulle pointe la ligne 9, qui est vide.

**Cause.** Ces démos sont écrites pour le code **après** insertion du script
d'entraînement (« Montre-moi la solution »), mais elles se jouent sur le code
courant, quel qu'il soit. Le fichier de départ fait 9 lignes ; ces démos
ancrent au-delà :

| Module | Jalons touchés | Ancre la plus haute |
|---|---|---|
| Conditions & boucles | cf-read-if, cf-trace-loop, cf-write-if, cf-write-loop | ligne 14 |
| Collections | col-read-list, col-append, col-dict | ligne 11 |
| Fonctions & flux | fn-read-flow, fn-return, fn-write, fn-compose | ligne 13 |

**11 jalons sur 23.** Les 10 jalons d'origine du design ne sont pas touchés :
leurs démos tiennent dans les 9 lignes du fichier de départ.

**Pourquoi l'audit ne l'a pas vu.** `scripts/audit-content.mjs` vérifie les
bornes des démos **sur le fichier résultant**, c'est-à-dire après application de
la solution. L'hypothèse « la solution a été appliquée » est exactement ce qui
est faux à l'ouverture du jalon. Le correctif doit donc inclure une règle
d'audit supplémentaire, sinon le défaut reviendra :

> une démo dont une ancre dépasse le fichier **de départ** du jalon est un
> échec, sauf si le jalon prépare son code à l'ouverture.

**Correctif — proposition de Jess, retenue.** Préparer le code à l'ouverture
d'un jalon, avec une garde anti-perte :

1. À l'ouverture d'un jalon dont `spec.test(code)` est faux :
   - si le code courant est « propre » (identique au fichier de départ ou au
     scaffold du jalon précédent) → insérer le script d'entraînement
     automatiquement, et le signaler d'une ligne discrète (« script
     d'entraînement chargé »);
   - si l'élève a écrit du sien → **ne rien écraser**. Afficher un bouton
     « Préparer l'exercice » et garder la démo en attente.
2. Filet de sécurité, indépendant du point 1 : ne jamais jouer une bulle dont
   l'ancre dépasse le fichier courant. Afficher à la place l'invitation à
   préparer l'exercice.

Le point 2 seul suffirait à supprimer le bug visuel ; c'est le point 1 qui rend
le jalon réellement jouable. Faire les deux.

**Vérification.** Pour chacun des 11 jalons : ouvrir le jalon sur un fichier
neuf → le code d'entraînement est là, la démo pointe les bonnes lignes ;
réouvrir après avoir tapé du code perso → rien n'est écrasé.

## C · Des énoncés qui décrivent la manœuvre au lieu de l'objectif

**Exemple signalé.** « Insérez le script d'entraînement (« Montre-moi la
solution »), lancez Run, et observez : l'affichage ne suit PAS l'ordre des
lignes. Pourquoi ? »

L'énoncé parle d'abord de boutons, ensuite seulement de Python. Il porte aussi
la trace du défaut B : si le code se prépare tout seul, la première moitié de la
phrase n'a plus lieu d'être.

**Principe de réécriture** (débutant d'abord) : **ce qu'on va comprendre**, puis
**le geste**, jamais l'inverse. Pas de nom de bouton dans l'énoncé quand
l'action est automatique.

Proposition pour le même jalon :

> « Ce script affiche ses messages dans un ordre inattendu. Lancez-le, puis
> trouvez pourquoi la ligne du bas s'exécute avant celles du milieu. »

À reprendre sur les 11 jalons de B, dans les trois langues (`OBJ_I18N.en` /
`OBJ_I18N.es` — les entrées existent déjà, elles suivent la même réécriture).

## Contraintes du dépôt (rappel)

- `design/v3/` est **pristine** : aucune modification directe. Tout passe par
  `scripts/build-v3.mjs`, avec `replaceOnce` et son assertion (échec bruyant si
  l'ancre bouge).
- Contenu pédagogique : `scripts/v3-content-additions.js`.
- Trilingue systématique : une chaîne ajoutée en français est ajoutée en EN/ES
  dans le même lot.
- `npm run audit:content` et les tests doivent passer avant commit.
