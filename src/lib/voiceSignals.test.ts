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

  it('detects disorientation even without a Python term or frustration word', () => {
    const signal = detectPassiveVoiceSignal('je ne sais pas quoi faire la');
    expect(signal?.label).toBe("Besoin d'aide");
    expect(signal?.kind).toBe('help');
    expect(signal?.confidence).toBe('high');
  });

  it('detects a plea for help', () => {
    expect(detectPassiveVoiceSignal('aide moi je suis perdu')?.kind).toBe('help');
    expect(detectPassiveVoiceSignal('par ou commencer du coup')?.kind).toBe('help');
  });

  it('detects "par quoi commencer" variants', () => {
    expect(detectPassiveVoiceSignal('je ne sais pas par quoi commencer')?.kind).toBe('help');
    expect(detectPassiveVoiceSignal('je commence par quoi la')?.kind).toBe('help');
  });

  it('treats vague confusion as a help signal but keeps anchored confusion as a blocker', () => {
    expect(detectPassiveVoiceSignal('la je comprends pas du tout')?.kind).toBe('help');
    expect(detectPassiveVoiceSignal('je comprends rien au return pourquoi ca marche pas')?.kind).toBe(
      'blocker'
    );
  });
});

describe('buildPassiveSignalPrompt', () => {
  it('forces diagnostic mode instead of chat mode', () => {
    const signal = detectPassiveVoiceSignal('je suis bloque sur la fonction')!;
    const prompt = buildPassiveSignalPrompt(signal);
    expect(prompt).toContain('Mode ecoute passive');
    expect(prompt).toContain('Ne fais pas de conversation');
  });

  it('asks for several concrete unblocking actions when the learner is lost', () => {
    const signal = detectPassiveVoiceSignal('je ne sais pas quoi faire')!;
    const prompt = buildPassiveSignalPrompt(signal);
    expect(signal.kind).toBe('help');
    expect(prompt).toContain('ecoute active');
    expect(prompt).toMatch(/2 a 3 actions/);
  });
});
