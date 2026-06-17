/** Arbre de competences Python: progression globale et liens aux etapes. */

export type HelpLevel = 'solo' | 'guided' | 'heavy';

/** Credit maitrise selon l'autonomie (100 % = sans aide). */
export const HELP_CREDIT: Record<HelpLevel, number> = {
  solo: 1,
  guided: 0.75,
  heavy: 0.5,
};

export interface SkillModule {
  id: string;
  title: string;
  description: string;
  /** Part du total 100 % si le module est valide entierement en solo. */
  weight: number;
  stepIds: string[];
  conceptIds: string[];
  /** Prerequis suggeres, non bloquants. */
  prerequisites?: string[];
  lessons: string[];
}

export const PYTHON_SKILL_MODULES: SkillModule[] = [
  {
    id: 'syntax-basics',
    title: 'Syntaxe & lecture',
    description: 'Lire un fichier, reconnaitre instructions, indentation, commentaires et ordre ligne par ligne.',
    weight: 6,
    stepIds: ['read-greeting'],
    conceptIds: ['syntax-basics'],
    lessons: ['Indentation', 'Commentaires', 'Expressions', 'Ordre de lecture'],
  },
  {
    id: 'variables',
    title: 'Variables & types simples',
    description: 'Affectation, noms, str/int/float/bool, conversions et f-strings.',
    weight: 6,
    stepIds: ['understand-fstring'],
    conceptIds: ['variables'],
    prerequisites: ['syntax-basics'],
    lessons: ['Nommer une variable', 'Types simples', 'Conversions', 'f-strings'],
  },
  {
    id: 'control-flow',
    title: 'Conditions & boucles',
    description: 'if/elif/else, for, while, break/continue et raisonnement par cas.',
    weight: 7,
    stepIds: [],
    conceptIds: ['loops', 'conditions'],
    prerequisites: ['variables'],
    lessons: ['Conditions', 'Boucle for', 'Boucle while', 'Sorties de boucle'],
  },
  {
    id: 'collections',
    title: 'Collections',
    description: 'Listes, tuples, dictionnaires, sets, slicing, comprehensions et iteration.',
    weight: 7,
    stepIds: [],
    conceptIds: ['collections'],
    prerequisites: ['control-flow'],
    lessons: ['list / tuple', 'dict', 'set', 'slicing', 'comprehensions'],
  },
  {
    id: 'functions',
    title: 'Fonctions & flux',
    description: "def, parametres, appels, return, portee et ordre d'execution.",
    weight: 8,
    stepIds: ['adapt-greeting', 'new-function'],
    conceptIds: ['functions'],
    prerequisites: ['variables'],
    lessons: ['Appeler une fonction', 'Parametres', 'return', 'Portee locale'],
  },
  {
    id: 'files-errors',
    title: 'Fichiers & erreurs',
    description: 'Lire/ecrire des fichiers, interpreter une traceback et gerer les exceptions.',
    weight: 7,
    stepIds: ['trigger-error'],
    conceptIds: ['exceptions', 'files'],
    prerequisites: ['functions'],
    lessons: ['open/read/write', 'Traceback', 'try/except', 'finally', 'Erreurs metier'],
  },
  {
    id: 'oop',
    title: 'Programmation objet',
    description: 'Classes, instances, attributs, methodes, dataclasses, heritage et composition.',
    weight: 7,
    stepIds: [],
    conceptIds: ['oop'],
    prerequisites: ['functions', 'collections'],
    lessons: ['class', 'instance', 'methodes', 'dataclass', 'composition'],
  },
  {
    id: 'modules-packaging',
    title: 'Modules & packaging',
    description: 'Imports, environnements, pip, pyproject, structure de projet et dependances.',
    weight: 5,
    stepIds: [],
    conceptIds: ['modules'],
    prerequisites: ['functions'],
    lessons: ['import', 'venv', 'pip', 'pyproject.toml', 'structure package'],
  },
  {
    id: 'typing-contracts',
    title: 'Typing & contrats',
    description: 'Type hints, Optional/Union, generics, Protocol, validation et lecture des signatures.',
    weight: 5,
    stepIds: [],
    conceptIds: ['typing'],
    prerequisites: ['functions', 'collections'],
    lessons: ['annotations', 'mypy/pyright', 'Protocol', 'pydantic', 'signatures'],
  },
  {
    id: 'tests-tdd',
    title: 'Tests & TDD',
    description: 'pytest, assertions, fixtures, mocks, couverture et cycle rouge-vert-refactor.',
    weight: 8,
    stepIds: [],
    conceptIds: ['tests', 'tdd'],
    prerequisites: ['functions', 'files-errors'],
    lessons: ['assert', 'pytest', 'fixtures', 'mocks', 'coverage', 'TDD'],
  },
  {
    id: 'debug-quality',
    title: 'Debug & qualite',
    description: 'Debugger, logs, lint, formatting, refactoring, lisibilite et dette technique.',
    weight: 5,
    stepIds: [],
    conceptIds: ['debugging', 'quality'],
    prerequisites: ['tests-tdd'],
    lessons: ['breakpoints', 'logging', 'ruff', 'black', 'refactoring'],
  },
  {
    id: 'data-python',
    title: 'Data Python',
    description: 'CSV/JSON, pandas, numpy, nettoyage, groupby, visualisation et notebooks.',
    weight: 7,
    stepIds: [],
    conceptIds: ['pandas', 'data'],
    prerequisites: ['collections', 'files-errors'],
    lessons: ['csv/json', 'pandas', 'numpy', 'groupby', 'matplotlib'],
  },
  {
    id: 'web-api',
    title: 'Web & API',
    description: 'HTTP, requests, FastAPI, schemas, auth simple, erreurs API et pagination.',
    weight: 6,
    stepIds: [],
    conceptIds: ['web', 'api'],
    prerequisites: ['typing-contracts', 'files-errors'],
    lessons: ['HTTP', 'requests', 'FastAPI', 'schemas', 'auth', 'pagination'],
  },
  {
    id: 'async-python',
    title: 'Async & concurrence',
    description: 'async/await, asyncio, taches, timeouts, queues et limites de concurrence.',
    weight: 4,
    stepIds: [],
    conceptIds: ['async'],
    prerequisites: ['web-api'],
    lessons: ['async def', 'await', 'gather', 'timeout', 'queue'],
  },
  {
    id: 'databases',
    title: 'Bases de donnees',
    description: 'SQLite/Postgres, SQL, ORM, migrations, transactions et modelisation.',
    weight: 5,
    stepIds: [],
    conceptIds: ['databases'],
    prerequisites: ['web-api'],
    lessons: ['SQL', 'sqlite', 'Postgres', 'SQLAlchemy', 'migrations'],
  },
  {
    id: 'frameworks-deploy',
    title: 'Frameworks & production',
    description: 'Django, FastAPI avance, CLI, jobs, Docker, CI/CD, monitoring et securite.',
    weight: 7,
    stepIds: [],
    conceptIds: ['frameworks', 'deployment'],
    prerequisites: ['tests-tdd', 'web-api', 'databases'],
    lessons: ['Django', 'FastAPI', 'Typer', 'Docker', 'CI/CD', 'monitoring', 'securite'],
  },
];

export function getModuleForStep(stepId: string): SkillModule | undefined {
  return PYTHON_SKILL_MODULES.find((m) => m.stepIds.includes(stepId));
}

export function getModuleById(moduleId: string): SkillModule | undefined {
  return PYTHON_SKILL_MODULES.find((m) => m.id === moduleId);
}

export interface StepCompletionRecord {
  stepId: string;
  helpLevel: HelpLevel;
  completedAt: number;
}

function stepShareInModule(module: SkillModule): number {
  if (module.stepIds.length === 0) return 0;
  return module.weight / module.stepIds.length;
}

export function getModuleCreditedPoints(
  module: SkillModule,
  records: StepCompletionRecord[]
): number {
  let credited = 0;
  for (const stepId of module.stepIds) {
    const rec = records.find((r) => r.stepId === stepId);
    if (!rec) continue;
    credited += stepShareInModule(module) * HELP_CREDIT[rec.helpLevel];
  }
  return credited;
}

export function getModuleMasteryPercent(
  moduleId: string,
  records: StepCompletionRecord[]
): { credited: number; max: number; ratio: number } {
  const mod = getModuleById(moduleId);
  if (!mod || mod.stepIds.length === 0) {
    return { credited: 0, max: mod?.weight ?? 0, ratio: 0 };
  }
  const credited = getModuleCreditedPoints(mod, records);
  return {
    credited: Math.round(credited * 10) / 10,
    max: mod.weight,
    ratio: mod.weight > 0 ? credited / mod.weight : 0,
  };
}

export function getGlobalMasteryPercent(records: StepCompletionRecord[]): number {
  const total = PYTHON_SKILL_MODULES.reduce(
    (sum, mod) => sum + getModuleCreditedPoints(mod, records),
    0
  );
  return Math.round(Math.min(100, total));
}

export function inferHelpLevel(opts: {
  usedLineMentor?: boolean;
  mentorChoiceCount?: number;
  usedReveal?: boolean;
  usedCoachHint?: boolean;
}): HelpLevel {
  if (opts.usedReveal) return 'heavy';
  if (opts.usedLineMentor || (opts.mentorChoiceCount ?? 0) > 0 || opts.usedCoachHint) {
    return 'guided';
  }
  return 'solo';
}

export function isConceptMastered(
  conceptId: string,
  records: StepCompletionRecord[],
  threshold = 0.85
): boolean {
  const mod = PYTHON_SKILL_MODULES.find((m) => m.conceptIds.includes(conceptId));
  if (!mod) return false;
  const { ratio } = getModuleMasteryPercent(mod.id, records);
  return ratio >= threshold;
}
