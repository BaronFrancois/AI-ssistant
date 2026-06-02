import { DidacticLevel } from '../../types';

/** Langages supportés (extensible) */
export type LanguageId = 'python' | 'javascript' | 'typescript';

export type DidacticFlag =
  | 'f-string'
  | 'inside-string'
  | 'function-def'
  | 'function-call'
  | 'assignment'
  | 'interpolation';

export interface DidacticContext {
  language: LanguageId;
  level: DidacticLevel;
  /** Texte sélectionné par l'utilisateur */
  selection: string;
  /** Token courant dans la décomposition */
  token: string;
  tokenIndex: number;
  tokens: string[];
  /** Ligne entière où se trouve la sélection (contexte) */
  surroundingLine?: string;
  flags: DidacticFlag[];
}

export type LevelTexts = [string, string, string];

export interface DidacticConcept {
  /** Identifiant stable, ex. python.fstring.interpolation */
  id: string;
  language: LanguageId;
  /** Étiquettes transverses (réutilisables entre langages) */
  tags: string[];
  /** Concepts liés (ids) pour enchaînement pédagogique */
  relatedIds?: string[];
  /** Priorité de matching (plus élevé = plus spécifique) */
  priority: number;
  matches: (ctx: DidacticContext) => boolean;
  levels: LevelTexts | ((ctx: DidacticContext) => LevelTexts);
}
