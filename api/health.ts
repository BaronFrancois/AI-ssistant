import type { VercelRequest, VercelResponse } from '@vercel/node';

export default function handler(_req: VercelRequest, res: VercelResponse) {
  const provider = process.env.LLM_PROVIDER || 'gemini';
  const genericKey = process.env.LLM_API_KEY;
  const geminiKey = process.env.GEMINI_API_KEY;
  const openRouterKey = process.env.OPENROUTER_API_KEY;
  const activeKey =
    provider === 'openrouter'
      ? genericKey || openRouterKey
      : genericKey || geminiKey;

  res.json({
    status: 'ok',
    time: new Date().toISOString(),
    // Diagnostics: never expose the key itself, only its shape. No live API
    // call here: that would spend paid credits on an unauthenticated endpoint.
    llm: {
      provider,
      model:
        process.env.LLM_MODEL ||
        (provider === 'openrouter' ? process.env.OPENROUTER_MODEL : process.env.GEMINI_MODEL) ||
        (provider === 'openrouter' ? 'google/gemini-2.5-flash-lite' : 'gemini-2.5-flash'),
      key: {
        present: Boolean(activeKey),
        isPlaceholder: activeKey === 'MY_GEMINI_API_KEY',
        length: activeKey ? activeKey.length : 0,
        prefix: activeKey ? activeKey.slice(0, 4) : null,
        looksLikeGoogleKey: Boolean(activeKey && activeKey.startsWith('AIza') && activeKey.length === 39),
        looksLikeOpenRouterKey: Boolean(activeKey && activeKey.startsWith('sk-or-')),
      },
    },
    onVercel: Boolean(process.env.VERCEL),
  });
}
