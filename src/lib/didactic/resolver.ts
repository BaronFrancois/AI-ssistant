import { DidacticLevel } from '../../types';
import { PYTHON_CONCEPTS, inferPythonFlags } from './concepts/python';
import { DidacticConcept, DidacticContext, LanguageId, LevelTexts } from './types';

const REGISTRY: Record<LanguageId, DidacticConcept[]> = {
  python: PYTHON_CONCEPTS,
  javascript: [],
  typescript: [],
};

export interface ResolveHintInput {
  language?: LanguageId;
  level: DidacticLevel;
  selection: string;
  token: string;
  tokenIndex: number;
  tokens: string[];
  surroundingLine?: string;
}

function pickLevels(concept: DidacticConcept, ctx: DidacticContext): LevelTexts {
  return typeof concept.levels === 'function' ? concept.levels(ctx) : concept.levels;
}

function genericFallback(ctx: DidacticContext): string {
  const idx = ctx.level - 1;
  if (/^\d+\.?\d*$/.test(ctx.token)) {
    return ['Un nombre — à quoi sert-il ici ?', 'Literal numérique.', 'Constante numérique (int ou float).'][idx];
  }
  if (/^["']/.test(ctx.token) || /["']$/.test(ctx.token)) {
    return [
      'Fragment de texte entre guillemets.',
      'Partie d\'une chaîne de caractères (str).',
      'Segment de chaîne : séquence de caractères délimitée par " ou \'.',
    ][idx];
  }
  return `« ${ctx.token} » : élément de code à placer dans son contexte.`;
}

export function resolveDidacticHint(input: ResolveHintInput): { text: string; conceptId?: string } {
  const language = input.language ?? 'python';
  const concepts = REGISTRY[language] ?? [];

  const partial = {
    language,
    level: input.level,
    selection: input.selection,
    token: input.token,
    tokenIndex: input.tokenIndex,
    tokens: input.tokens,
    surroundingLine: input.surroundingLine,
  };

  const flags = language === 'python' ? inferPythonFlags(partial) : [];
  const ctx: DidacticContext = { ...partial, flags };

  const match = concepts
    .filter((c) => c.matches(ctx))
    .sort((a, b) => b.priority - a.priority)[0];

  if (match) {
    const levels = pickLevels(match, ctx);
    return { text: levels[ctx.level - 1], conceptId: match.id };
  }

  return { text: genericFallback(ctx) };
}

/** Pour documentation / UI : récupérer un concept par id */
export function getConceptById(language: LanguageId, id: string): DidacticConcept | undefined {
  return REGISTRY[language]?.find((c) => c.id === id);
}
