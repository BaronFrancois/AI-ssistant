export type PassiveVoiceSignalKind = 'help' | 'blocker' | 'question' | 'technical';

export interface PassiveVoiceSignal {
  label: string;
  transcript: string;
  summary: string;
  confidence: 'medium' | 'high';
  kind: PassiveVoiceSignalKind;
}

const PYTHON_TERMS = [
  'appel',
  'argument',
  'boucle',
  'classe',
  'def',
  'erreur',
  'fonction',
  'import',
  'ligne',
  'none',
  'parametre',
  'print',
  'return',
  'terminal',
  'variable',
];

const FRUSTRATION_TERMS = [
  'bloque',
  'bug',
  'comprends pas',
  'comprends rien',
  'erreur',
  'galere',
  'impossible',
  'marche pas',
  'perdu',
  'saoule',
];

const QUESTION_TERMS = [
  'a quoi',
  'comment',
  'c est quoi',
  'ou est',
  'pourquoi',
  'que faire',
  'quoi faire',
];

// Désorientation / appel à l'aide : l'élève ne sait pas quoi faire ensuite.
// Aucun terme Python ni verbe d'action n'est requis — c'est précisément le cas
// où l'écoute active doit réagir et proposer des pistes.
const DISORIENTATION_TERMS = [
  'sais pas quoi faire',
  'sais pas comment faire',
  'sais pas par ou',
  'sais pas par quoi',
  'par ou commencer',
  'par ou je commence',
  'par quoi commencer',
  'par quoi je commence',
  'commencer par quoi',
  'commence par quoi',
  'je suis perdu',
  'suis perdu',
  'je sais plus',
  'je fais quoi',
  'comment je fais',
  'aide moi',
  'besoin d aide',
  'au secours',
];

const FILLER_PATTERNS = [
  /^attends?\b/,
  /^bon\b/,
  /^euh\b/,
  /^hum\b/,
  /^je reflechis\b/,
  /^laisse moi\b/,
  /^ok\b/,
];

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['\u2019]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function includesAny(text: string, terms: string[]) {
  return terms.some((term) => text.includes(term));
}

function truncate(text: string, max = 150): string {
  return text.length > max ? `${text.slice(0, max - 1).trim()}...` : text;
}

export function detectPassiveVoiceSignal(rawTranscript: string): PassiveVoiceSignal | null {
  const transcript = rawTranscript.replace(/\s+/g, ' ').trim();
  const normalized = normalize(transcript);

  if (normalized.length < 8) return null;
  if (FILLER_PATTERNS.some((pattern) => pattern.test(normalized)) && normalized.split(' ').length <= 5) {
    return null;
  }

  const hasQuestion = normalized.includes('?') || includesAny(normalized, QUESTION_TERMS);
  const hasFrustration = includesAny(normalized, FRUSTRATION_TERMS);
  const hasPythonTerm = includesAny(normalized, PYTHON_TERMS);
  const mentionsAction = /\b(j ai|je viens|j essaye|je veux|je voudrais|j arrive pas)\b/.test(normalized);
  const isDisoriented = includesAny(normalized, DISORIENTATION_TERMS);
  const isConfused = includesAny(normalized, ['comprends pas', 'comprends rien', 'pas compris', 'rien compris']);

  // Priorité haute : « je ne sais pas quoi faire », « je comprends pas »…
  // Pas besoin d'un terme technique — on veut débloquer en proposant des pistes.
  // (Une confusion ancrée sur un concept Python reste un « blocage » classique.)
  if (isDisoriented || (isConfused && !hasPythonTerm)) {
    return {
      label: "Besoin d'aide",
      transcript,
      summary: `Besoin d'aide : ${truncate(transcript)}`,
      confidence: 'high',
      kind: 'help',
    };
  }

  if (hasFrustration && (hasPythonTerm || mentionsAction || normalized.length > 24)) {
    return {
      label: 'Blocage probable',
      transcript,
      summary: `Blocage probable : ${truncate(transcript)}`,
      confidence: hasPythonTerm ? 'high' : 'medium',
      kind: 'blocker',
    };
  }

  if (hasQuestion && (hasPythonTerm || mentionsAction)) {
    return {
      label: 'Question Python',
      transcript,
      summary: `Question Python : ${truncate(transcript)}`,
      confidence: hasPythonTerm ? 'high' : 'medium',
      kind: 'question',
    };
  }

  if (hasPythonTerm && /\b(pas|pourquoi|comment|bloque|erreur)\b/.test(normalized)) {
    return {
      label: 'Point technique',
      transcript,
      summary: `Point technique : ${truncate(transcript)}`,
      confidence: 'medium',
      kind: 'technical',
    };
  }

  return null;
}

export function buildPassiveSignalPrompt(signal: PassiveVoiceSignal): string {
  if (signal.kind === 'help') {
    return `Mode vocal, ecoute active : l'eleve vient de dire a voix haute qu'il ne sait pas quoi faire. Le but est de le DEBLOQUER en proposant des actions concretes, pas de discuter.

Signal detecte : ${signal.label}
Transcription utile : "${signal.transcript}"

Regles :
- Pas d'accueil, pas de reassurance creuse, pas de conversation.
- 1 phrase maximum pour situer ou il en est (code actuel, erreur active, terminal).
- Puis propose 2 a 3 actions concretes a faire MAINTENANT, sous forme de liste cliquable. Chaque ligne : "1. **Action courte** : ce que ca fait et pourquoi commencer par la".
- Chaque action doit etre une vraie prochaine etape dans l'interface (ouvrir un fichier, lancer un mini-exercice, modifier une ligne, tester dans le bac a sable), pas un conseil vague.
- Si l'ancrage manque vraiment, pose UNE seule question de clarification au lieu d'inventer.`;
  }

  return `Mode ecoute passive : l'eleve n'a pas forcement pose une question propre. Tu dois diagnostiquer uniquement le signal utile.

Signal detecte : ${signal.label}
Transcription utile : "${signal.transcript}"

Regles :
- Ne fais pas de conversation.
- Pas d'accueil, pas de formule de reassurance.
- Reponds en 4 a 6 phrases maximum.
- Ancre-toi dans le code actuel, l'erreur active et le terminal si disponibles.
- Si l'ancrage est insuffisant, pose UNE question de clarification au lieu d'inventer.
- Donne une seule prochaine action concrete.`;
}
