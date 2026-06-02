import {
  HelpLevel,
  StepCompletionRecord,
  getModuleForStep,
  inferHelpLevel,
} from './skillTree';

const STORAGE_KEY = 'aissistant-step-progress';

export function loadStepProgress(): StepCompletionRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StepCompletionRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveStepProgress(records: StepCompletionRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    /* quota / private mode */
  }
}

export function upsertStepCompletion(
  records: StepCompletionRecord[],
  stepId: string,
  helpLevel: HelpLevel
): StepCompletionRecord[] {
  const existing = records.find((r) => r.stepId === stepId);
  const creditOrder: HelpLevel[] = ['heavy', 'guided', 'solo'];
  const better =
    !existing ||
    creditOrder.indexOf(helpLevel) > creditOrder.indexOf(existing.helpLevel);

  if (existing && !better) return records;

  const next: StepCompletionRecord = {
    stepId,
    helpLevel,
    completedAt: Date.now(),
  };
  return [...records.filter((r) => r.stepId !== stepId), next];
}

export function recordStepIfVerified(
  records: StepCompletionRecord[],
  stepId: string,
  verified: boolean,
  helpContext: Parameters<typeof inferHelpLevel>[0]
): StepCompletionRecord[] {
  if (!verified || !getModuleForStep(stepId)) return records;
  const helpLevel = inferHelpLevel(helpContext);
  return upsertStepCompletion(records, stepId, helpLevel);
}

export function stepIdsFromRecords(records: StepCompletionRecord[]): string[] {
  return records.map((r) => r.stepId);
}
