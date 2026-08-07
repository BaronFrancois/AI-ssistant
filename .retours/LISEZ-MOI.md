# Boîte à retours

Un bouton dans l'app, en bas à droite. Vous signalez ce qui ne va pas là où
ça ne va pas — la capture et le contexte partent tout seuls.

Puis, dans Claude Code : `/retours`.

## Le geste

1. **Cliquez « Retour »** (bas à droite). Le pointeur passe en mode annotation :
   la zone survolée se surligne.
2. **Cliquez l'endroit qui pose problème.** Une boîte s'ouvre : écrivez ce que
   vous constatez. Une épingle numérotée reste posée à l'écran.
3. **Recommencez** autant de fois que nécessaire — plusieurs épingles par
   retour, sur des zones différentes.
4. **Échap** pour sortir du mode. Le panneau récapitulatif s'ouvre : vous
   pouvez ajouter un commentaire général et retirer une épingle (`✕`).
5. **Envoyer.**

Rien à décrire sur le « où » ni le « dans quelles conditions » : c'est joint.

## Ce qui part automatiquement

- **La capture** de l'écran tel que vous le voyez (la surcouche s'efface le
  temps de la prise).
- **Pour chaque épingle** : l'élément visé, son chemin dans le DOM, sa taille
  et la position exacte de votre clic.
- **L'état de l'app** : vue courante, langue, taille de fenêtre, zoom, fichier
  ouvert, étape en cours.
- **Vos dernières actions** — jusqu'à 40. C'est souvent ça qui explique le bug :
  « ça a cassé après avoir changé de langue » se lit tout seul dans le journal.
- **Les erreurs console** survenues avant l'envoi.

## Où ça atterrit

Un dossier par retour, dans `.retours/` :

```
.retours/2026-08-07-16-13-34-le-bouton-verifier/
  capture.jpg      ← l'écran
  retour.md        ← lisible : vos mots + le contexte
  contexte.json    ← le détail brut
```

## Ce que j'en fais

Sur `/retours` : je lis tout, je reproduis **dans les mêmes conditions** que
la capture (même vue, même langue, même thème — vos bugs d'i18n ne se voyaient
qu'en anglais), je mesure la cause dans le DOM, je corrige, je revérifie, je
commite et je pousse.

Puis je déplace le retour dans `traites/` avec un `REPONSE.md` : ce que j'ai
trouvé, ce que j'ai changé, le commit, et ce que je n'ai **pas** fait avec la
raison. Un retour que je ne sais pas reproduire est archivé aussi, en le
disant — jamais de disparition silencieuse.

## Vous pouvez aussi déposer des fichiers à la main

Le bouton est le chemin confortable, mais tout ce que vous glissez dans
`.retours/` est lu : une capture seule (son nom sert de description), une note
`.md` accompagnée d'images qui partagent son préfixe, ou un sous-dossier.

## Deux points à savoir

**Le bouton n'existe qu'en local.** Il n'est pas injecté par `npm run build`,
et la surcouche refuse de démarrer ailleurs que sur `localhost`. Vos visiteurs
ne le verront jamais.

**Ce dossier n'est pas versionné.** Captures et réponses restent chez vous ;
seul ce mode d'emploi part sur GitHub, pour que le dossier existe dans un
clone neuf.
