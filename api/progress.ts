import type { VercelRequest, VercelResponse } from '@vercel/node';
import { verifyBearer, loadProgress, saveProgress, isInfrastructureError } from './_lib/account.js';

/* Progression : lecture et sauvegarde. Existait dans server.ts mais aucune
 * fonction ne l'exposait en production — la progression ne survivait donc pas
 * à un rechargement chez un visiteur de l'app déployée.
 *
 * GET et POST partagent un fichier : Vercel route par chemin, pas par méthode,
 * et deux fichiers ne peuvent pas servir /api/progress. */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  try {
    const user = await verifyBearer(req.headers.authorization);
    /* Contrairement à /api/me, pas de repli invité : sans compte il n'y a nulle
     * part où ranger la progression. L'interface garde alors la sienne en
     * localStorage, ce qu'elle sait faire. */
    if (!user) {
      res.status(401).json({ error: 'Connexion requise' });
      return;
    }
    if (req.method === 'GET') {
      res.json({ progress: await loadProgress(user) });
      return;
    }
    /* `awarded` : la prime du premier jalon franchi seul, 0 les fois suivantes.
     * L'interface ne l'annonce que si elle est non nulle. */
    const awarded = await saveProgress(user, req.body?.progress);
    res.json({ ok: true, awarded });
  } catch (err) {
    if (isInfrastructureError(err)) {
      res.status(503).json({ error: 'Comptes indisponibles (Firestore/ADC non configurés)' });
      return;
    }
    res.status(500).json({
      error: req.method === 'GET' ? 'lecture progression impossible' : 'sauvegarde impossible',
    });
  }
}
