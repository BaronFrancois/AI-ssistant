import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handleCoach } from '../_lib/core.js';

export const config = { maxDuration: 60 };

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  await handleCoach(req.body, res);
}
