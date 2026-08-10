import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';
import { handleExplain, handleCoach, handleAnalyze, handleTts, getLiveProvider } from './api/_lib/core.ts';
import {
  AccountUnavailable,
  isInfrastructureError,
  consumeCredit,
  createCheckout,
  getProfile,
  guestStatus,
  handleStripeWebhook,
  loadProgress,
  refundCredit,
  saveProgress,
  stripeConfigured,
  submitFeedback,
  verifyBearer,
  type AuthedUser,
} from './api/_lib/account.ts';
import { getLatestLlmMarkdown, getRecentLlmLogs, llmLogStatus } from './llmLog.ts';

dotenv.config();

// ── Filets de sécurité processus ────────────────────────────────────────────
// Une promesse échappée (SDK, flux interrompu…) ne doit JAMAIS tuer le
// serveur : un crash = 502 pour l'utilisateur + redémarrage à froid. Vu en
// prod le 5 août (rejet non rattrapé dans le SDK Gemini sur un 429 de
// facturation → conteneur mort). On loggue, on continue.
process.on('unhandledRejection', (reason) => {
  console.error('[unhandledRejection]', reason instanceof Error ? reason.stack || reason.message : reason);
});
process.on('uncaughtException', (err) => {
  console.error('[uncaughtException]', err instanceof Error ? err.stack || err.message : err);
});

const app = express();

// Derrière le proxy Cloud Run : req.ip = IP réelle du client (quota invité).
app.set('trust proxy', true);

// Stripe webhook — AVANT express.json() : la vérification de signature exige
// le corps brut. Inactif tant que Stripe n'est pas configuré.
app.post('/api/billing/webhook', express.raw({ type: 'application/json' }), async (req: Request, res: Response) => {
  if (!stripeConfigured()) return res.status(501).json({ error: 'Stripe non configuré' });
  try {
    await handleStripeWebhook(req.body as Buffer, String(req.header('stripe-signature') || ''));
    res.json({ received: true });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'webhook invalide' });
  }
});

// UX Lab — écriture disque du bundle d'export (DEV uniquement).
// Déclaré AVANT le express.json() global (limité à 100 ko) pour utiliser son
// propre parseur 30 Mo : les PNG en base64 dépassent la limite par défaut.
app.post('/api/uxlab/export', express.json({ limit: '30mb' }), (req: Request, res: Response) => {
  if (process.env.NODE_ENV === 'production') {
    return res.status(403).json({ ok: false, error: 'dev only' });
  }
  const { id, files } = req.body ?? {};
  if (!files || typeof files !== 'object') {
    return res.status(400).json({ ok: false, error: 'files manquants' });
  }
  const slug = String(id ?? 'preset').replace(/[^a-z0-9_-]/gi, '-').slice(0, 60) || 'preset';
  const dir = path.join(process.cwd(), 'ux-exports', `preset-${slug}`);
  try {
    fs.mkdirSync(dir, { recursive: true });
    for (const [name, content] of Object.entries(files as Record<string, string>)) {
      const safe = String(name).replace(/[^a-z0-9._-]/gi, '_');
      if (typeof content === 'string' && content.startsWith('data:')) {
        const b64 = content.split(',')[1] ?? '';
        fs.writeFileSync(path.join(dir, safe), Buffer.from(b64, 'base64'));
      } else {
        fs.writeFileSync(path.join(dir, safe), String(content), 'utf8');
      }
    }
    res.json({ ok: true, path: path.relative(process.cwd(), dir) });
  } catch (err) {
    res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'écriture échouée' });
  }
});

// ── Boîte à retours (DÉVELOPPEMENT UNIQUEMENT) ──────────────────────────────
// La surcouche d'annotation dépose ici capture + commentaires + contexte.
// Cette route ÉCRIT sur le disque : elle est fermée en production, et refusée
// depuis autre chose que la machine locale. Les deux gardes sont volontaires —
// un endpoint d'écriture ouvert est une porte, même sur un projet de concours.
app.post('/api/retours', express.json({ limit: '25mb' }), (req: Request, res: Response) => {
  if (process.env.NODE_ENV === 'production') {
    return res.status(404).json({ error: 'indisponible' });
  }
  const ip = (req.ip || '').replace('::ffff:', '');
  if (!['127.0.0.1', '::1', 'localhost'].includes(ip)) {
    return res.status(403).json({ error: 'réservé à la machine locale' });
  }
  try {
    const { general, epingles, contexte, image } = req.body || {};
    const horodatage = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    // Nom de dossier tiré du commentaire, borné et débarrassé de tout ce qui
    // pourrait sortir du répertoire.
    const source = String(general || (epingles && epingles[0] && epingles[0].commentaire) || 'retour');
    const slug = source
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'retour';
    const dir = path.join(process.cwd(), '.retours', `${horodatage}-${slug}`);
    fs.mkdirSync(dir, { recursive: true });

    const lignes: string[] = [`# ${source.slice(0, 80)}`, ''];
    if (general && String(general).trim()) lignes.push(String(general).trim(), '');
    if (Array.isArray(epingles) && epingles.length) {
      lignes.push('## Épingles', '');
      for (const e of epingles) {
        lignes.push(`### ${e.n}. ${e.commentaire}`);
        lignes.push(`- élément : \`${e.element}\``);
        lignes.push(`- chemin : \`${e.chemin}\``);
        lignes.push(`- position : x=${e.clic?.x} y=${e.clic?.y} — boîte ${e.rect?.w}×${e.rect?.h}`);
        lignes.push('');
      }
    }
    if (contexte) {
      lignes.push('## Contexte', '');
      lignes.push(`- vue : ${contexte.vue} · langue : ${contexte.langue} · fenêtre : ${contexte.fenetre} · zoom : ${contexte.zoom}`);
      if (contexte.fichierActif) lignes.push(`- mentor voit : ${String(contexte.fichierActif).trim()}`);
      if (contexte.etape) lignes.push(`- ${contexte.etape}`);
      if (contexte.erreursConsole?.length) {
        lignes.push('', '### Erreurs console', '', ...contexte.erreursConsole.map((e: string) => `- \`${e}\``));
      }
      if (contexte.journal?.length) {
        lignes.push('', '### Dernières actions', '', ...contexte.journal.map((j: { t: string; type: string; detail: string }) => `- ${j.t} ${j.type} — ${j.detail}`));
      }
    }
    fs.writeFileSync(path.join(dir, 'retour.md'), lignes.join('\n'), 'utf8');
    fs.writeFileSync(path.join(dir, 'contexte.json'), JSON.stringify({ general, epingles, contexte }, null, 2), 'utf8');

    if (typeof image === 'string' && image.startsWith('data:image/')) {
      const b64 = image.split(',')[1] ?? '';
      const ext = image.slice(11, image.indexOf(';')) === 'png' ? 'png' : 'jpg';
      fs.writeFileSync(path.join(dir, 'capture.' + ext), Buffer.from(b64, 'base64'));
    }
    res.json({ dossier: path.relative(process.cwd(), dir) });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'enregistrement impossible' });
  }
});

app.use(express.json());

// Cloud Run injecte le port d'écoute via $PORT (8080 par défaut) ; en local on
// garde 3000.
const PORT = Number(process.env.PORT) || 3000;

// Health + log routes
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});



app.get('/api/llm-log/recent', (req: Request, res: Response) => {
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 15));
  const status = llmLogStatus();
  res.json({ entries: getRecentLlmLogs(limit), enabled: status.enabled, notice: status.notice });
});

app.get('/api/llm-log/latest', (_req: Request, res: Response) => {
  res.type('text/markdown').send(getLatestLlmMarkdown());
});

// ── Design v3 (interface par défaut) ────────────────────────────────────────
// La maquette compilée (npm run build:v3) vit dans public/v3/ en dev ; en
// prod, vite build la copie dans dist/v3 (seul dist/ existe dans l'image
// Cloud Run). « / » y redirige ; l'ancienne interface React reste accessible
// sur /legacy via le fallback SPA.
const racineStatique = () =>
  path.join(process.cwd(), process.env.NODE_ENV === 'production' ? 'dist' : 'public');
const v3IndexPath = () => path.join(racineStatique(), 'v3', 'index.html');

/* Adresse publique de l'atelier : /python.
 * « v3 » est un numéro de maquette. Il ne dit rien à un visiteur, il suggère
 * qu'une v4 va le remplacer, et il apparaît dans la vidéo, sur le dossier du
 * concours et dans chaque message envoyé — trois endroits coûteux à corriger
 * après coup. Les fichiers restent dans <racine>/v3 ; on les expose aussi sous
 * /python pour que les chemins relatifs de la page (./support.js, ./vendor/…)
 * se résolvent depuis la nouvelle adresse, sans toucher au build. */
app.use('/python', express.static(path.join(racineStatique(), 'v3')));
app.get(['/python', '/python/'], (_req: Request, res: Response) => {
  res.sendFile(v3IndexPath());
});
// L'ancienne adresse reste servie et redirige : tout lien déjà partagé,
// signet ou capture d'écran continue de fonctionner. 301, pas 302 : le
// déplacement est définitif et les moteurs doivent le retenir.
app.get(['/v3', '/v3/'], (_req: Request, res: Response) => res.redirect(301, '/python/'));

/* « / » montre la page d'accueil, pas l'atelier.
 * Elle était en ligne sur /accueil/ et personne ne la voyait : un visiteur —
 * ou un juré — tombait directement dans un éditeur de code sans savoir ce
 * qu'il regardait. /accueil/ et /accueil/legal.html restent servis tels quels
 * par le montage statique, donc aucun lien existant ne casse. */
app.get('/', (_req: Request, res: Response) => {
  res.sendFile(path.join(racineStatique(), 'accueil', 'index.html'));
});

// ── Comptes, crédits, progression, feedback (vague 2) ───────────────────────
// Sans Firestore/ADC : réponses 503 nettes, et les appels mentor passent sans
// décompte — l'app reste utilisable (mode dégradé documenté).
const authedOr = async (req: Request): Promise<AuthedUser | null> =>
  verifyBearer(req.header('authorization') || undefined);

// Firestore/ADC absents : « comptes indisponibles » (503), pas erreur interne
// (500). Source de vérité unique dans account.ts (isInfrastructureError) —
// partagée avec verifyBearer pour que jeton valide + infra en panne donnent
// TOUJOURS 503, jamais un 401 mensonger.
const isAccountDown = (err: unknown): boolean => isInfrastructureError(err);

app.get('/api/me', async (req: Request, res: Response) => {
  try {
    const user = await authedOr(req);
    // Invité : on répond, avec le quota RÉEL du jour. Un 401 ici obligeait
    // l'interface à afficher la valeur de maquette (27) jusqu'à la première
    // réponse du mentor — le visiteur croyait avoir 27 coups de main et se
    // faisait refuser au 6e. Lecture seule : rien n'est décompté.
    if (!user) return res.json(await guestStatus(req.ip || '0.0.0.0'));
    res.json(await getProfile(user));
  } catch (err) {
    if (isAccountDown(err)) return res.status(503).json({ error: 'Comptes indisponibles (Firestore/ADC non configurés)' });
    res.status(500).json({ error: err instanceof Error ? err.message : 'profil indisponible' });
  }
});

app.get('/api/progress', async (req: Request, res: Response) => {
  try {
    const user = await authedOr(req);
    if (!user) return res.status(401).json({ error: 'Connexion requise' });
    res.json({ progress: await loadProgress(user) });
  } catch (err) {
    if (isAccountDown(err)) return res.status(503).json({ error: 'Comptes indisponibles (Firestore/ADC non configurés)' });
    res.status(500).json({ error: 'lecture progression impossible' });
  }
});

app.post('/api/progress', async (req: Request, res: Response) => {
  try {
    const user = await authedOr(req);
    if (!user) return res.status(401).json({ error: 'Connexion requise' });
    // `awarded` : prime du premier jalon franchi seul, 0 les fois suivantes.
    // L'interface l'annonce quand elle est non nulle.
    const awarded = await saveProgress(user, req.body?.progress);
    res.json({ ok: true, awarded });
  } catch (err) {
    if (isAccountDown(err)) return res.status(503).json({ error: 'Comptes indisponibles (Firestore/ADC non configurés)' });
    res.status(500).json({ error: 'sauvegarde impossible' });
  }
});

app.post('/api/feedback', async (req: Request, res: Response) => {
  try {
    let user: AuthedUser | null = null;
    try { user = await authedOr(req); } catch { /* comptes indisponibles → retour anonyme */ }
    res.json(await submitFeedback(user, req.body || {}));
  } catch (err) {
    if (isAccountDown(err)) {
      return res.status(503).json({ stored: false, awarded: 0, error: 'Comptes indisponibles (Firestore/ADC non configurés)' });
    }
    res.status(500).json({ stored: false, awarded: 0, error: 'envoi impossible' });
  }
});

app.post('/api/billing/checkout', async (req: Request, res: Response) => {
  try {
    const user = await authedOr(req);
    if (!user) return res.status(401).json({ error: 'Connexion requise pour acheter' });
    if (!stripeConfigured()) return res.status(501).json({ error: 'Paiement pas encore activé' });
    const plan = req.body?.plan === 'sub' ? 'sub' : 'pack';
    const origin = `${req.protocol}://${req.get('host')}`;
    res.json(await createCheckout(user, plan, origin));
  } catch (err) {
    if (isAccountDown(err)) return res.status(503).json({ error: 'Comptes indisponibles (Firestore/ADC non configurés)' });
    res.status(500).json({ error: err instanceof Error ? err.message : 'checkout impossible' });
  }
});

// Décompte d'un « coup de main » autour d'un handler Gemini.
// Gratuit si le serveur est hors-ligne (pas de clé) ou si les comptes sont
// indisponibles ; remboursé si l'appel LLM retombe en repli local.
function withCredit(handler: (body: unknown, res: Response) => Promise<void>) {
  return async (req: Request, res: Response) => {
    let user: AuthedUser | null = null;
    let charged = false;
    if (getLiveProvider()) {
      try {
        user = await authedOr(req);
        const verdict = await consumeCredit(user, req.ip || '0.0.0.0');
        if (!verdict.allowed) {
          res.setHeader('X-Credits-Balance', '0');
          return res.status(402).json({
            // Aucun chiffre dans ces phrases : les quotas ont déjà changé une
            // fois (mensuel → journalier) et ces textes ont menti entre-temps.
            // Le nombre exact se lit dans le solde, qui vient du serveur.
            error: verdict.reason === 'guest-quota'
              ? 'Quota découverte du jour épuisé — il revient demain, ou créez un compte gratuit pour continuer tout de suite.'
              : 'Coups de main du jour épuisés — ils reviennent demain, ou rechargez depuis la fenêtre Formules.',
            reason: verdict.reason,
          });
        }
        charged = true;
        res.setHeader('X-Credits-Balance', String(verdict.balance));
      } catch {
        /* AccountUnavailable → on laisse passer sans décompte */
      }
    }
    await handler(req.body, res);
    if (charged && res.getHeader('X-Mentor-Source') === 'fallback') {
      void refundCredit(user);
    }
  };
}

// Gemini endpoints — logic shared with the Vercel serverless functions (api/*)
app.post('/api/gemini/explain', withCredit(handleExplain));
app.post('/api/gemini/coach', withCredit(handleCoach));
app.post('/api/gemini/analyze', withCredit(handleAnalyze));
app.post('/api/gemini/tts', withCredit(handleTts));

// Start server initialization
async function setupServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AIssistant engine booted on http://localhost:${PORT}`);
  });
}

setupServer().catch((err) => {
  console.error('Server failed to initialize:', err);
});
