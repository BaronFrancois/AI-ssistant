---
name: retours
description: Traite les retours déposés dans .retours/ (captures d'écran + notes). Reproduit chaque problème dans l'app live, mesure la cause, corrige, vérifie, commite, puis archive le retour dans .retours/traites/ avec une réponse écrite. À lancer quand François dit « j'ai déposé des retours », « /retours », ou signale des soucis avec des captures.
---

# Traiter les retours

François dépose des captures et des notes dans `.retours/`. Cette skill les
transforme en corrections vérifiées.

**Principe non négociable : on mesure, on ne suppose pas.** Un correctif posé
sur une hypothèse non vérifiée est un bug déplacé, pas un bug résolu.

## 1. Relever la boîte

```bash
ls -la .retours/ .retours/traites/
```

Deux origines possibles :

**Déposé par la surcouche d'annotation** (le cas normal) — un dossier
horodaté contenant `retour.md`, `contexte.json` et `capture.jpg`. Le
`retour.md` porte déjà tout : les commentaires épinglés avec le chemin DOM de
chaque élément visé, l'état de l'app au moment du signalement (vue, langue,
fenêtre, zoom, fichier, étape), les erreurs console et le journal des
dernières actions.

Ce journal est souvent la clé : il dit ce qui s'est passé **juste avant**. Un
bug qui suit un changement de langue ou de thème s'y lit directement.

**Déposé à la main** — un sous-dossier, ou un `.md`/`.txt` avec les images qui
partagent son préfixe, ou une image seule dont le nom sert de description.

Dans les deux cas : lire la note **et regarder la capture avec l'outil Read**.
L'image montre presque toujours ce que les mots ne disent pas.

Ignorer `LISEZ-MOI.md` et tout ce qui est déjà dans `traites/`.

Si la boîte est vide : le dire et s'arrêter là. Ne pas inventer de travail.

## 2. Annoncer le plan

Lister les retours trouvés en une ligne chacun, dans l'ordre où ils seront
traités : les régressions visibles d'abord, le cosmétique ensuite. Pas de
préambule.

## 3. Pour chaque retour

### Reproduire

Serveur de dev lancé (`npm run dev`, http://localhost:3000/v3/), puis
chrome-devtools MCP. Reproduire dans **les mêmes conditions** que la capture :
même vue, même langue, même thème, et si possible même taille de fenêtre —
`contexte.json` les donne toutes. Les bugs d'i18n et de mise en page ne se
voient que dans le bon état.

Quand le retour vient de la surcouche, le champ `chemin` de chaque épingle est
un sélecteur CSS : `document.querySelector(chemin)` mène droit à l'élément
visé, sans chercher.

### Mesurer la cause

Interroger le DOM — `evaluate_script` : styles calculés, rectangles,
`elementFromPoint` pour savoir ce qui est réellement peint, chaîne des
ancêtres pour les problèmes d'empilement ou de découpage.

Chiffrer avant de corriger. « Le bouton déborde » ne suffit pas ; « le bouton
finit à x=255 pour un volet qui s'arrête à x=224 » désigne la cause.

Si le problème ne se reproduit pas : **le dire**. Ne pas corriger à l'aveugle.
Demander dans la réponse les conditions exactes (navigateur, taille de
fenêtre, étape en cours).

### Corriger

Respecter les contraintes du projet — elles sont dans `CLAUDE.md` et rappelées
ici parce qu'on s'y trompe vite :

- **`design/v3/` est un export pristine.** Jamais d'édition. Tout passe par
  les greffes de `scripts/build-v3.mjs` (protégées par assertion d'ancrage),
  `scripts/v3-responsive.css`, `scripts/v3-bridge.methods.js`,
  `scripts/v3-content-additions.js`.
- **Aucun sélecteur ni logique calé sur du texte français** — les `title` et
  `aria-label` sont traduits au runtime. Utiliser des ancrages structurels ou
  des attributs `data-*` pilotés par l'état du design.
- **Toute chaîne visible est trilingue** FR/EN/ES : balisage dans
  `scripts/v3-i18n-catalog.json`, contenu dans `scripts/v3-content-i18n.json`,
  textes assemblés en JS via le helper `tUi` du pont.

### Vérifier

```bash
npm run build:v3 && npm run lint && npm test && npm run audit:content
```

Puis **revérifier au navigateur** que le problème a disparu — et qu'il a
disparu dans les deux thèmes et les trois langues si le correctif touche au
style ou au texte.

Contrôler aussi ce qui est *à côté* : un correctif de mise en page casse
souvent son voisin. Les régressions de cette nature ont déjà eu lieu ici.

### Commiter

Un commit par retour, message en prose normale (pas en caveman) : le symptôme
constaté, la cause mesurée avec ses chiffres, le correctif, la vérification.
Puis pousser.

## 4. Répondre

Déplacer le retour dans `.retours/traites/<AAAA-MM-JJ>-<slug>/` et y écrire un
`REPONSE.md` :

```markdown
# <le retour, en une ligne>

**Constaté** — ce que montrait la capture.
**Cause** — la mesure, avec ses chiffres.
**Corrigé** — ce qui a changé, et où.
**Vérifié** — ce qui a été rejoué, dans quels états.
**Commit** — <hash> <titre>

**Pas fait** — ce que je n'ai pas traité et pourquoi. Omettre si tout est fait.
```

Le dossier `traites/` est la mémoire de ce qui a été demandé et de ce qui a
réellement été livré. Il doit rester exact, y compris quand la réponse est
« je n'ai pas su reproduire ».

## 5. Clore

Un tableau : retour → verdict (corrigé / partiel / non reproduit) → commit.
Signaler explicitement :

- ce qui a été **tranché sans demander**, avec la raison ;
- ce qui mérite une décision de sa part plutôt qu'un choix de la mienne.

## Ce qu'il ne faut pas faire

- Corriger un symptôme sans avoir trouvé la cause.
- Déclarer réglé ce qui n'a pas été revu dans l'app.
- Regrouper plusieurs retours sans lien dans un même commit.
- Archiver un retour sans réponse écrite.
- Élargir la portée : un retour sur une couleur ne justifie pas de refondre un
  composant. Si un vrai problème apparaît à côté, le signaler plutôt que de
  l'embarquer en silence.
