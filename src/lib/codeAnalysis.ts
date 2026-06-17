import { CodeScanResult, DidacticLevel, FlowStep, FlowTraceResult } from '../types';
import { tokenizeForBreakdown } from './didactic/tokenize';
import { resolveDidacticHint } from './didactic/resolver';

export function parseJsonResponse<T>(text: string): T | null {
  try {
    const clean = text.replace(/```json/g, '').replace(/```/g, '').trim();
    return JSON.parse(clean) as T;
  } catch {
    return null;
  }
}

export function getLineSummary(scan: CodeScanResult | null, lineIndex: number): string | null {
  if (!scan?.lineSummaries) return null;
  return scan.lineSummaries[String(lineIndex)] ?? null;
}

export function lineFromOffset(code: string, offset: number): number {
  return code.substring(0, offset).split('\n').length - 1;
}

export function selectionLabel(code: string, start: number, end: number): string {
  const text = code.substring(start, end).trim();
  return text.length > 60 ? text.slice(0, 57) + '…' : text;
}

export function scanCacheKey(code: string, level: DidacticLevel): string {
  return `${level}\0${code}`;
}

/** Analyse locale instantanée — pas d'appel réseau */
export function localScanCode(code: string): CodeScanResult {
  const lines = code.split('\n');
  const lineSummaries: Record<string, string> = {};

  lines.forEach((line, i) => {
    const t = line.trim();
    if (!t || t.startsWith('#')) return;

    if (t.startsWith('def ')) {
      const fn = t.match(/def\s+(\w+)/)?.[1];
      lineSummaries[String(i)] = fn
        ? `Déclare la fonction « ${fn} » (bloc réutilisable).`
        : 'Déclare une fonction réutilisable.';
    } else if (t.startsWith('"""') || t.startsWith("'''")) {
      lineSummaries[String(i)] = 'Documentation (docstring) : objectif du fichier ou de la fonction.';
    } else if (/f["']/.test(t) && t.includes('=')) {
      lineSummaries[String(i)] = 'Construit un texte avec une f-string en injectant des variables.';
    } else if (t.startsWith('print(')) {
      lineSummaries[String(i)] = 'Affiche une valeur dans le terminal.';
    } else if (t.startsWith('return ')) {
      lineSummaries[String(i)] = 'Renvoie une valeur à l\'appelant (utile pour réutiliser le résultat).';
    } else if (/^\w+\s*\(/.test(t) && !t.startsWith('def')) {
      const call = t.match(/^(\w+)\s*\(/)?.[1];
      lineSummaries[String(i)] = call
        ? `Appelle la fonction « ${call} » et lance son exécution.`
        : 'Appelle une fonction avec des arguments.';
    } else if (t.includes('=') && !t.startsWith('if ') && !t.startsWith('elif ')) {
      lineSummaries[String(i)] = 'Stocke une valeur ou le résultat d\'une expression dans une variable.';
    } else if (t.startsWith('if ') || t.startsWith('elif ')) {
      lineSummaries[String(i)] = 'Teste une condition pour décider quoi exécuter.';
    } else if (t.startsWith('for ') || t.startsWith('while ')) {
      lineSummaries[String(i)] = 'Répète du code (boucle).';
    } else if (t.startsWith('import ') || t.startsWith('from ')) {
      lineSummaries[String(i)] = 'Importe une bibliothèque Python.';
    } else {
      lineSummaries[String(i)] = 'Instruction exécutée dans l\'ordre du script.';
    }
  });

  return { segments: [], lineSummaries };
}

/** Découpe une sélection en étapes « mot à mot » avec explications contextuelles */
export function buildWordBreakdownSteps(
  selection: string,
  level: DidacticLevel,
  options?: { surroundingLine?: string; lineIndex?: number }
): FlowStep[] {
  const trimmed = selection.trim();
  if (!trimmed) return [];

  const tokens = tokenizeForBreakdown(trimmed);

  if (tokens.length === 0) {
    return [{ line: options?.lineIndex ?? 0, title: 'Sélection', explanation: trimmed }];
  }

  return tokens.map((token, i) => {
    const { text, conceptId } = resolveDidacticHint({
      level,
      selection: trimmed,
      token,
      tokenIndex: i,
      tokens,
      surroundingLine: options?.surroundingLine,
    });

    return {
      line: options?.lineIndex ?? 0,
      token,
      title: `${i + 1}/${tokens.length} · ${token}`,
      explanation: text,
      conceptId,
    };
  });
}

export async function scanCode(
  code: string,
  level: DidacticLevel,
  signal?: AbortSignal
): Promise<CodeScanResult | null> {
  if (!code.trim()) return null;

  const res = await fetch('/api/gemini/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, level, mode: 'scan' }),
    signal,
  });

  const data = await res.json();
  if (data.error) return null;
  if (data.result) return data.result as CodeScanResult;
  if (data.text) return parseJsonResponse<CodeScanResult>(data.text);
  return null;
}

export async function traceFlow(
  code: string,
  level: DidacticLevel,
  opts: {
    lineIndex?: number;
    selection?: string;
    selectionStartLine?: number;
    selectionEndLine?: number;
  },
  signal?: AbortSignal
): Promise<FlowTraceResult | null> {
  const res = await fetch('/api/gemini/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, level, mode: 'flow', ...opts }),
    signal,
  });

  const data = await res.json();
  if (data.error) return null;
  if (data.result) return data.result as FlowTraceResult;
  if (data.text) return parseJsonResponse<FlowTraceResult>(data.text);
  return null;
}

/** Flux local de secours pour dire_bonjour (demo offline) */
export function offlineFlowFallback(code: string, lineIndex: number): FlowTraceResult | null {
  const line = code.split('\n')[lineIndex]?.trim() ?? '';
  if (!line.includes('dire_bonjour')) return null;

  return {
    global_flow: 'Le programme appelle dire_bonjour, exécute le corps de la fonction, affiche le message, puis renvoie la chaîne.',
    steps: [
      {
        line: lineIndex,
        token: 'dire_bonjour',
        title: '1 · Appel',
        explanation: 'Python exécute cette ligne et appelle la fonction dire_bonjour avec l’argument "Développeur".',
      },
      {
        line: code.split('\n').findIndex((l) => l.trim().startsWith('def dire_bonjour')),
        token: 'nom',
        title: '2 · Paramètre',
        explanation: 'La fonction reçoit la valeur dans le paramètre nom (ici "Développeur").',
      },
      {
        line: code.split('\n').findIndex((l) => l.includes('message = f')),
        token: 'message',
        title: '3 · f-string',
        explanation: 'Une f-string construit le texte en injectant la variable nom dans la phrase.',
      },
      {
        line: code.split('\n').findIndex((l) => l.trim().startsWith('print(')),
        token: 'print',
        title: '4 · Affichage',
        explanation: 'print(message) envoie le texte complet vers le terminal.',
      },
      {
        line: code.split('\n').findIndex((l) => l.trim().startsWith('return ')),
        token: 'return',
        title: '5 · Retour',
        explanation: 'return renvoie message à l’appelant — utile si on veut réutiliser la valeur plus tard (variable, autre fonction).',
      },
    ].filter((s) => s.line >= 0),
  };
}
