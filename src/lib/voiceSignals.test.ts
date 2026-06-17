import { describe, expect, it } from 'vitest';
import { buildPassiveSignalPrompt, detectPassiveVoiceSignal } from './voiceSignals';

describe('detectPassiveVoiceSignal', () => {
  it('ignores short filler speech', () => {
    expect(detectPassiveVoiceSignal('attends je reflechis')).toBeNull();
    expect(detectPassiveVoiceSignal('ok bon')).toBeNull();
  });

  it('detects frustration attached to a Python concept', () => {
    const signal = detectPassiveVoiceSignal('je comprends rien au return pourquoi ca marche pas');
    expect(signal?.label).toBe('Blocage probable');
    expect(signal?.confidence).toBe('high');
  });

  it('detects a concrete Python question', () => {
    const signal = detectPassiveVoiceSignal('pourquoi la fonction remet Developpeur dans le terminal');
    expect(signal?.label).toBe('Question Python');
    expect(signal?.summary).toContain('fonction');
  });

  it('does not overreact to neutral progress narration', () => {
    expect(detectPassiveVoiceSignal('ok je vais tester une autre ligne')).toBeNull();
  });
});

describe('buildPassiveSignalPrompt', () => {
  it('forces diagnostic mode instead of chat mode', () => {
    const signal = detectPassiveVoiceSignal('je suis bloque sur la fonction')!;
    const prompt = buildPassiveSignalPrompt(signal);
    expect(prompt).toContain('Mode ecoute passive');
    expect(prompt).toContain('Ne fais pas de conversation');
  });
});
