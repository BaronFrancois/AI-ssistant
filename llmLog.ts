import fs from 'fs';
import path from 'path';

export type LlmLogEndpoint = 'explain' | 'coach' | 'analyze';
export type LlmLogSource = 'gemini' | 'offline' | 'fallback';

export interface LlmLogEntry {
  id: string;
  at: string;
  endpoint: LlmLogEndpoint;
  source: LlmLogSource;
  userQuestion?: string;
  concept?: string;
  level?: number;
  mode?: string;
  output: string;
  error?: string;
}

// On Vercel the project filesystem is read-only; only /tmp is writable
// (and ephemeral per-instance). Locally we keep logs under the project dir.
const LOG_BASE = process.env.VERCEL ? '/tmp' : process.cwd();
const LOG_DIR = path.join(LOG_BASE, 'logs');
const JSONL_PATH = path.join(LOG_DIR, 'llm-exchanges.jsonl');
const LATEST_MD_PATH = path.join(LOG_DIR, 'llm-latest.md');
const MAX_MD_ENTRIES = 20;

export function isLlmLogEnabled(): boolean {
  return process.env.LLM_LOG !== '0';
}

function truncate(text: string | undefined, max: number): string {
  if (!text) return '—';
  const t = text.replace(/\s+/g, ' ').trim();
  return t.length <= max ? t : `${t.slice(0, max)}…`;
}

function readAllEntries(): LlmLogEntry[] {
  try {
    if (!fs.existsSync(JSONL_PATH)) return [];
    return fs
      .readFileSync(JSONL_PATH, 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line) as LlmLogEntry);
  } catch {
    return [];
  }
}

function writeLatestMarkdown(entries: LlmLogEntry[]) {
  const recent = entries.slice(-MAX_MD_ENTRIES).reverse();
  const blocks = recent
    .map(
      (e) => `## ${e.at} · \`${e.endpoint}\` (${e.source})

**Question / contexte :** ${truncate(e.userQuestion, 280)}

${e.concept ? `**Concept :** ${e.concept}  \n` : ''}${e.level != null ? `**Niveau :** ${e.level}  \n` : ''}${e.mode ? `**Mode :** ${e.mode}  \n` : ''}${e.error ? `**Erreur :** ${truncate(e.error, 120)}  \n` : ''}
**Réponse LLM :**

\`\`\`markdown
${e.output.trim()}
\`\`\`

---`
    )
    .join('\n\n');

  const md = `# Journal LLM — AIssistant

> Fichier mis à jour automatiquement à chaque réponse du mentor.  
> **Pour échanger avec Cursor :** ouvrez ou citez \`logs/llm-latest.md\` dans le chat.

${blocks || '_Aucun échange enregistré pour le moment._'}
`;

  fs.writeFileSync(LATEST_MD_PATH, md, 'utf8');
}

export function appendLlmLog(
  entry: Omit<LlmLogEntry, 'id' | 'at'>
): LlmLogEntry | null {
  if (!isLlmLogEnabled()) return null;

  const full: LlmLogEntry = {
    id: `llm-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    at: new Date().toISOString(),
    ...entry,
  };

  // Logging is non-critical: never let a filesystem failure (e.g. read-only
  // serverless FS) break a request. Swallow and return the entry anyway.
  try {
    fs.mkdirSync(LOG_DIR, { recursive: true });
    fs.appendFileSync(JSONL_PATH, `${JSON.stringify(full)}\n`, 'utf8');

    const all = readAllEntries();
    if (all.length > 500) {
      const trimmed = all.slice(-500);
      fs.writeFileSync(JSONL_PATH, trimmed.map((e) => JSON.stringify(e)).join('\n') + '\n', 'utf8');
      writeLatestMarkdown(trimmed);
    } else {
      writeLatestMarkdown(all);
    }
  } catch (err) {
    console.warn('[llmLog] write skipped:', (err as Error)?.message);
  }

  return full;
}

export function getRecentLlmLogs(limit = 15): LlmLogEntry[] {
  const all = readAllEntries();
  return all.slice(-limit).reverse();
}

export function getLatestLlmMarkdown(): string {
  try {
    if (!fs.existsSync(LATEST_MD_PATH)) {
      return '# Journal LLM\n\n_Aucun échange enregistré._\n';
    }
    return fs.readFileSync(LATEST_MD_PATH, 'utf8');
  } catch {
    return '# Journal LLM\n\n_Aucun échange enregistré._\n';
  }
}
