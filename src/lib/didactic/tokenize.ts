/**
 * Tokenise une sélection pour le mode « mot à mot ».
 * Priorise les unités sémantiques ({var}, f"...", identifiants…).
 */
export function tokenizeForBreakdown(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  const tokens: string[] = [];
  const regex =
    /\{[^}]*\}|f"(?:[^"\\]|\\.)*"|f'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|[a-zA-Z_]\w*|\d+\.?\d*|[^\w\s]/g;

  let m;
  while ((m = regex.exec(trimmed)) !== null) {
    const t = m[0];
    if (t.trim()) tokens.push(t);
  }

  return tokens;
}
