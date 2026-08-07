# Parcours de test manuel — AIssistant

> Objectif : passer l'app en revue **en 40 minutes**, dans l'ordre où un
> utilisateur la découvre. Cochez au fur et à mesure. Tout ce qui cloche se note
> en une ligne : *où, ce que j'ai vu, ce que j'attendais*.
>
> À faire sur l'app **en ligne** (`https://aissistant-learn.com`), pas en local :
> c'est la version que le jury verra. Navigation privée pour partir d'un état vierge.

## Avant de commencer

Ouvrez une fenêtre de navigation privée. Gardez la console développeur ouverte
(F12 → onglet Console) : une erreur rouge qui apparaît pendant le parcours est un
constat, même si l'écran a l'air normal.

Notez l'heure de début. Si le parcours dépasse une heure, arrêtez-vous et
signalez-le : c'est en soi un résultat.

---

## 1 · Première impression (5 min, sans compte)

| # | Geste | Attendu |
|---|---|---|
| 1.1 | Ouvrir `https://aissistant-learn.com` | L'app s'affiche (ou la page d'accueil mène à elle en un clic) |
| 1.2 | Regarder l'éditeur | `main.py` avec 9 lignes, pas de `{{ }}` visible nulle part |
| 1.3 | Cliquer **Run** | Le terminal affiche « Bonjour, Développeur ! … » — vrai résultat, pas simulé |
| 1.4 | Poser une question au mentor : « à quoi sert print ? » | Réponse en français, en quelques secondes, pas de « mode hors-ligne » |
| 1.5 | Poser : « explique-moi la ligne 4 » | La réponse parle de la f-string **et** surligne la ligne dans l'éditeur |
| 1.6 | Compter les crédits (badge en bas à gauche) | Il a baissé de 1 par réponse du mentor, pas plus |

**Point de vigilance** : en invité, le quota est de 5 par jour. Si vous testez
beaucoup, passez à l'étape 2 pour basculer sur un compte.

## 2 · Compte et progression (5 min)

| # | Geste | Attendu |
|---|---|---|
| 2.1 | « Connexion » → créer un compte avec un e-mail neuf | Compte créé, pas de message d'erreur rouge |
| 2.2 | Regarder le badge de crédits | 30 coups de main, mention « Progression synchronisée » |
| 2.3 | Valider un jalon (Compétences → Syntaxe → premier jalon) | Le jalon passe à « Fait », la barre du module bouge |
| 2.4 | **Recharger la page** (F5) | Le jalon coché est toujours coché, le module est le même |
| 2.5 | Se déconnecter, se reconnecter | Idem — la progression revient |

**C'est le test le plus important de la liste** : la sauvegarde de progression
ne fonctionnait pas jusqu'à cette semaine. 2.4 et 2.5 sont la preuve qu'elle marche.

## 3 · Le cœur pédagogique (10 min)

| # | Geste | Attendu |
|---|---|---|
| 3.1 | Compétences → « Conditions & boucles » → premier jalon | La consigne parle du code **présent** à l'écran |
| 3.2 | « Montre-moi » → « Explique-moi » | Les bulles se posent **sur des lignes qui existent**, jamais dans le vide |
| 3.3 | Cliquer « Vérifier » sans rien faire | Verdict d'échec, jalon **non** coché |
| 3.4 | Sélectionner la bonne ligne → « Vérifier » | Verdict de réussite, jalon coché |
| 3.5 | « Montre-moi la solution », fermer sans appliquer, puis « Vérifier » | Le jalon compte pour **moitié** (« validé avec mon aide ») |
| 3.6 | Passer au jalon suivant sans rien changer | Sa démo refuse de se poser sur le code du jalon précédent, avec un message |
| 3.7 | Compétences → « Écrire son algorithme » → bouton d'en-tête | Ouvre l'**atelier Algo**, pas l'éditeur |
| 3.8 | Cliquer un jalon d'algo | Reste dans l'éditeur, « Vérifier » présent |

## 4 · Les trois langues (10 min)

Refaites **1.2, 1.4, 3.1 et 3.2** en anglais, puis en espagnol (sélecteur en haut à droite).

| # | À vérifier dans chaque langue | Attendu |
|---|---|---|
| 4.1 | Le mentor répond | Dans la langue choisie, dès la première phrase |
| 4.2 | Modale **Connexion** | Entièrement traduite — aucun mot français en anglais |
| 4.3 | Modale **Formules** | Idem : titre, cartes, tarifs, bas de page |
| 4.4 | Vue **Connaissances** | Les compteurs de catégories ne sont **pas à zéro** — 32 fiches au total |
| 4.5 | Vue **Compétences** | Titres des modules et objectifs traduits |
| 4.6 | Atelier **Algo** | Panneau des exercices et blocs traduits |
| 4.7 | Code d'un jalon | Le script d'entraînement est dans la bonne langue |

**C'est le lot en cours** : notez ce qui résiste, ne le corrigez pas vous-même.

## 5 · Le paiement (5 min, en mode réel)

| # | Geste | Attendu |
|---|---|---|
| 5.1 | Formules → « Prendre un pack » sans être connecté | Modale de connexion avec une explication, **jamais** de paiement orphelin |
| 5.2 | Connecté → « Prendre un pack » | Redirection vers `checkout.stripe.com` |
| 5.3 | Annuler et revenir | Retour dans l'app, message « rien n'a été débité » |
| 5.4 | Achat réel de 5 € (votre carte) | Retour dans l'app, solde **+300** en quelques secondes |
| 5.5 | Stripe → destination webhook → événements | `checkout.session.completed` en **200** |
| 5.6 | Recharger l'app | Le solde est toujours là |

Gardez la trace : c'est votre **preuve de revenus** pour le dossier.

## 6 · Deux résolutions (5 min)

Refaites **1.2, 3.1 et 3.2** en 1920×1080 puis en 2560×1440.

| # | À vérifier | Attendu |
|---|---|---|
| 6.1 | Rien n'est coupé ni superposé | Les trois volets tiennent |
| 6.2 | Réduire/ouvrir les volets latéraux | Le bouton fonctionne des deux côtés |
| 6.3 | Réduire la carte Objectif | Le contenu remonte, rien ne saute |

## 7 · Ce qui doit rester honnête (3 min)

| # | Geste | Attendu |
|---|---|---|
| 7.1 | Épuiser les crédits (invité, 5 questions) | Modale Formules, message clair — pas d'erreur technique |
| 7.2 | Envoyer un feedback vide ou insultant | Message honnête, aucun crédit accordé |
| 7.3 | Envoyer un feedback utile et précis | Crédits accordés, message du mentor qui le dit |

---

## Fiche de relevé

```
Date / heure :
Navigateur :
Durée du parcours :

Étapes qui ont échoué (une ligne chacune) :
  #    | où | ce que j'ai vu | ce que j'attendais
  ---- | -- | -------------- | ------------------

Erreurs console rencontrées :

Impression générale (une phrase, à chaud) :
```
