# Vague 2 — comptes, crédits, progression, feedback

> Livrée le 5 août 2026 (squelette complet, activable par configuration).
> Réf. produit : `PLAN-API-GOOGLE.md` · déploiement : `DEPLOY-CLOUDRUN.md`.

## Architecture

Le navigateur ne touche **jamais** Firestore. Firebase côté client sert
uniquement à s'authentifier ; chaque appel API porte un ID token vérifié par
`firebase-admin` (`api/_lib/account.ts`). Toutes les données vivent dans
Firestore, accédées côté serveur avec les identifiants ambiants (ADC) — sur
Cloud Run c'est automatique, aucun secret à gérer.

## Barème des « coups de main »

| Situation | Quota |
|---|---|
| Invité (sans compte) | 5 / jour (par IP hachée) |
| Compte gratuit | 30 / mois (non cumulables) |
| Crédits payés (abonnement +500/mois, pack +300) | cumulables, sans expiration |
| Feedback utile | +3 (retour), +10 (bug reproductible), plafond 30/mois |

Les réponses **hors-ligne ne coûtent rien** ; un appel LLM parti en repli est
**remboursé**. Sous quota : réponse 402 → le front affiche le message et ouvre
la fenêtre Formules. Comptes indisponibles (503) : les appels mentor passent
**sans décompte** — la disponibilité prime.

## Endpoints ajoutés (server.ts)

| Route | Rôle |
|---|---|
| `GET /api/me` | profil + solde (401 sans jeton) |
| `GET/POST /api/progress` | progression liée au compte (débouncée 4 s côté front) |
| `POST /api/feedback` | stockage + modération LLM (`GEMINI_LITE_MODEL`) + crédits |
| `POST /api/billing/checkout` | session Stripe (501 tant que Stripe non configuré) |
| `POST /api/billing/webhook` | créditera les achats (corps brut, avant express.json) |

La modération du feedback juge l'« utilité » du retour, **jamais la positivité
du ton** (règle inscrite dans le prompt) ; abus → stocké mais non crédité.

## Activer les comptes (à faire une fois, console + CLI)

1. **console.firebase.google.com** → Ajouter un projet → **choisir le projet
   existant `aissistant-504617`** (ne pas en créer un nouveau).
2. Authentication → Démarrer → activer **E-mail/mot de passe** (et **Google**
   si souhaité).
3. Firestore Database → Créer → mode production → région **`europe-west1`**
   (⚠️ définitive — la même que Cloud Run).
4. Paramètres du projet → Vos applications → **Application Web** (`</>`) →
   copier l'objet de configuration dans **`scripts/firebase-web-config.json`**
   (modèle : `firebase-web-config.example.json` ; valeurs publiques, pas des
   secrets) → `npm run build:v3` → déployer.
5. En local seulement : `gcloud auth application-default login` pour que le
   serveur de dev accède à Firestore. Sans cela : mode dégradé propre.

Sans `firebase-web-config.json`, l'app reste en « mode maquette » : connexion
factice locale, aucun décompte, rien ne casse.

## Stripe (vague 2b — quand le compte Stripe existera)

Créer les deux produits (abonnement 5,99 €/mois · pack 5 €), renseigner
`STRIPE_SECRET_KEY`, `STRIPE_PRICE_SUB`, `STRIPE_PRICE_PACK`,
`STRIPE_WEBHOOK_SECRET` (endpoint : `POST /api/billing/webhook`), et brancher
les boutons de la modale Formules sur `POST /api/billing/checkout` (front à
greffer à ce moment-là). Renouvellements d'abonnement (`invoice.paid`) : à
ajouter avec l'abonnement actif.

## Mode dégradé — comportements vérifiés

| Condition | Comportement testé |
|---|---|
| Pas de jeton | `/api/me`, `/api/progress` → 401 net |
| Firestore/ADC absents | 503 « Comptes indisponibles » ; mentor non décompté |
| Clé LLM invalide | réponse repli `X-Mentor-Source: fallback`, non facturée |
| Feedback serveur indisponible | merci local + message honnête dans le fil mentor |
| Pas de config Firebase web | connexion factice de la maquette (comme avant) |
