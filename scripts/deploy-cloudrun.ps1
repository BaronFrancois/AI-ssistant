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
  --set-env-vars "NODE_ENV=production,GEMINI_MODEL=gemini-3.5-flash,GEMINI_LITE_MODEL=gemini-3.5-flash-lite" `
  --set-secrets "GEMINI_API_KEY=gemini-api-key:latest"

# URL du service une fois déployé :
gcloud run services describe $SERVICE --region $REGION --format "value(status.url)"
