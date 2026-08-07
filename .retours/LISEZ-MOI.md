# Boîte à retours

Déposez ici ce qui ne va pas. Lancez ensuite `/retours` dans Claude Code :
je lis tout, je corrige, je vérifie au navigateur, je commite, et je vous
réponds dans `traites/`.

## Comment déposer

**Le plus simple** — glissez vos captures d'écran directement dans ce dossier.
Le nom du fichier me sert de description :

```
.retours/
  bouton-verifier-trop-petit.png
  menu-langue-coupe-en-espagnol.png
```

**Avec des explications** — ajoutez un `.md` ou un `.txt`. Toute image dont le
nom commence pareil lui est rattachée :

```
.retours/
  terminal.md              ← ce que vous constatez
  terminal-1.png           ← la capture
  terminal-2.png           ← une autre
```

Vous pouvez aussi tout mettre dans un sous-dossier, un retour par dossier :

```
.retours/
  2026-08-07-terminal/
    note.md
    avant.png
```

## Quoi écrire

Pas de format imposé. Ce qui m'aide le plus, dans l'ordre :

1. **Où** — quelle vue, quelle langue, quel thème (`Compétences`, en ES, thème clair)
2. **Ce que vous voyez** — factuel
3. **Ce que vous attendiez** — si ce n'est pas évident

Un exemple qui suffit largement :

```
Vue Connaissances, en anglais.
Les badges de catégorie sur les fiches sont restés en français.
Attendu : traduits comme le reste.
```

Si vous ne savez pas décrire, la capture seule suffit. Je mesure dans le DOM
plutôt que de deviner.

## Ce que je fais de mon côté

Pour chaque retour : je reproduis dans l'app, je mesure la cause (jamais de
supposition), je corrige, je revérifie, je commite et je pousse.

Puis je déplace le retour dans `traites/` avec un `REPONSE.md` : ce que j'ai
trouvé, ce que j'ai changé, le commit, et ce que je n'ai **pas** fait avec la
raison. Un retour que je ne sais pas reproduire est déplacé aussi, en le
disant — jamais silencieusement.

## Ce dossier n'est pas versionné

`.retours/` est dans `.gitignore` : vos captures ne partent pas sur GitHub.
Les réponses non plus — elles sont là pour vous, pas pour l'historique.
