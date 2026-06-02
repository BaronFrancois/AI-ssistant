import { DidacticLevel, MasteryConcept } from '../../types';
import { CurriculumStep, GLOBAL_OBJECTIVES, GlobalObjective } from './objectives';
import { getEffectiveQuestLevel } from './questPass';
import { StepCompletionRecord, getGlobalMasteryPercent } from './skillTree';

export interface CurrentMission {
  objective: GlobalObjective;
  step: CurriculumStep;
  stepIndex: number;
  totalSteps: number;
  completed: boolean;
}

export function getCurrentMission(
  didacticLevel: DidacticLevel,
  concepts: MasteryConcept[],
  code: string,
  lastStdout: string,
  completedStepIds: string[]
): CurrentMission | null {
  const effectiveLevel = getEffectiveQuestLevel(completedStepIds, didacticLevel);

  for (const objective of GLOBAL_OBJECTIVES) {
    const relevantSteps = objective.steps.filter((s) => s.levelMin <= effectiveLevel);
    if (relevantSteps.length === 0) continue;

    for (let i = 0; i < relevantSteps.length; i++) {
      const step = relevantSteps[i];
      if (completedStepIds.includes(step.id)) continue;

      const passed = step.verify ? step.verify(code, lastStdout) : false;
      if (passed) continue;

      return {
        objective,
        step,
        stepIndex: i + 1,
        totalSteps: relevantSteps.length,
        completed: false,
      };
    }
  }

  return null;
}

export function getObjectiveProgress(
  completedStepIds: string[],
  stepProgress?: StepCompletionRecord[]
): number {
  if (stepProgress && stepProgress.length > 0) {
    return getGlobalMasteryPercent(stepProgress);
  }
  const total = GLOBAL_OBJECTIVES.reduce((n, o) => n + o.steps.length, 0);
  if (total === 0) return 100;
  return Math.round((completedStepIds.length / total) * 100);
}
