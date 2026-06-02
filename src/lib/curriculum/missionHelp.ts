import { CurriculumStep } from './objectives';
import { FlowStep, FlowTraceResult } from '../../types';

export type CoachMode = 'evaluate' | 'hint' | 'reveal';

export interface MissionEditTarget {
  lineIndex: number;
  /** Fragment exact à surligner dans la ligne (ex. "Développeur") */
  highlightText: string;
  /** Ce que l'élève doit écrire à la place */
  replacementHint: string;
}

/** Ligne d'appel dire_bonjour(...), pas la définition def dire_bonjour(...) */
export function findDireBonjourCallLine(lines: string[]): number {
  const quotedCall = lines.findIndex((l) => /dire_bonjour\s*\(\s*["']/.test(l));
  if (quotedCall >= 0) return quotedCall;

  return lines.findIndex(
    (l) => /dire_bonjour\s*\(/.test(l) && !/^\s*def\s+dire_bonjour/.test(l)
  );
}

export function getMissionEditTarget(code: string, stepId: string): MissionEditTarget | null {
  const lines = code.split('\n');

  switch (stepId) {
    case 'adapt-greeting': {
      const lineIndex = findDireBonjourCallLine(lines);
      if (lineIndex < 0) return null;
      const line = lines[lineIndex];
      const callMatch = line.match(/dire_bonjour\s*\(\s*(["'])([^"']+)\1/);
      if (!callMatch) return null;
      const arg = callMatch[2];
      if (arg.toLowerCase() === 'alice') return null;
      return {
        lineIndex,
        highlightText: callMatch[1] + arg + callMatch[1],
        replacementHint: `${callMatch[1]}Alice${callMatch[1]}`,
      };
    }
    default:
      return null;
  }
}

export function getMissionFlowAnchor(code: string, stepId: string): number {
  const lines = code.split('\n');
  const find = (pred: (line: string, i: number) => boolean) => lines.findIndex(pred);

  switch (stepId) {
    case 'read-greeting':
    case 'adapt-greeting': {
      const callLine = findDireBonjourCallLine(lines);
      return callLine >= 0 ? callLine : find((l) => l.trim().startsWith('def ')) ?? 0;
    }
    case 'understand-fstring':
      return find((l) => l.includes('{nom}')) ?? find((l) => l.includes('f"') || l.includes("f'")) ?? 0;
    case 'new-function':
      return find((l) => /def\s+dire_au_revoir/.test(l)) ?? find((l) => l.trim().startsWith('def ')) ?? lines.length - 1;
    default:
      return 0;
  }
}

export function formatFlowForPrompt(flow: FlowTraceResult | null): string {
  if (!flow?.steps?.length) return 'Aucun flux disponible.';
  const header = flow.global_flow ? `Vue d'ensemble : ${flow.global_flow}\n` : '';
  const steps = flow.steps
    .map((s, i) => `${i + 1}. Ligne ${s.line + 1} · ${s.title} — ${s.explanation}`)
    .join('\n');
  return header + steps;
}

export function localCoachFallback(
  mode: CoachMode,
  step: CurriculumStep,
  userIntent: string,
  flow: FlowTraceResult | null,
  hintIndex: number
): string {
  const flowStep = flow?.steps[hintIndex];

  if (mode === 'reveal') {
    switch (step.id) {
      case 'read-greeting':
        return `**Réponse**\n\nPour cette étape, parcourez le code ligne par ligne (survol), puis **double-cliquez** sur la ligne \`dire_bonjour(...)\` pour voir le flux d'exécution : appel → paramètre → f-string → print → return.\n\n${formatFlowForPrompt(flow)}`;
      case 'understand-fstring':
        return `**Réponse**\n\nSélectionnez \`{nom}\` dans la f-string. Les accolades injectent une **variable** dans le texte — ce n'est pas du texte littéral.\n\n${flowStep ? `Étape flux : ${flowStep.title} — ${flowStep.explanation}` : ''}`;
      case 'adapt-greeting':
        return `**Réponse**\n\nRemplacez \`"Développeur"\` par \`"Alice"\` dans l'appel \`dire_bonjour(...)\`, puis exécutez le script. Le terminal doit afficher « Alice ».\n\nExemple :\n\`\`\`python\ndire_bonjour("Alice")\n\`\`\``;
      case 'new-function':
        return `**Réponse**\n\nCréez une nouvelle fonction sur le modèle de \`dire_bonjour\`, puis appelez-la :\n\`\`\`python\ndef dire_au_revoir(nom):\n    print(f"Au revoir, {nom} !")\n\ndire_au_revoir("Alice")\n\`\`\``;
      default:
        return `**Réponse**\n\n${step.instruction}`;
    }
  }

  if (mode === 'hint' && flowStep) {
    return `**Indice ${hintIndex + 1}/${flow?.steps.length ?? 1}**\n\nConcentrez-vous sur **${flowStep.title}** (ligne ${flowStep.line + 1}) : ${flowStep.explanation}\n\nQue se passe-t-il à cette étape du flux ?`;
  }

  const intent = userIntent.trim().toLowerCase();
  const partial =
    step.id === 'adapt-greeting' && intent.includes('alice') ||
    step.id === 'new-function' && (intent.includes('fonction') || intent.includes('au revoir')) ||
    step.id === 'read-greeting' && (intent.includes('survol') || intent.includes('flux') || intent.includes('double'));

  if (partial) {
    return `**Bonne piste !** Vous avez l'idée générale.\n\n${flowStep ? `Suivons le flux — **${flowStep.title}** (ligne ${flowStep.line + 1}) : ${flowStep.explanation}` : step.instruction}\n\nEssayez maintenant dans l'éditeur, ou demandez un indice suivant.`;
  }

  return `**Réflexion**\n\nVotre idée : « ${userIntent.trim()} »\n\nPour « ${step.title} », l'objectif est : ${step.instruction}\n\n${flowStep ? `Commencez par le flux — **${flowStep.title}** : ${flowStep.explanation}` : 'Observez le code ligne par ligne.'}\n\nQuelle ligne du script vous semble la plus importante pour cette mission ?`;
}

export function flowStepLabel(step: FlowStep): string {
  return `L${step.line + 1} · ${step.title}`;
}
