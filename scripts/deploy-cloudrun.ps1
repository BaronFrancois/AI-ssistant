# ─────────────────────────────────────────────────────────────────────────────
# Déploiement AIssistant sur Google Cloud Run (Windows PowerShell).
# Prérequis : gcloud CLI installé + `gcloud auth login` + projet créé.
# Doc complète : DEPLOY-CLOUDRUN.md
# ─────────────────────────────────────────────────────────────────────────────

$PROJECT = "aissistant-504617"       # projet Google Cloud (le même que Firebase)
$REGION  = "europe-west1"            # Belgique : tarif Tier 1, ~10 ms de la France
$SERVICE = "aissistant"
# Compte de service dédié (moindre privilège) : lit le secret Gemini et parle à
# Firestore, rien d'autre. Créé une fois — voir DEPLOY-CLOUDRUN.md §2bis.
$RUNTIME_SA = "aissistant-run@$PROJECT.iam.gserviceaccount.com"

# ── Stripe (optionnel) ────────────────────────────────────────────────────────
# Renseignez les DEUX price IDs (dashboard Stripe → Produits) pour activer le
# paiement. Les secrets stripe-secret-key / stripe-webhook-secret doivent alors
# exister dans Secret Manager (docs/STRIPE.md). Laissés vides : l'app tourne
# sans paiement (les routes billing répondent 501, proprement).
$STRIPE_PRICE_SUB  = "price_1U29eHEWkhnyRDau8Z2i071h"   # abonnement 5,99 €/mois — tarif LIVE (production)
$STRIPE_PRICE_PACK = "price_1U29etEWkhnyRDau8Xr2hq5i"   # pack 5 € — tarif LIVE (production)
# Tarifs du SANDBOX, gardés pour revenir en test :
#   sub  price_1U1ZHFI4KzVMrO04HOXdgh47
#   pack price_1U1ZHjI4KzVMrO04plv9qyn1
# Passage en live : remplacer ces deux valeurs par les tarifs créés hors
# sandbox, et ajouter des versions live aux secrets (docs/STRIPE.md §6).

# ── Quota invité ──────────────────────────────────────────────────────────────
# Coups de main par jour et par IP pour un visiteur SANS compte.
# DOIT rester SOUS le quota d'un compte gratuit (10/jour) : à 30, créer un
# compte divisait l'allocation par trois et « créez un compte pour continuer »
# proposait une rétrogradation. L'échelle doit se lire d'un coup d'œil —
# 5 en visiteur, 10 avec un compte, sans compteur en abonné.
# Le jury n'a pas besoin de cette ouverture : JUDGE_EMAILS l'exempte nommément.
# Réglable sans redéployer :
#   gcloud run services update aissistant --region europe-west1 `
#     --update-env-vars GUEST_DAILY_LIMIT=5
$GUEST_DAILY_LIMIT = 5

# ── Accès jury ────────────────────────────────────────────────────────────────
# Adresses exemptées de tout décompte, separees par des virgules. Le reglement
# du concours impose un acces « without any restriction » aux organisateurs et
# aux jures JUSQU'A LA FIN DE LA PERIODE DE JUGEMENT (15 septembre 2026), pas
# seulement jusqu'au depot.
# Renseigner l'adresse du compte cree pour l'evaluation, dont les identifiants
# sont colles dans les « testing instructions » du formulaire Devpost.
# A VIDER une fois le jugement termine (ou via la commande ci-dessous).
#   gcloud run services update aissistant --region europe-west1 `
#     --update-env-vars JUDGE_EMAILS=""
$JUDGE_EMAILS = ""

$ENV_VARS = "NODE_ENV=production,GEMINI_MODEL=gemini-3.5-flash,GEMINI_LITE_MODEL=gemini-3.5-flash-lite,GUEST_DAILY_LIMIT=$GUEST_DAILY_LIMIT"
if ($JUDGE_EMAILS) {
  $ENV_VARS = "$ENV_VARS,JUDGE_EMAILS=$JUDGE_EMAILS"
  Write-Host "Acces jury : ACTIF pour $JUDGE_EMAILS"
} else {
  Write-Host "Acces jury : inactif (renseignez JUDGE_EMAILS avant le depot)"
}
$SECRETS  = "GEMINI_API_KEY=gemini-api-key:latest"
if ($STRIPE_PRICE_SUB -and $STRIPE_PRICE_PACK) {
  $ENV_VARS = "$ENV_VARS,STRIPE_PRICE_SUB=$STRIPE_PRICE_SUB,STRIPE_PRICE_PACK=$STRIPE_PRICE_PACK"
  $SECRETS  = "$SECRETS,STRIPE_SECRET_KEY=stripe-secret-key:latest,STRIPE_WEBHOOK_SECRET=stripe-webhook-secret:latest"
  Write-Host "Stripe : ACTIVE (prix + secrets inclus dans le deploiement)"
} else {
  Write-Host "Stripe : inactif (renseignez STRIPE_PRICE_SUB / STRIPE_PRICE_PACK pour l'activer)"
}

gcloud config set project $PROJECT

# Active les APIs nécessaires (sans effet si déjà actives).
gcloud services enable run.googleapis.com cloudbuild.googleapis.com `
  artifactregistry.googleapis.com secretmanager.googleapis.com

# Build (Dockerfile) + déploiement en une commande.
# La clé Gemini vient de Secret Manager (voir DEPLOY-CLOUDRUN.md §2).
# --quiet : accepte les confirmations (création du dépôt d'images, etc.) —
# les prompts interactifs de gcloud se figent parfois sous PowerShell.
gcloud run deploy $SERVICE `
  --quiet `
  --source . `
  --region $REGION `
  --service-account $RUNTIME_SA `
  --allow-unauthenticated `
  --memory 512Mi `
  --cpu 1 `
  --max-instances 3 `
  --set-env-vars $ENV_VARS `
  --set-secrets $SECRETS

# URL du service une fois déployé :
gcloud run services describe $SERVICE --region $REGION --format "value(status.url)"
