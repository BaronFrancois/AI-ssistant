import { describe, expect, it } from 'vitest';
import { GLOBAL_OBJECTIVES, type CurriculumStep } from './objectives';
import {
  PYTHON_SKILL_MODULES,
  getGlobalMasteryPercent,
  type StepCompletionRecord,
} from './skillTree';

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

  it('exploration steps can still stay purely guided', () => {
    expect(findStep('read-greeting').verify).toBeUndefined();
    expect(findStep('trigger-error').verify).toBeUndefined();
  });

  it('keeps the Python skill tree weighted to 100%', () => {
    const total = PYTHON_SKILL_MODULES.reduce((sum, module) => sum + module.weight, 0);
    expect(total).toBe(100);
  });

  it('links every skill module to existing curriculum steps', () => {
    const stepIds = new Set(GLOBAL_OBJECTIVES.flatMap((objective) => objective.steps.map((s) => s.id)));

    for (const module of PYTHON_SKILL_MODULES) {
      expect(module.stepIds.length, `${module.id} should have local milestones`).toBeGreaterThan(0);
      for (const stepId of module.stepIds) {
        expect(stepIds.has(stepId), `${module.id} references missing step ${stepId}`).toBe(true);
      }
    }
  });

  it('keeps all curriculum steps attached to exactly one skill module', () => {
    const allStepIds = GLOBAL_OBJECTIVES.flatMap((objective) => objective.steps.map((s) => s.id));
    const referenced = PYTHON_SKILL_MODULES.flatMap((module) => module.stepIds);

    expect(new Set(referenced).size).toBe(referenced.length);
    for (const stepId of allStepIds) {
      expect(referenced.includes(stepId), `${stepId} is not attached to a module`).toBe(true);
    }
  });

  it('can reach 100% mastery when every step is completed solo', () => {
    const records: StepCompletionRecord[] = GLOBAL_OBJECTIVES.flatMap((objective) =>
      objective.steps.map((step) => ({
        stepId: step.id,
        helpLevel: 'solo',
        completedAt: 1,
      }))
    );

    expect(getGlobalMasteryPercent(records)).toBe(100);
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
    // In code but not run yet -> not validated.
    expect(verify('dire_bonjour("Alice")', '')).toBe(false);
    // Output present but code unchanged -> not validated.
    expect(verify('dire_bonjour("Developpeur")', 'alice')).toBe(false);
  });

  it('new-function requires a dire_au_revoir definition and a real call', () => {
    const verify = findStep('new-function').verify!;
    expect(verify('def dire_au_revoir(nom):\n    pass\ndire_au_revoir("Bob")', '')).toBe(true);
    expect(verify('dire_au_revoir("Bob")', '')).toBe(false);
    expect(verify('def dire_au_revoir(nom):\n    pass', '')).toBe(false);
  });
});
