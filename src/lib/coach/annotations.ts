import { MissionHelpPhase } from '../../hooks/useMissionHelp';
import { MissionEditTarget, findDireBonjourCallLine } from '../curriculum/missionHelp';

export type CoachUiTarget = 'run-script' | 'validate-mission' | 'mission-help';
export type CoachAction = 'focus-code' | 'run' | 'validate' | 'none';

export interface CoachAnnotation {
  id: string;
  kind: 'code' | 'ui';
  label: string;
  hint: string;
  action: CoachAction;
  uiTarget?: CoachUiTarget;
  codeLine?: number;
  codeHighlight?: string;
}

export interface CoachContext {
  stepId: string | null;
  phase: MissionHelpPhase;
  helpOpen: boolean;
  editTarget: MissionEditTarget | null;
  code: string;
  stdout: string;
  missionPassed: boolean;
}

export function resolveCoachAnnotations(ctx: CoachContext): CoachAnnotation[] {
  if (!ctx.helpOpen || !ctx.stepId) return [];
  if (ctx.phase !== 'guiding' && ctx.phase !== 'revealed') return [];

  switch (ctx.stepId) {
    case 'adapt-greeting':
      return resolveAdaptGreetingAnnotations(ctx);
    case 'read-greeting': {
      const line = findDireBonjourCallLine(ctx.code.split('\n'));
      if (line < 0) return [];
      return [
        {
          id: 'explore-line',
          kind: 'code',
          label: 'Double-cliquez ici',
          hint: 'Sur dire_bonjour(...) pour voir le flux',
          action: 'none',
          codeLine: line,
        },
      ];
    }
    default:
      return ctx.editTarget
        ? [
            {
              id: 'edit-spot',
              kind: 'code',
              label: 'Modifiez ici',
              hint: 'Cliquez pour placer le curseur',
              action: 'focus-code',
              codeLine: ctx.editTarget.lineIndex,
              codeHighlight: ctx.editTarget.highlightText,
            },
          ]
        : [];
  }
}

function resolveAdaptGreetingAnnotations(ctx: CoachContext): CoachAnnotation[] {
  const anns: CoachAnnotation[] = [];
  const hasAliceInCode = /["']Alice["']/i.test(ctx.code);
  const hasAliceInOutput = ctx.stdout.toLowerCase().includes('alice');

  if (ctx.editTarget && !hasAliceInCode) {
    anns.push({
      id: 'edit-alice',
      kind: 'code',
      label: '1 · Modifiez ici',
      hint: `Remplacez ${ctx.editTarget.highlightText} par ${ctx.editTarget.replacementHint}`,
      action: 'focus-code',
      codeLine: ctx.editTarget.lineIndex,
      codeHighlight: ctx.editTarget.highlightText,
    });
  }

  if (hasAliceInCode && !hasAliceInOutput) {
    anns.push({
      id: 'run-script',
      kind: 'ui',
      label: '2 · Lancez le script',
      hint: 'Cliquez sur Run Script pour exécuter votre code',
      action: 'run',
      uiTarget: 'run-script',
    });
  }

  if (hasAliceInCode && hasAliceInOutput && !ctx.missionPassed) {
    anns.push({
      id: 'validate-mission',
      kind: 'ui',
      label: '3 · Validez la mission',
      hint: 'Cliquez pour confirmer que vous avez réussi',
      action: 'validate',
      uiTarget: 'validate-mission',
    });
  }

  return anns;
}

/** Annotation la plus urgente à mettre en avant */
export function getPrimaryAnnotation(annotations: CoachAnnotation[]): CoachAnnotation | null {
  return annotations[0] ?? null;
}
