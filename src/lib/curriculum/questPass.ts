import { DidacticLevel } from '../../types';

export interface QuestTier {
  level: number;
  xp: number;
  badge: string;
  title: string;
  unlock: string;
}

/** Paliers « battle pass » — récompenses visuelles et types de missions débloqués. */
export const QUEST_TIERS: QuestTier[] = [
  { level: 1, xp: 0, badge: '🌱', title: 'Découverte', unlock: 'Missions lecture' },
  { level: 2, xp: 100, badge: '🔍', title: 'Explorateur', unlock: 'Flux interactif' },
  { level: 3, xp: 250, badge: '⚡', title: 'Praticien', unlock: 'Missions d\'adaptation' },
  { level: 4, xp: 450, badge: '🎯', title: 'Stratège', unlock: 'Quêtes dynamiques' },
  { level: 5, xp: 700, badge: '🏆', title: 'Maître', unlock: 'Parcours expert' },
];

export interface QuestPassState {
  xp: number;
  currentTier: QuestTier;
  nextTier: QuestTier | null;
  progressInTier: number;
  seasonLabel: string;
}

export function getQuestPassState(
  completedStepIds: string[],
  didacticLevel: DidacticLevel
): QuestPassState {
  const xp = completedStepIds.length * 100 + (didacticLevel - 1) * 40;

  let currentTier = QUEST_TIERS[0];
  let nextTier: QuestTier | null = QUEST_TIERS[1] ?? null;

  for (let i = QUEST_TIERS.length - 1; i >= 0; i--) {
    if (xp >= QUEST_TIERS[i].xp) {
      currentTier = QUEST_TIERS[i];
      nextTier = QUEST_TIERS[i + 1] ?? null;
      break;
    }
  }

  const tierFloor = currentTier.xp;
  const tierCeiling = nextTier?.xp ?? tierFloor + 200;
  const progressInTier =
    nextTier == null ? 100 : Math.min(100, Math.round(((xp - tierFloor) / (tierCeiling - tierFloor)) * 100));

  return {
    xp,
    currentTier,
    nextTier,
    progressInTier,
    seasonLabel: 'Saison 1 · Premiers pas',
  };
}

/** Niveau effectif pour filtrer la difficulté des étapes (battle pass + didactic). */
export function getEffectiveQuestLevel(
  completedStepIds: string[],
  didacticLevel: DidacticLevel
): DidacticLevel {
  const { currentTier } = getQuestPassState(completedStepIds, didacticLevel);
  const tierBoost = Math.min(2, Math.floor(currentTier.level / 2)) as 0 | 1 | 2;
  return Math.min(3, didacticLevel + tierBoost) as DidacticLevel;
}
