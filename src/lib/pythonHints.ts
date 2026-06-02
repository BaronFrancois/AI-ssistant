import { DidacticLevel } from '../types';
import { resolveDidacticHint } from './didactic/resolver';

export function extractTokenAt(line: string, charIndex: number): string | null {
  if (!line.trim() || line.trim().startsWith('#')) return null;

  const tokens: { word: string; start: number; end: number }[] = [];
  const regex = /\{[^}]*\}|[a-zA-Z_]\w*|f(?=")|f(?=')|[=():]|"""|'''|f"/g;
  let match;
  while ((match = regex.exec(line)) !== null) {
    tokens.push({ word: match[0], start: match.index, end: match.index + match[0].length });
  }

  for (const t of tokens) {
    if (charIndex >= t.start && charIndex < t.end) return t.word;
  }

  if (line.slice(charIndex, charIndex + 2) === 'f"' || line.slice(charIndex, charIndex + 2) === "f'") {
    return 'f';
  }

  return null;
}

export function getLocalHint(token: string, level: DidacticLevel, surroundingLine?: string): string | null {
  const { text } = resolveDidacticHint({
    level,
    selection: token,
    token,
    tokenIndex: 0,
    tokens: [token],
    surroundingLine,
  });
  return text;
}

export function isHintableLine(line: string): boolean {
  const t = line.trim();
  return t.length > 0 && !t.startsWith('#');
}
