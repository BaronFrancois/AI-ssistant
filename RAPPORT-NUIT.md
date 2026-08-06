# Rapport de nuit — 5 → 6 août 2026

> Chantiers demandés avant d'aller dormir : langues (avec vérifications) et
> exercices. Tout est livré sur le disque, **rien n'est déployé en prod** —
> vous validez au réveil. Lint ✅ · 72/72 tests ✅ · build prod ✅ ·
> audit contenu ✅ · balayage i18n Playwright ✅ (zéro erreur de page).

## 1. Exercices — fait

**Bac d'essai : les 31 fiches ont maintenant leurs défis** (21 ajoutées :
8 fiches méthode — len, casse, strip, split, replace, append, range, try — et
les 13 fiches jargon). Chaque fiche : 2 défis calibrés sur SON code d'exemple,
toujours en deux temps « faire » puis « casser pour comprendre ».

**Deux modules passent de « repli générique » à opérationnels** :
- *Conditions & boucles* (5 jalons) et *Collections* (4 jalons), soit
  **9 jalons outillés** : consigne ajustée au fichier réel, « Montre-moi la
  solution » **insère un bloc d'entraînement applicable** (diff), « Vérifier »
  lit le vrai code (regex pédagogiques), démos guidées au curseur, messages
  ok/warn qui enseignent (bornes exclues, index -1, .get() vs [ ], FizzBuzz).
- Testé en vrai dans le navigateur : solution → Appliquer → Vérifier → verdict.

**Boucle d'audit** (`npm run audit:content`, même esprit que celle de la
maquette) : chaque solution appliquée doit passer son propre test, aucun test
ne passe sur le fichier nu (pas de validation gratuite), ancres des démos dans
les bornes, pas d'écrasement des défis existants. Elle tourne verte.

**Jalons pas encore outillés** (autres modules) : fini le message trompeur
« Reprends le module Variables » — repli honnête qui oriente vers le mentor.

## 2. Langues — structure complète, contenu partiel (mesuré)

**Mécanisme** : catalogue `scripts/v3-i18n-catalog.json` (127 entrées
FR/EN/ES) ; le build templatise les libellés (139 emplacements remplacés,
0 introuvable) et le pont sert la bonne langue à chaque rendu (`i18nVals`,
mémoïsé). Les 9 nouveaux jalons sont traduits EN/ES via `OBJ_I18N` (le
mécanisme du design). Le sélecteur FR/EN/ES fonctionne, retour FR intact.

**Balayage automatique** (Playwright, EN puis ES puis retour FR, par onglet) —
score de résidu français (marqueurs « le/la/é/è… », plus bas = mieux) :

| Onglet | EN | ES |
|---|---|---|
| Éditeur | 18 | 30 |
| Algo | 27 | 35 |
| Compétences | 60 | 66 |

**Traduit** : navigation, chrome complet, modales (connexion, formules-titre,
feedback), atelier Algo (cadres), bac d'essai (cadres), carte Objectif des
19 jalons couverts, boutons et info-bulles (~139 emplacements).
**Reste en français en EN/ES** (le résidu mesuré ci-dessus) :
- titres/objectifs des ~16 modules et des branches (constantes `MODULES`/
  `BRANCHES`) — plus gros poste, visible sur Compétences ;
- contenu des fiches Connaissances (descriptions, exemples) ;
- textes longs de la modale Formules (les cartes de prix) ;
- exercices Algo (étapes à ordonner) et consignes des jalons non traduits.

Chemin d'implémentation déjà repéré pour la suite : table `MODULES_I18N` +
mutation au changement de langue (comme le design régénère `main.py`), puis
fiches par lot. À faire éveillées, pas à 3 h du matin.

## 3. Aussi dans ce build (fin de soirée, pour mémoire)

Volets : pastilles de réduction (fond + radius, deux côtés) + poignée 4 px ·
Bac d'essai : bouton « Demander au mentor » (envoie code + sortie + défis,
sans surlignage parasite) · chip `{nom}` éliminé des modules sans contenu ·
surlignage piloté par le mentor (`LIGNES:`) · modèles `gemini-3.5-flash(-lite)`.

## 4. Au réveil, dans l'ordre

1. `npm run dev` → contrôle visuel 5 min (FR, puis EN/ES pour sentir le résidu).
2. Session VS Code : **commit + push** (beaucoup de nouveau : contenu, i18n,
   audit — messages suggérés : « Exercices : bac complet + 2 modules outillés
   + audit » puis « i18n : catalogue FR/EN/ES structure + balayage »).
3. `./scripts/deploy-cloudrun.ps1` quand vous êtes satisfaite.
4. Puis le programme du jour : **Stripe, domaine, tests** — et si vous voulez,
   je continue les langues (modules/fiches) en parallèle.
