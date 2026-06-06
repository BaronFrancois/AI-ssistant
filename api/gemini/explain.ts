import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handleExplain } from '../_lib/core.js';

// Gemini streaming can exceed the default 10s; allow up to 60s (Hobby max).
export const config = { maxDuration: 60 };

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  await handleExplain(req.body, res);
}
