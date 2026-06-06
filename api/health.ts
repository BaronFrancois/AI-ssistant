import type { VercelRequest, VercelResponse } from '@vercel/node';
import { GoogleGenAI } from '@google/genai';

export const config = { maxDuration: 30 };

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const key = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

  const base = {
    status: 'ok',
    time: new Date().toISOString(),
    // Diagnostics — never expose the key itself, only its shape.
    geminiKey: {
      present: Boolean(key),
      isPlaceholder: key === 'MY_GEMINI_API_KEY',
      length: key ? key.length : 0,
      // First 4 chars only — a valid Google AI Studio key starts with "AIza".
      prefix: key ? key.slice(0, 4) : null,
      looksLikeGoogleKey: Boolean(key && key.startsWith('AIza') && key.length === 39),
    },
    model,
    onVercel: Boolean(process.env.VERCEL),
  };

  // Live round-trip to Gemini, only when explicitly asked (?test=1) so normal
  // health checks stay free. Surfaces the real Google error if the call fails.
  if (req.query.test && key && key !== 'MY_GEMINI_API_KEY') {
    try {
      const ai = new GoogleGenAI({ apiKey: key });
      const r = await ai.models.generateContent({ model, contents: 'ping' });
      res.json({ ...base, geminiTest: { ok: true, text: (r.text || '').slice(0, 80) } });
      return;
    } catch (err: any) {
      res.json({
        ...base,
        geminiTest: {
          ok: false,
          name: err?.name,
          status: err?.status ?? err?.code,
          message: err?.message || String(err),
        },
      });
      return;
    }
  }

  res.json(base);
}
