import { describe, expect, it } from 'vitest';
import { GLOBAL_OBJECTIVES, type CurriculumStep } from './objectives';

function findStep(id: string): CurriculumStep {
  for (const obj of GLOBAL_OBJECTIVES) {
    const step = obj.steps.find((s) => s.id === id);
    if (step) return step;
  }
  throw new Error(`step ${id} not found`);
}

describe('GLOBAL_OBJECTIVES structure', () => {
  it('has unique step ids across all objectives', () => {
    const ids = GLOBAL_OBJECTIVES.flatMap((o) => o.steps.map((s) => s.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('exploration steps have no local verify', () => {
    expect(findStep('read-greeting').verify).toBeUndefined();
  });
});

describe('step verify()', () => {
  it('understand-fstring accepts an f-string or {nom}', () => {
    const verify = findStep('understand-fstring').verify!;
    expect(verify('message = f"Salut {nom}"', '')).toBe(true);
    expect(verify('x = "{nom}"', '')).toBe(true);
    expect(verify('x = 1', '')).toBe(false);
  });

  it('adapt-greeting requires Alice in both code and stdout', () => {
    const verify = findStep('adapt-greeting').verify!;
    expect(verify('dire_bonjour("Alice")', 'Bonjour, Alice !')).toBe(true);
    // In code but not run yet → not validated.
    expect(verify('dire_bonjour("Alice")', '')).toBe(false);
    // Output present but code unchanged → not validated.
    expect(verify('dire_bonjour("Développeur")', 'alice')).toBe(false);
  });

  it('new-function requires a dire_au_revoir definition (and a call-like token)', () => {
    const verify = findStep('new-function').verify!;
    expect(verify('def dire_au_revoir(nom):\n    pass\ndire_au_revoir("Bob")', '')).toBe(true);
    // No definition at all → fails.
    expect(verify('dire_au_revoir("Bob")', '')).toBe(false);
    // NOTE: a def-only body currently also passes, because the def line itself
    // contains "dire_au_revoir(" — same loose-match limitation as the mentor task.
  });
});
