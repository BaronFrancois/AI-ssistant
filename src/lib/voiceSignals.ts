export interface PassiveVoiceSignal {
  label: string;
  transcript: string;
  summary: string;
  confidence: 'medium' | 'high';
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

  if (hasFrustration && (hasPythonTerm || mentionsAction || normalized.length > 24)) {
    return {
      label: 'Blocage probable',
      transcript,
      summary: `Blocage probable : ${truncate(transcript)}`,
      confidence: hasPythonTerm ? 'high' : 'medium',
    };
  }

  if (hasQuestion && (hasPythonTerm || mentionsAction)) {
    return {
      label: 'Question Python',
      transcript,
      summary: `Question Python : ${truncate(transcript)}`,
      confidence: hasPythonTerm ? 'high' : 'medium',
    };
  }

  if (hasPythonTerm && /\b(pas|pourquoi|comment|bloque|erreur)\b/.test(normalized)) {
    return {
      label: 'Point technique',
      transcript,
      summary: `Point technique : ${truncate(transcript)}`,
      confidence: 'medium',
    };
  }

  return null;
}

export function buildPassiveSignalPrompt(signal: PassiveVoiceSignal): string {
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
