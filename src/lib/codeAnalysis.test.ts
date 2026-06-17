import { describe, expect, it } from 'vitest';
import { buildWordBreakdownSteps } from './codeAnalysis';

describe('buildWordBreakdownSteps', () => {
  it('anchors selected words on their real source line', () => {
    const steps = buildWordBreakdownSteps('nom', 3, {
      surroundingLine: 'def dire_bonjour(nom):',
      lineIndex: 4,
    });

    expect(steps.length).toBeGreaterThan(0);
    expect(steps.every((step) => step.line === 4)).toBe(true);
  });
});
