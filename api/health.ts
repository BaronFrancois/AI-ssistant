import type { VercelRequest, VercelResponse } from '@vercel/node';

export default function handler(_req: VercelRequest, res: VercelResponse) {
  const key = process.env.GEMINI_API_KEY;
  res.json({
    status: 'ok',
    time: new Date().toISOString(),
    // Diagnostics — never expose the key itself, only its shape. No live API
    // call here: that would spend paid credits on an unauthenticated endpoint.
    geminiKey: {
      present: Boolean(key),
      isPlaceholder: key === 'MY_GEMINI_API_KEY',
      length: key ? key.length : 0,
      prefix: key ? key.slice(0, 4) : null,
      looksLikeGoogleKey: Boolean(key && key.startsWith('AIza') && key.length === 39),
    },
    model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
    onVercel: Boolean(process.env.VERCEL),
  });
}
