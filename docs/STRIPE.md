# Stripe — activer le paiement (pas à pas)

> Côté code, tout est prêt et testé : boutons de la modale Formules → Stripe
> Checkout, webhook idempotent (jamais de double crédit), renouvellements
> d'abonnement crédités, retour de paiement géré dans l'app. Il ne manque que
> VOTRE configuration Stripe. Commencez en **mode test**, passez en live après.

## 1. Compte et produits (dashboard Stripe, ~10 min)

1. Créez le compte sur stripe.com (le **mode test** est utilisable
   immédiatement, sans activation).
2. Produits → « + Ajouter un produit », deux fois :
   - **Abonnement AIssistant** — tarif **récurrent**, 5,99 €/mois.
   - **Pack 300 coups de main** — tarif **ponctuel**, 5,00 €.
3. Ouvrez chaque produit et copiez son **ID de tarif** (`price_…`) — pas l'ID
   du produit (`prod_…`). Ce sont les deux valeurs à mettre dans
   `scripts/deploy-cloudrun.ps1` (`$STRIPE_PRICE_SUB`, `$STRIPE_PRICE_PACK`).
4. Développeurs → Clés API : copiez la **clé secrète** (`sk_test_…`).

## 2. Les secrets dans le coffre (PowerShell, méthode Bloc-notes)

```powershell
gcloud secrets create stripe-secret-key --replication-policy automatic
notepad "$env:TEMP\sk.txt"     # collez sk_test_…, une ligne, Ctrl+S, fermez
gcloud secrets versions add stripe-secret-key --data-file "$env:TEMP\sk.txt"
Remove-Item "$env:TEMP\sk.txt"

gcloud secrets add-iam-policy-binding stripe-secret-key --member "serviceAccount:aissistant-run@aissistant-504617.iam.gserviceaccount.com" --role "roles/secretmanager.secretAccessor"
```

(Le secret du webhook : étape 3, juste après — même recette.)

## 3. Le webhook et son secret (AVANT le déploiement)

> Pourquoi avant ? Dès que les prix sont renseignés, le script de déploiement
> référence les DEUX secrets Stripe : ils doivent exister dans le coffre, sinon
> Cloud Run refuse la révision. Webhook d'abord = un seul déploiement. (Stripe
> accepte une URL qui ne répond pas encore : rien n'est testé à la création.)

Dashboard (dans le **sandbox** en mode test) → Développeurs → **Webhooks**
(ou « Destinations d'événements ») → « Ajouter une destination » :

- URL : `https://aissistant-930057531442.europe-west1.run.app/api/billing/webhook`
- Événements à sélectionner (exactement ces trois) :
  `checkout.session.completed` · `invoice.paid` · `customer.subscription.deleted`

Copiez le **secret de signature** (`whsec_…`) affiché, puis :

```powershell
gcloud secrets create stripe-webhook-secret --replication-policy automatic
notepad "$env:TEMP\wh.txt"     # collez whsec_…, Ctrl+S, fermez
gcloud secrets versions add stripe-webhook-secret --data-file "$env:TEMP\wh.txt"
Remove-Item "$env:TEMP\wh.txt"
gcloud secrets add-iam-policy-binding stripe-webhook-secret --member "serviceAccount:aissistant-run@aissistant-504617.iam.gserviceaccount.com" --role "roles/secretmanager.secretAccessor"
```

## 4. Renseigner les prix et déployer (une seule fois)

Dans `scripts/deploy-cloudrun.ps1`, remplissez `$STRIPE_PRICE_SUB` et
`$STRIPE_PRICE_PACK`, puis `./scripts/deploy-cloudrun.ps1`. Le script inclut
alors secrets et prix dans le déploiement — et comme ils sont DANS le script,
**aucun redéploiement futur ne les effacera** (piège du `--set-env-vars` qui
remplace tout : neutralisé).

## 5. Le test qui fait plaisir (mode test)

Sur l'app en ligne, connectée à votre compte : Formules → « Prendre un pack »
→ page Stripe → carte **4242 4242 4242 4242**, date future, CVC libre →
retour dans l'app : message du mentor, et le solde **+300** en quelques
secondes. Vérifiez aussi : dashboard Stripe → Paiements (le paiement test),
Firestore → `stripeEvents` (l'idempotence) et votre document `users`.

## 6. Passage en live (quand vous voulez encaisser pour de vrai)

1. Dashboard : « Activer le compte » — identité + IBAN (c'est l'étape qui
   autorise les vrais paiements).
2. Rejouez §1.3→§4 avec les valeurs **live** : nouveaux `price_…` (les
   produits se recréent en mode live), `sk_live_…`, nouveau webhook + `whsec_…`
   → nouvelles versions des secrets (`gcloud secrets versions add …`) et
   nouveaux prix dans le script → déploiement.
3. Rappels business déjà actés : passage Vercel sans objet (on est sur Cloud
   Run), mentions légales/CGV à publier avec la landing, et sous le régime
   micro : factures « TVA non applicable, art. 293 B du CGI » (à confirmer
   URSSAF — je ne suis pas juriste).

## Comportements garantis par le code (testés)

| Situation | Résultat |
|---|---|
| Achat sans être connecté | modale connexion avec explication — jamais de paiement orphelin |
| Stripe non configuré | 501 + message honnête du mentor |
| Webhook rejoué par Stripe | ignoré (collection `stripeEvents`) — jamais de double crédit |
| Abonnement : 1re facture ET renouvellements | +500 via `invoice.paid` uniquement (pas de cumul checkout+invoice) |
| Résiliation | retour au plan gratuit, crédits restants conservés |
| Annulation du paiement | retour app + « rien n'a été débité » |
