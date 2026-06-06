import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getRecentLlmLogs } from '../../llmLog.js';

export default function handler(req: VercelRequest, res: VercelResponse) {
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 15));
  res.json({ entries: getRecentLlmLogs(limit) });
}
