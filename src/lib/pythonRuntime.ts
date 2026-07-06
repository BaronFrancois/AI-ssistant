/**
 * Real Python execution via Pyodide (CPython compiled to WebAssembly).
 *
 * Replaces the former hand-rolled regex "interpreter" (mockPython.ts), which
 * produced fake output on valid Python and eroded learner trust. Pyodide is
 * loaded lazily from the CDN on first run; while it loads (or if it fails),
 * we fall back to the static diagnostics linter so the app stays useful and
 * never silently lies about output.
 */

import { diagnosePythonCode, type PythonDiagnostic } from './pythonDiagnostics';

export type { PythonDiagnostic } from './pythonDiagnostics';

export interface PythonResult {
  stdout: string[];
  stderr: string[];
  variables: Record<string, any>;
  hasError: boolean;
  exceptionType?: string;
  diagnostic?: PythonDiagnostic;
}

// Pin a specific Pyodide release so the runtime is reproducible.
const PYODIDE_VERSION = '0.27.2';
const PYODIDE_BASE = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;

declare global {
  interface Window {
    loadPyodide?: (opts: { indexURL: string }) => Promise<PyodideApi>;
  }
}

interface PyodideApi {
  runPythonAsync: (code: string, opts?: { globals?: unknown }) => Promise<unknown>;
  runPython: (code: string, opts?: { globals?: unknown }) => unknown;
  toPy: (obj: unknown) => any;
  setStdout: (opts: { batched: (s: string) => void }) => void;
  setStderr: (opts: { batched: (s: string) => void }) => void;
  FS: { writeFile: (path: string, data: string, opts?: { encoding?: string }) => void };
}

let pyodidePromise: Promise<PyodideApi> | null = null;
let pyodideInstance: PyodideApi | null = null;

/** Learner-visible loading state, so the UI can be honest about what happens. */
export type PythonLoadStatus = 'idle' | 'loading' | 'ready' | 'failed';
let loadStatus: PythonLoadStatus = 'idle';

export function getPythonStatus(): PythonLoadStatus {
  return loadStatus;
}

function injectScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof document === 'undefined') {
      reject(new Error('no document (non-browser environment)'));
      return;
    }
    if (window.loadPyodide) {
      resolve();
      return;
    }
    // A previous attempt may have left a stalled/failed tag: start clean so a
    // retry actually retries instead of waiting forever on a dead element.
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) existing.remove();
    const el = document.createElement('script');
    el.src = src;
    el.onload = () => resolve();
    el.onerror = () => {
      el.remove();
      reject(new Error(`failed to load ${src}`));
    };
    document.head.appendChild(el);
  });
}

/** Resolves the Pyodide instance, loading it lazily. Returns null on failure. */
async function getPyodide(): Promise<PyodideApi | null> {
  if (!pyodidePromise) {
    loadStatus = 'loading';
    pyodidePromise = (async () => {
      await injectScript(`${PYODIDE_BASE}pyodide.js`);
      if (!window.loadPyodide) throw new Error('loadPyodide unavailable after script load');
      const py = await window.loadPyodide({ indexURL: PYODIDE_BASE });
      pyodideInstance = py;
      loadStatus = 'ready';
      return py;
    })();
  }
  try {
    return await pyodidePromise;
  } catch {
    // Do not latch the failure: the next Run gets a fresh attempt (network may
    // be back). The learner is told explicitly instead of a silent dead end.
    loadStatus = 'failed';
    pyodidePromise = null;
    return null;
  }
}

/** True once Pyodide is fully loaded and ready to run without a wait. */
export function isPyodideReady(): boolean {
  return pyodideInstance !== null;
}

/** Kick off Pyodide loading in the background (call on app mount for warm starts). */
export function preloadPython(): void {
  void getPyodide();
}

// Read back top-level, JSON-serialisable variables for the debugger panel.
const EXTRACT_VARS_SRC = `
import json as _aiss_json
_aiss_out = {}
for _aiss_k in list(globals().keys()):
    if _aiss_k.startswith('_'):
        continue
    _aiss_v = globals()[_aiss_k]
    if callable(_aiss_v) or type(_aiss_v).__name__ == 'module':
        continue
    try:
        _aiss_json.dumps(_aiss_v)
        _aiss_out[_aiss_k] = _aiss_v
    except Exception:
        _aiss_out[_aiss_k] = repr(_aiss_v)
_aiss_json.dumps(_aiss_out)
`;

function parseExceptionType(message: string): string | undefined {
  const lines = message.trimEnd().split('\n');
  const last = lines[lines.length - 1] || '';
  const m = last.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*(?::|$)/);
  return m ? m[1] : undefined;
}

function toLines(text: string): string[] {
  if (!text) return [];
  const trimmed = text.replace(/\n+$/, '');
  return trimmed.length ? trimmed.split('\n') : [];
}

function diagnosticFallback(
  code: string,
  reason: string,
  exceptionType = 'RuntimeError'
): PythonResult {
  const diagnostic = diagnosePythonCode(code);
  if (diagnostic) {
    return {
      stdout: [],
      // Honest framing: the lint found a real problem, but the code was NOT
      // executed — never let the learner believe a fake run happened.
      stderr: [diagnostic.message, `(analyse locale — ${reason})`],
      variables: {},
      hasError: true,
      exceptionType: diagnostic.exceptionType,
      diagnostic,
    };
  }
  return {
    stdout: [],
    stderr: [reason],
    variables: {},
    hasError: true,
    exceptionType,
  };
}

/** How long a Run waits for Pyodide before telling the learner to retry. */
const RUN_WAIT_BUDGET_MS = 12000;

/**
 * Runs Python code with real CPython semantics. `files` are written to the
 * Pyodide virtual filesystem so `open(...)` works. Always resolves (never
 * throws): runtime errors are reported in the result.
 */
export async function runPython(
  code: string,
  files: Record<string, string> = {}
): Promise<PythonResult> {
  const py = await Promise.race([
    getPyodide(),
    new Promise<'timeout'>((resolve) => setTimeout(() => resolve('timeout'), RUN_WAIT_BUDGET_MS)),
  ]);
  if (py === 'timeout') {
    // Still downloading (first use is ~10-30 s on slow networks). Not a crash,
    // not the learner's fault — say so, and the load continues in background.
    return diagnosticFallback(
      code,
      "Python se prépare encore (premier chargement : jusqu'à 30 s selon la connexion). Votre code n'a pas été exécuté — recliquez sur Run dans quelques secondes.",
      'PythonEnChargement'
    );
  }
  if (!py) {
    return diagnosticFallback(
      code,
      "Interpréteur Python indisponible : le chargement a échoué (problème de connexion ?). Votre code n'a pas été exécuté. Vérifiez le réseau puis recliquez sur Run : une nouvelle tentative partira automatiquement."
    );
  }

  for (const [name, content] of Object.entries(files)) {
    try {
      py.FS.writeFile(name, content, { encoding: 'utf8' });
    } catch {
      /* non-fatal: file write best-effort */
    }
  }

  const outChunks: string[] = [];
  const errChunks: string[] = [];
  py.setStdout({ batched: (s) => outChunks.push(s) });
  py.setStderr({ batched: (s) => errChunks.push(s) });

  let hasError = false;
  let exceptionType: string | undefined;
  let variables: Record<string, any> = {};

  const ns = py.toPy({});
  try {
    await py.runPythonAsync(code, { globals: ns });
    try {
      const json = py.runPython(EXTRACT_VARS_SRC, { globals: ns }) as string;
      variables = JSON.parse(json);
    } catch {
      variables = {};
    }
  } catch (err: any) {
    hasError = true;
    const message = String(err?.message ?? err);
    exceptionType = parseExceptionType(message);
    errChunks.push(message);
  } finally {
    try {
      ns.destroy();
    } catch {
      /* already destroyed */
    }
  }

  const result: PythonResult = {
    stdout: toLines(outChunks.join('\n')),
    stderr: toLines(errChunks.join('\n')),
    variables,
    hasError,
    exceptionType,
  };

  // Attach the coaching diagnostic when our linter recognises the failure.
  if (hasError) {
    const diagnostic = diagnosePythonCode(code);
    if (diagnostic) result.diagnostic = diagnostic;
  }

  return result;
}
