import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getLatestLlmMarkdown } from '../../llmLog.js';

export default function handler(_req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'text/markdown');
  res.send(getLatestLlmMarkdown());
}
