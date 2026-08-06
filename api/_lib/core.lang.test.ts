import { describe, it, expect } from 'vitest';
import { resolveLang, langRule, langRuleForJson, getInstructionForLevel } from './core';

describe('resolveLang', () => {
  it('accepte les trois langues de l\'interface', () => {
    expect(resolveLang('fr')).toBe('fr');
    expect(resolveLang('en')).toBe('en');
    expect(resolveLang('es')).toBe('es');
  });

  it('tolère la casse et les variantes régionales', () => {
    expect(resolveLang('EN')).toBe('en');
    expect(resolveLang('es-ES')).toBe('es');
    expect(resolveLang('en-US')).toBe('en');
    expect(resolveLang('  FR  ')).toBe('fr');
  });

  it('retombe sur le français pour tout le reste', () => {
    // Sans cette valeur par défaut, un client qui n'envoie pas la langue
    // ferait répondre le mentor dans une langue arbitraire.
    expect(resolveLang(undefined)).toBe('fr');
    expect(resolveLang(null)).toBe('fr');
    expect(resolveLang('')).toBe('fr');
    expect(resolveLang('de')).toBe('fr');
    expect(resolveLang(42)).toBe('fr');
    expect(resolveLang({})).toBe('fr');
  });
});

describe('langRule', () => {
  it('formule la consigne dans la langue cible', () => {
    // Une consigne « réponds en anglais » écrite en français est nettement
    // moins bien suivie par les modèles qu'une consigne écrite en anglais.
    expect(langRule('en')).toMatch(/Reply in English/);
    expect(langRule('es')).toMatch(/Responde en español/);
    expect(langRule('fr')).toMatch(/Reponds en francais/);
  });

  it('couvre le cas où l\'élève écrit dans une autre langue', () => {
    for (const l of ['fr', 'en', 'es'] as const) {
      expect(langRule(l).length).toBeGreaterThan(40);
    }
  });
});

describe('langRuleForJson', () => {
  it('cible les champs de texte et protège les clés', () => {
    expect(langRuleForJson('en')).toMatch(/English/);
    expect(langRuleForJson('es')).toMatch(/español/);
    expect(langRuleForJson('fr')).toMatch(/français/);
    for (const l of ['fr', 'en', 'es'] as const) {
      expect(langRuleForJson(l)).toMatch(/Keys stay in English/);
    }
  });
});

describe('getInstructionForLevel', () => {
  it('adapte la langue d\'explication du niveau 3', () => {
    expect(getInstructionForLevel(3, 'en')).toMatch(/in simple English/);
    expect(getInstructionForLevel(3, 'es')).toMatch(/in simple español/);
    expect(getInstructionForLevel(3, 'fr')).toMatch(/in simple français/);
  });

  it('reste en français si la langue n\'est pas précisée', () => {
    expect(getInstructionForLevel(3)).toMatch(/in simple français/);
  });

  it('laisse les niveaux 1 et 2 inchangés', () => {
    // Ces niveaux ne nomment aucune langue : la directive globale suffit.
    expect(getInstructionForLevel(1, 'en')).toBe(getInstructionForLevel(1, 'es'));
    expect(getInstructionForLevel(2, 'en')).toBe(getInstructionForLevel(2, 'fr'));
  });
});
