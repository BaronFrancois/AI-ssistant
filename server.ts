import express, { Request, Response } from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';
import { handleExplain, handleCoach, handleAnalyze, handleTts } from './api/_lib/core.ts';
import { getLatestLlmMarkdown, getRecentLlmLogs, llmLogStatus } from './llmLog.ts';

dotenv.config();

const app = express();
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
