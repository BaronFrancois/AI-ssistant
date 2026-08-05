# ─────────────────────────────────────────────────────────────────────────────
# Déploiement AIssistant sur Google Cloud Run (Windows PowerShell).
# Prérequis : gcloud CLI installé + `gcloud auth login` + projet créé.
# Doc complète : DEPLOY-CLOUDRUN.md
# ─────────────────────────────────────────────────────────────────────────────

$PROJECT = "aissistant-504617"       # projet Google Cloud (le même que Firebase)
$REGION  = "europe-west1"            # Belgique : tarif Tier 1, ~10 ms de la France
$SERVICE = "aissistant"

gcloud config set project $PROJECT

# Active les APIs nécessaires (sans effet si déjà actives).
gcloud services enable run.googleapis.com cloudbuild.googleapis.com `
  artifactregistry.googleapis.com secretmanager.googleapis.com

# Build (Dockerfile) + déploiement en une commande.
# La clé Gemini vient de Secret Manager (voir DEPLOY-CLOUDRUN.md §2).
gcloud run deploy $SERVICE `
  --source . `
  --region $REGION `
  --allow-unauthenticated `
  --memory 512Mi `
  --cpu 1 `
  --max-instances 3 `
  --set-env-vars "NODE_ENV=production" `
  --set-secrets "GEMINI_API_KEY=gemini-api-key:latest"

# URL du service une fois déployé :
gcloud run services describe $SERVICE --region $REGION --format "value(status.url)"
