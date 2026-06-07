import { describe, expect, it } from 'vitest';
import { computeLearningHint } from './editorLearningHint';

describe('computeLearningHint', () => {
  it('suggests a function signature after "def "', () => {
    expect(computeLearningHint('def ')?.type).toBe('declaration');
  });

  it('suggests an iterable after "for "', () => {
    expect(computeLearningHint('    for ')?.type).toBe('loop');
  });

  it('suggests closing print(', () => {
    expect(computeLearningHint('print(')?.type).toBe('function');
  });

  it('suggests a value after a trailing =', () => {
    expect(computeLearningHint('x =')?.type).toBe('assignment');
  });

  it('returns null for an ordinary complete line', () => {
    expect(computeLearningHint('x = 1')).toBeNull();
  });
});
