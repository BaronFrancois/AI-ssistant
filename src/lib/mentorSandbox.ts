import { findDireBonjourCallLine } from './curriculum/missionHelp';
import { runPython, type PythonResult } from './pythonRuntime';

/** Extrait les blocs `def` du fichier pour exécuter un snippet isolé. */
export function extractDefinitions(code: string): string {
  const lines = code.split('\n');
  const blocks: string[] = [];
  let i = 0;

  while (i < lines.length) {
    if (!/^\s*def\s/.test(lines[i])) {
      i++;
      continue;
    }
    const start = i;
    i++;
    while (i < lines.length) {
      const line = lines[i];
      if (line.trim() === '') {
        i++;
        continue;
      }
      if (/^\s*def\s/.test(line) && !line.startsWith(' ') && !line.startsWith('\t')) break;
      if (!line.startsWith(' ') && !line.startsWith('\t') && line.trim() !== '') break;
      i++;
    }
    blocks.push(lines.slice(start, i).join('\n').trimEnd());
  }

  return blocks.filter(Boolean).join('\n\n');
}

export function buildSandboxExecutable(mainCode: string, snippet: string): string {
  const defs = extractDefinitions(mainCode);
  const body = snippet.trim();
  if (!defs) return body;
  if (!body) return defs;
  return `${defs}\n\n${body}`;
}

export function runSandboxSnippet(mainCode: string, snippet: string): Promise<PythonResult> {
  const executable = buildSandboxExecutable(mainCode, snippet);
  return runPython(executable, { 'main.py': mainCode });
}

export function mergeSnippetIntoFile(fileCode: string, snippet: string, lineIndex?: number): string {
  const lines = fileCode.split('\n');
  const trimmed = snippet.trim();
  if (!trimmed) return fileCode;

  if (lineIndex != null && lineIndex >= 0 && lineIndex < lines.length) {
    const targetEmpty = !lines[lineIndex].trim();
    if (targetEmpty) {
      lines[lineIndex] = trimmed;
      return lines.join('\n');
    }
  }

  if (/dire_bonjour\s*\(/.test(trimmed)) {
    const callLine = findDireBonjourCallLine(lines);
    if (callLine >= 0) {
      lines[callLine] = trimmed;
      return lines.join('\n');
    }
  }

  const lastNonEmpty = lines.reduce((acc, l, i) => (l.trim() ? i : acc), -1);
  const insertAt = lastNonEmpty >= 0 ? lastNonEmpty + 1 : lines.length;
  lines.splice(insertAt, 0, trimmed);
  return lines.join('\n');
}

export function suggestSandboxSnippet(mainCode: string, lineIndex?: number): string {
  if (lineIndex != null) {
    const lines = mainCode.split('\n');
    const current = lines[lineIndex]?.trim();
    if (current) return current;
    for (let i = lineIndex - 1; i >= 0; i--) {
      if (/dire_bonjour\s*\(\s*["']/.test(lines[i])) {
        return 'dire_bonjour("Alice")';
      }
    }
    if (lines.some((l) => /^\s*def\s/.test(l))) {
      return 'dire_bonjour("Test")';
    }
  }
  return 'print("Bonjour")';
}
