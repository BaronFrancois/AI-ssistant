export type PresenceContext = {
  code?: string;
  error?: string | null;
  question?: string;
  concept?: string;
  mode?: 'global' | 'line' | 'selection' | 'error';
};

const FRUSTRATION_WORDS = [
  'bloque',
  'bloqué',
  'comprends rien',
  'nul',
  'marche pas',
  'galere',
  'galère',
  'perdu',
  'impossible',
  'saoule',
  'frustr',
];

function includesAny(text: string, words: string[]) {
  const lower = text.toLowerCase();
  return words.some((word) => lower.includes(word));
}

export function getMentorPresenceLine({
  code = '',
  error,
  question = '',
  concept = '',
  mode = 'global',
}: PresenceContext): string {
  const q = question.toLowerCase();
  const c = concept.toLowerCase();

  if (error || mode === 'error') {
    return "Je traduis l'erreur en prochaine action.";
  }

  if (includesAny(q, FRUSTRATION_WORDS)) {
    return 'Je garde le blocage utile et je laisse le bruit de côté.';
  }

  if (!code.trim()) {
    return 'Je cherche un premier pas très simple.';
  }

  if (mode === 'selection' || q.includes('selection') || q.includes('sélection')) {
    return 'Je découpe ce morceau sans modifier ton code.';
  }

  if (mode === 'line' || c.startsWith('ligne')) {
    return 'Je regarde cette ligne dans son contexte.';
  }

  if (q.includes('flux') || q.includes('fonction') || q.includes('return') || q.includes('appel')) {
    return 'Je suis le trajet appel, fonction, retour.';
  }

  if (q.includes('mission') || c.includes('mission')) {
    return 'Je relie ta mission à une seule action.';
  }

  return 'Je regarde ce que ton code fait vraiment.';
}
