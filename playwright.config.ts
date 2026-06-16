import { defineConfig } from '@playwright/test';

// Suite E2E « élève naïf » — scénarios S1–S5 du PLAN-UX-MENTOR.md.
// Lancer : npx playwright test (le dev server démarre tout seul si absent).
export default defineConfig({
  testDir: './e2e',
  timeout: 90_000, // le 1er Run télécharge Pyodide (CPython WASM) depuis le CDN
  retries: 0,
  use: {
    baseURL: 'http://localhost:3000',
    viewport: { width: 1440, height: 900 },
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000/api/health',
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
