import { MissionEditTarget, findDireBonjourCallLine } from './missionHelp';

export interface TaskVerificationResult {
  intent: string;
  passed: boolean;
  partial: boolean;
  message: string;
  editTarget: MissionEditTarget | null;
  /** Étape parcours liée (si applicable). */
  linkedStepId?: string;
  needsRun: boolean;
}

function aliceEditTarget(code: string): MissionEditTarget | null {
  const lines = code.split('\n');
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

function hasAliceGreeting(code: string, stdout: string): boolean {
  return code.includes('Alice') && stdout.toLowerCase().includes('alice');
}

function hasAuRevoirFunction(code: string): boolean {
  return /def\s+dire_au_revoir/.test(code) && /dire_au_revoir\s*\(/.test(code);
}

function hasCapturedReturn(code: string): boolean {
  return /\w+\s*=\s*dire_bonjour\s*\(/.test(code);
}

export function verifyMentorTask(
  intent: string,
  code: string,
  stdout: string
): TaskVerificationResult {
  switch (intent) {
    case 'alice': {
      const passed = hasAliceGreeting(code, stdout);
      const partial = code.includes('Alice') && !passed;
      const editTarget = passed ? null : aliceEditTarget(code);
      return {
        intent,
        passed,
        partial,
        linkedStepId: 'adapt-greeting',
        needsRun: code.includes('Alice') && !stdout.toLowerCase().includes('alice'),
        editTarget,
        message: passed
          ? '**Validé ✓** — « Alice » apparaît bien dans le code et le terminal.'
          : partial
            ? '**Presque** — « Alice » est dans le code : cliquez sur **Run Script** (bouton encadré en rouge) pour confirmer.'
            : editTarget
              ? `**À modifier** — remplacez \`${editTarget.highlightText}\` par \`"Alice"\` (ligne ${editTarget.lineIndex + 1}).`
              : '**À faire** — modifiez l\'appel `dire_bonjour(...)` pour saluer « Alice ».',
      };
    }

    case 'au-revoir': {
      const passed = hasAuRevoirFunction(code);
      return {
        intent,
        passed,
        partial: /def\s+dire_au_revoir/.test(code) && !/dire_au_revoir\s*\(/.test(code),
        linkedStepId: 'new-function',
        needsRun: passed,
        editTarget: null,
        message: passed
          ? '**Validé ✓** — fonction `dire_au_revoir` définie et appelée.'
          : /def\s+dire_au_revoir/.test(code)
            ? '**Presque** — ajoutez un appel `dire_au_revoir("…")` en bas du script.'
            : '**À faire** — créez `def dire_au_revoir(nom):` puis appelez-la une fois.',
      };
    }

    case 'variable': {
      const passed = hasCapturedReturn(code);
      return {
        intent,
        passed,
        partial: false,
        linkedStepId: 'adapt-greeting',
        needsRun: passed,
        editTarget: passed ? null : aliceEditTarget(code),
        message: passed
          ? '**Validé ✓** — le retour de `dire_bonjour` est stocké dans une variable.'
          : '**À faire** — écrivez par ex. `salutation = dire_bonjour("Développeur")` à la place de l\'appel seul.',
      };
    }

    case 'print': {
      const lines = code.split('\n');
      const emptyIdx = lines.findIndex((l, i) => i > 0 && !l.trim() && lines[i - 1]?.includes('dire_bonjour'));
      const hasPrint = /print\s*\(/.test(code);
      return {
        intent,
        passed: hasPrint,
        partial: false,
        needsRun: hasPrint,
        editTarget: null,
        message: hasPrint
          ? '**Validé ✓** — un `print(...)` est présent. Run Script pour voir le résultat.'
          : '**À faire** — ajoutez une ligne `print("…")` à l\'endroit visé.',
      };
    }

    default:
      return {
        intent,
        passed: false,
        partial: false,
        needsRun: false,
        editTarget: null,
        message: '',
      };
  }
}

export function intentFromUserReply(reply: string): string | null {
  const opt = reply.match(/^option\s+(.+)$/i);
  if (!opt) return null;
  const name = opt[1].toLowerCase();
  if (/alice/.test(name)) return 'alice';
  if (/au revoir|au-revoir/.test(name)) return 'au-revoir';
  if (/variable|var/.test(name)) return 'variable';
  if (/print|afficher/.test(name)) return 'print';
  return null;
}
