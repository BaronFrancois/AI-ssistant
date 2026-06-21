import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handleTts } from '../_lib/core.js';

// La generation audio peut depasser 10s ; on autorise jusqu'a 60s (max Hobby).
export const config = { maxDuration: 60 };

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  await handleTts(req.body, res);
}
