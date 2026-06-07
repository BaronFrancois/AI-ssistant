import { describe, expect, it } from 'vitest';
import { isPyodideReady, runPython } from './pythonRuntime';

// In the Vitest "node" environment there is no `document`, so Pyodide cannot
// load and runPython exercises its fallback path deterministically (no network).
// This guards the contract: the runtime never throws and never fabricates output.

describe('runPython fallback (Pyodide unavailable)', () => {
  it('is not ready before any successful load', () => {
    expect(isPyodideReady()).toBe(false);
  });

  it('surfaces the static diagnostic when the linter recognises the error', async () => {
    const res = await runPython('fonction_inexistante()', {});
    expect(res.hasError).toBe(true);
    expect(res.exceptionType).toBe('NameError');
    expect(res.diagnostic).toBeDefined();
    expect(res.stdout).toEqual([]);
  });

  it('reports an honest "unavailable" error for valid code it cannot run', async () => {
    const res = await runPython('print("ok")', {});
    expect(res.hasError).toBe(true);
    expect(res.exceptionType).toBe('RuntimeError');
    // Crucially: it does NOT fabricate "ok" as output.
    expect(res.stdout).toEqual([]);
    expect(res.stderr.join(' ')).toMatch(/indisponible/i);
  });

  it('always resolves (never throws) and returns the PythonResult shape', async () => {
    const res = await runPython('', {});
    expect(res).toHaveProperty('stdout');
    expect(res).toHaveProperty('stderr');
    expect(res).toHaveProperty('variables');
    expect(res).toHaveProperty('hasError');
  });
});
