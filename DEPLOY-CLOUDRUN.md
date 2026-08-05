# Déploiement Cloud Run — AIssistant

> Hébergement retenu (août 2026) : **Google Cloud Run**, scale-to-zero, aucun
> minimum mensuel, ~2 M de requêtes gratuites/mois — et un produit Google Cloud
> de plus au dossier du concours. La config Vercel (`vercel.json`,
> `DEPLOY-VERCEL.md`, `api/*`) reste dans le repo comme solution de repli.

L'image (voir `Dockerfile`) construit tout (`npm run build` : maquette v3 +
front legacy + serveur bundlé), puis un unique serveur Express sert `/v3/`
(interface), `/legacy` (ancienne UI), et `/api/*` (Gemini). Cloud Run injecte
le port via `$PORT` — géré dans `server.ts`.

## 1. Une seule fois : projet et outils

1. **Projet Google Cloud** — utiliser le **même projet** que Firebase (le
   projet Firebase créé pour la vague 2 *est* un projet Google Cloud). Activer
   la facturation (Blaze) — crédits de bienvenue applicables, et à notre échelle
   l'usage réel reste dans les quotas gratuits.
2. **gcloud CLI** — installer depuis cloud.google.com/sdk (Windows : installeur
   graphique), puis :
   ```powershell
   gcloud auth login
   gcloud config set project VOTRE_PROJECT_ID
   ```
3. **Région** : `europe-west1` (Belgique) — tarifs Tier 1 (les moins chers),
   ~10 ms depuis la France. Important : quand Firestore sera créé (vague 2),
   choisir aussi `europe-west1` — **la région Firestore est définitive**.

## 2. La clé Gemini dans Secret Manager

Une seule fois (colle la clé quand demandé, termine par Entrée puis Ctrl+Z
sous Windows / Ctrl+D sous Linux) :

```powershell
gcloud secrets create gemini-api-key --replication-policy automatic
gcloud secrets versions add gemini-api-key --data-file -
```

## 2bis. Compte de service dédié (une fois)

Le service tourne sous une identité dédiée à droits minimaux — pas le compte
Compute par défaut (qui peut d'ailleurs ne pas exister sur un projet neuf :
erreur « Service account … does not exist ») :

```powershell
gcloud iam service-accounts create aissistant-run --display-name "AIssistant Cloud Run"
gcloud secrets add-iam-policy-binding gemini-api-key `
  --member "serviceAccount:aissistant-run@aissistant-504617.iam.gserviceaccount.com" `
  --role "roles/secretmanager.secretAccessor"
gcloud projects add-iam-policy-binding aissistant-504617 `
  --member "serviceAccount:aissistant-run@aissistant-504617.iam.gserviceaccount.com" `
  --role "roles/datastore.user"
```

Lire le secret Gemini, lire/écrire Firestore : rien d'autre. Le script de
déploiement passe `--service-account` avec cette identité.

(Alternative rapide, moins propre : `--set-env-vars GEMINI_API_KEY=...` dans la
commande de déploiement, au lieu de `--set-secrets`.)

## 3. Déployer

```powershell
./scripts/deploy-cloudrun.ps1     # après avoir renseigné PROJECT_ID en tête
```

Le script active les APIs, construit l'image via Cloud Build et déploie.
Premier déploiement : ~3-5 min. Les suivants : ~2 min.

## 4. Vérifier (les preuves du concours)

```powershell
curl https://VOTRE-URL.run.app/api/health
```

puis poser une question au mentor dans l'app et contrôler dans les DevTools
(onglet Réseau) l'en-tête **`X-Mentor-Source: gemini`** — c'est la preuve que
l'app déployée appelle l'API Gemini, comme l'exige le règlement. Les logs :
console Cloud Run → Logs (utile pour le dossier « production evidence »).

## 5. Nom de domaine

Console Cloud Run → service → **Domain mappings** → ajouter le domaine et
suivre la validation DNS (certificat automatique). Aucun coût côté Google.

## 6. Garde-fous de coûts

- `--max-instances 3` dans le script : borne dure en cas de pic ou d'abus.
- Budget d'alerte : console → Facturation → Budgets → alerte à 5 € / 10 €.
- Le service à l'arrêt (aucun trafic) coûte **0 €** — pas d'instance minimum.

## Pièges connus

- `.env` n'entre jamais dans l'image (`.dockerignore` / `.gcloudignore`).
- `server.ts` importe Vite en tête de fichier : Vite est volontairement dans
  `dependencies` (pas seulement dev). Ne pas le déplacer sans passer l'import
  en dynamique.
- Le journal LLM fichier reste dev-only (déjà le cas) : en prod, viser le store
  Firestore de la vague 2 pour l'historique durable.
