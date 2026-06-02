/** Arbre de compétences Python — poids global et lien aux étapes du parcours. */

export type HelpLevel = 'solo' | 'guided' | 'heavy';

/** Crédit maîtrise selon l'autonomie (100 % = sans aide). */
export const HELP_CREDIT: Record<HelpLevel, number> = {
  solo: 1,
  guided: 0.75,
  heavy: 0.5,
};

export interface SkillModule {
  id: string;
  title: string;
  description: string;
  /** Part du total 100 % si le module est validé entièrement en solo. */
  weight: number;
  stepIds: string[];
  conceptIds: string[];
  /** Prérequis suggérés (non bloquants). */
  prerequisites?: string[];
  lessons: string[];
}

export const PYTHON_SKILL_MODULES: SkillModule[] = [
  {
    id: 'variables',
    title: 'Variables & f-strings',
    description: 'Affectation, types de base et interpolation dans les chaînes.',
    weight: 15,
    stepIds: ['understand-fstring'],
    conceptIds: ['variables'],
    lessons: ['Lire une f-string', 'Injecter {nom}', 'Types str / int'],
  },
  {
    id: 'functions',
    title: 'Fonctions & flux',
    description: "def, appels, return et ordre d'exécution.",
    weight: 40,
    stepIds: ['read-greeting', 'adapt-greeting', 'new-function'],
    conceptIds: ['functions'],
    prerequisites: ['variables'],
    lessons: ['Survol & flux', 'Adapter un appel', 'Créer dire_au_revoir'],
  },
  {
    id: 'exceptions',
    title: 'Erreurs & résilience',
    description: 'Lire une traceback et réagir sans paniquer.',
    weight: 20,
    stepIds: ['trigger-error'],
    conceptIds: ['exceptions'],
    prerequisites: ['functions'],
    lessons: ['Observer une erreur', 'Mentor sur erreur', 'try / except (à venir)'],
  },
  {
    id: 'loops',
    title: 'Boucles & logique',
    description: 'for / while — parcours à venir.',
    weight: 10,
    stepIds: [],
    conceptIds: ['loops'],
    prerequisites: ['variables'],
    lessons: ['Boucle for', 'Compteurs', 'Arrêt contrôlé'],
  },
  {
    id: 'pandas',
    title: 'Données (Pandas)',
    description: 'Lecture CSV et nettoyage — parcours avancé.',
    weight: 15,
    stepIds: [],
    conceptIds: ['pandas'],
    prerequisites: ['functions', 'exceptions'],
    lessons: ['read_csv', 'dropna', 'Filtrer un DataFrame'],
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

/** Points crédités pour un module (0 … module.weight). */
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

/** Maîtrise globale sur 100 % (crédit partiel si aide utilisée). */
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
