export interface MentorQuestAction {
  label: string;
  task: string;
}

export interface MentorChoice {
  label: string;
  description: string;
  tier?: 'essential' | 'stretch' | 'bonus';
}

// Tolerant au LLM : accent optionnel (QUETES/QUÊTES), separateur --- optionnel,
// espaces/casse libres. Evite que le bloc s'affiche en texte brut quand le modele
// ecrit "QUETES" sans accent circonflexe.
const QUESTS_MARKER_RE = /\n\s*(?:-{3,}\s*\n\s*)?QU[EÊ]TES\s*:\s*\n?/i;

const BULLET = '(?:\\d+\\.|[*•\\u2022\\u2013\\u2014-])';

function parseChoiceTier(description: string): {
  tier?: MentorChoice['tier'];
  description: string;
} {
  const m = description.match(/^\((Essentiel|Approfondir|Bonus)\)\s*/i);
  if (!m) return { description };
  const map: Record<string, MentorChoice['tier']> = {
    essentiel: 'essential',
    approfondir: 'stretch',
    bonus: 'bonus',
  };
  return {
    tier: map[m[1].toLowerCase()],
    description: description.slice(m[0].length),
  };
}

function cleanMarkdown(text: string): string {
  return text
    .replace(/\\([*_`])/g, '$1')
    .replace(/\*\*/g, '')
    .replace(/`/g, '')
    .trim();
}

/** Corrige les gras markdown doublés / échappés renvoyés par le LLM. */
function normalizeChoiceLine(line: string): string {
  return line
    .replace(/\*\*\\?\*\\?\*/g, '**')
    .replace(/\*\*\*\*+/g, '**')
    .replace(/\*\*\\\*\\\*\*/g, '**')
    .replace(/\\([*_])/g, '$1');
}

function parseChoiceLine(rawLine: string): MentorChoice | null {
  const line = normalizeChoiceLine(rawLine.trim());
  if (!line) return null;

  const patterns: RegExp[] = [
    // 1. **Titre (L'option "Dialogue")** : description
    new RegExp(`^\\s*${BULLET}\\s+\\*\\*(.+?)\\*\\*\\s*[:：\\—–-]\\s*(.+)$`, 'i'),
    // 1. **Titre :** description  (deux-points dans le gras)
    new RegExp(`^\\s*${BULLET}\\s+\\*\\*(.+?)[:：]\\s*\\*\\*\\s*(.+)$`, 'i'),
    // Option A : … (sans gras)
    new RegExp(`^\\s*${BULLET}\\s+(Option\\s+[A-Z](?:\\s*\\([^)]+\\))?)\\s*[:：]\\s*(.+)$`, 'i'),
  ];

  for (const pattern of patterns) {
    const m = line.match(pattern);
    if (!m) continue;
    const label = cleanMarkdown(m[1]);
    const rawDesc = cleanMarkdown(m[2]);
    const { tier, description } = parseChoiceTier(rawDesc);
    if (label.length >= 3 && description.length >= 8) {
      return { label, description, tier };
    }
  }

  return null;
}

/** Extrait les listes numérotées / puces en boutons cliquables. */
export function extractInlineChoices(text: string): { body: string; choices: MentorChoice[] } {
  const lines = text.split(/\r?\n/);
  const choices: MentorChoice[] = [];
  const bodyLines: string[] = [];

  for (const line of lines) {
    const choice = parseChoiceLine(line);
    if (choice) {
      choices.push(choice);
      continue;
    }
    bodyLines.push(line);
  }

  return { body: bodyLines.join('\n').trimEnd(), choices };
}

/** Retire les formules d'accueil verbeuses ; garde un « Bonjour. » court au 1er message seulement. */
export function polishMentorBody(body: string, opts: { allowShortGreeting?: boolean } = {}): string {
  let text = body.trim();

  text = text.replace(
    /^(?:Bonjour|Salut|Hello)[^\n]*(?:plaisir|magnifique|aventure|ravi[e]?|accompagner|🌟|✨|⭐)[^\n]*\n+/gim,
    ''
  );
  text = text.replace(/^Tout d'abord, félicitations\s*![^\n]+\n+/i, '');
  text = text.replace(/^Félicitations\s*![^\n]*impeccable[^\n]*\n+/i, '');

  if (opts.allowShortGreeting) {
    text = text.replace(/^(?:Bonjour|Salut|Hello)[^\n]+\n+/i, '');
    if (!/^Bonjour\s*[.!]/im.test(text)) {
      text = `Bonjour.\n\n${text}`;
    }
  } else {
    text = text.replace(/^(?:Bonjour|Salut|Hello)\s*[!.,]?\s*\n+/gim, '');
    text = text.replace(/^(?:Bonjour|Salut|Hello)\s*[!.,]?\s+/i, '');
  }

  return text.replace(/\n{3,}/g, '\n\n').trim();
}

/** Sépare le corps du message, les choix inline et les micro-quêtes structurées. */
export function parseMentorMessage(
  text: string,
  opts: { allowShortGreeting?: boolean } = {}
): {
  body: string;
  choices: MentorChoice[];
  actions: MentorQuestAction[];
} {
  const markerMatch = text.match(QUESTS_MARKER_RE);
  const idx = markerMatch ? (markerMatch.index ?? -1) : -1;
  const main = idx === -1 ? text : text.slice(0, idx).trimEnd();
  const actions: MentorQuestAction[] = [];

  if (idx !== -1 && markerMatch) {
    const block = text.slice(idx + markerMatch[0].length);
    for (const line of block.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('-')) continue;
      const raw = trimmed.slice(1).trim();
      const pipe = raw.indexOf('|');
      if (pipe === -1) {
        actions.push({ label: raw.slice(0, 48), task: raw });
      } else {
        actions.push({
          label: raw.slice(0, pipe).trim(),
          task: raw.slice(pipe + 1).trim(),
        });
      }
    }
  }

  const { body, choices } = extractInlineChoices(main);
  return {
    body: polishMentorBody(body, opts),
    choices,
    actions,
  };
}

/** Masque le bloc options pendant le streaming (évite texte ↔ boutons qui clignotent). */
export function stripStreamingChoiceBlock(text: string): string {
  const lines = text.split(/\r?\n/);
  const choiceStart = /^\s*(?:\d+\.|[-*•])\s+(?:\*\*|Option\s+[A-Z])/i;
  const idx = lines.findIndex((l) => choiceStart.test(l.trim()));
  if (idx === -1) return text;
  return lines.slice(0, idx).join('\n').trimEnd();
}

export function stripStreamingMentorText(text: string): string {
  return stripStreamingChoiceBlock(stripStreamingQuestBlock(text));
}

/** Re-parse à l'affichage — ne pas écraser les choix déjà extraits. */
export function enrichAssistantMessage<
  T extends {
    text: string;
    choices?: MentorChoice[];
    actions?: MentorQuestAction[];
    allowShortGreeting?: boolean;
    parsed?: boolean;
  },
>(msg: T): T {
  if (msg.parsed || (msg.choices?.length ?? 0) > 0 || (msg.actions?.length ?? 0) > 0) {
    return msg;
  }

  const parsed = parseMentorMessage(msg.text, {
    allowShortGreeting: msg.allowShortGreeting ?? false,
  });

  if (!parsed.choices.length && !parsed.actions.length && parsed.body === msg.text) {
    return msg;
  }

  return {
    ...msg,
    text: parsed.body || msg.text,
    choices: parsed.choices,
    actions: parsed.actions,
    parsed: parsed.choices.length > 0 || parsed.actions.length > 0 ? true : msg.parsed,
  };
}

export function splitMentorContent(text: string): {
  display: string;
  actions: MentorQuestAction[];
} {
  const parsed = parseMentorMessage(text);
  return { display: parsed.body, actions: parsed.actions };
}

export function stripStreamingQuestBlock(text: string): string {
  const m = text.match(QUESTS_MARKER_RE);
  if (!m || m.index === undefined) return text;
  return text.slice(0, m.index).trimEnd();
}

export function choiceReplyText(choice: MentorChoice): string {
  const opt = choice.label.match(/\(L'option "([^"]+)"\)/i);
  if (opt) return `Option ${opt[1]}`;
  const short = /^Option\s+[A-Z]/i.test(choice.label);
  return short ? choice.label.split(':')[0].trim() : choice.label.slice(0, 48);
}
