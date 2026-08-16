import type { VercelRequest, VercelResponse } from '@vercel/node';
import { verifyBearer, getProfile, guestStatus, isInfrastructureError } from './_lib/account.js';

/* Profil et crédits. Existait dans server.ts (Express, local) mais aucune
 * fonction ne l'exposait en production : l'interface recevait un 404 et
 * retombait sur les chiffres de la maquette. Même corps que la route Express —
 * une seule logique, dans account.ts.
 *
 * L'IP vient de `x-forwarded-for` : derrière le proxy Vercel, l'adresse de la
 * connexion est celle du proxy, et tous les visiteurs partageraient le même
 * quota invité. Le premier maillon de la liste est le client. */
const ipDe = (req: VercelRequest): string => {
  const brut = req.headers['x-forwarded-for'];
  const chaine = Array.isArray(brut) ? brut[0] : brut;
  return (chaine || '').split(',')[0].trim() || '0.0.0.0';
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  try {
    const user = await verifyBearer(req.headers.authorization);
    /* Invité : on répond avec le quota RÉEL du jour plutôt qu'un 401. Un refus
     * ici laisserait l'interface afficher la valeur de maquette jusqu'à la
     * première réponse du mentor — le visiteur croirait avoir plus de coups de
     * main qu'il n'en a. Lecture seule : rien n'est décompté. */
    if (!user) {
      res.json(await guestStatus(ipDe(req)));
      return;
    }
    res.json(await getProfile(user));
  } catch (err) {
    /* Firestore absent ou mal configuré : 503 « indisponible », jamais 500.
     * La distinction est celle de server.ts, et l'interface sait la lire. */
    if (isInfrastructureError(err)) {
      res.status(503).json({ error: 'Comptes indisponibles (Firestore/ADC non configurés)' });
      return;
    }
    res.status(500).json({ error: err instanceof Error ? err.message : 'profil indisponible' });
  }
}
