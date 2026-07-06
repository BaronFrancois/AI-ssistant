import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';
import { handleExplain, handleCoach, handleAnalyze, handleTts } from './api/_lib/core.ts';
import { getLatestLlmMarkdown, getRecentLlmLogs, llmLogStatus } from './llmLog.ts';

dotenv.config();

const app = express();

// UX Lab — écriture disque du bundle d'export (DEV uniquement).
// Déclaré AVANT le express.json() global (limité à 100 ko) pour utiliser son
// propre parseur 30 Mo : les PNG en base64 dépassent la limite par défaut.
app.post('/api/uxlab/export', express.json({ limit: '30mb' }), (req: Request, res: Response) => {
  if (process.env.NODE_ENV === 'production') {
    return res.status(403).json({ ok: false, error: 'dev only' });
  }
  const { id, files } = req.body ?? {};
  if (!files || typeof files !== 'object') {
    return res.status(400).json({ ok: false, error: 'files manquants' });
  }
  const slug = String(id ?? 'preset').replace(/[^a-z0-9_-]/gi, '-').slice(0, 60) || 'preset';
  const dir = path.join(process.cwd(), 'ux-exports', `preset-${slug}`);
  try {
    fs.mkdirSync(dir, { recursive: true });
    for (const [name, content] of Object.entries(files as Record<string, string>)) {
      const safe = String(name).replace(/[^a-z0-9._-]/gi, '_');
      if (typeof content === 'string' && content.startsWith('data:')) {
        const b64 = content.split(',')[1] ?? '';
        fs.writeFileSync(path.join(dir, safe), Buffer.from(b64, 'base64'));
      } else {
        fs.writeFileSync(path.join(dir, safe), String(content), 'utf8');
      }
    }
    res.json({ ok: true, path: path.relative(process.cwd(), dir) });
  } catch (err) {
    res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'écriture échouée' });
  }
});

app.use(express.json());

const PORT = 3000;

// Health + log routes
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

app.get('/api/llm-log/recent', (req: Request, res: Response) => {
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 15));
  const status = llmLogStatus();
  res.json({ entries: getRecentLlmLogs(limit), enabled: status.enabled, notice: status.notice });
});

app.get('/api/llm-log/latest', (_req: Request, res: Response) => {
  res.type('text/markdown').send(getLatestLlmMarkdown());
});

// Gemini endpoints — logic shared with the Vercel serverless functions (api/*)
app.post('/api/gemini/explain', (req: Request, res: Response) => handleExplain(req.body, res));
app.post('/api/gemini/coach', (req: Request, res: Response) => handleCoach(req.body, res));
app.post('/api/gemini/analyze', (req: Request, res: Response) => handleAnalyze(req.body, res));
app.post('/api/gemini/tts', (req: Request, res: Response) => handleTts(req.body, res));

// Start server initialization
async function setupServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AIssistant engine booted on http://localhost:${PORT}`);
  });
}

setupServer().catch((err) => {
  console.error('Server failed to initialize:', err);
});
