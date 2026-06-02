/** Analyse statique légère — erreurs fréquentes chez les débutants. */

export interface PythonDiagnostic {
  exceptionType: 'SyntaxError' | 'NameError' | 'IndentationError';
  message: string;
  lineIndex: number;
  hint: string;
  fixPreview?: string;
  highlightText?: string;
}

const BUILTINS = new Set(['print', 'input', 'len', 'str', 'int', 'float', 'bool', 'range', 'type']);

function collectDefinedFunctions(lines: string[]): Set<string> {
  const names = new Set<string>();
  for (const line of lines) {
    const m = line.trim().match(/^def\s+([a-zA-Z_]\w*)\s*\(/);
    if (m) names.add(m[1]);
  }
  return names;
}

function collectAssignedVars(lines: string[]): Set<string> {
  const vars = new Set<string>();
  for (const line of lines) {
    const t = line.trim();
    if (!t || t.startsWith('#') || t.startsWith('def ')) continue;
    const m = t.match(/^([a-zA-Z_]\w*)\s*=/);
    if (m && !t.includes('==') && !t.includes('!=')) vars.add(m[1]);
    const forM = t.match(/^for\s+([a-zA-Z_]\w*)\s+in\s+/);
    if (forM) vars.add(forM[1]);
  }
  return vars;
}

function isBalancedFString(value: string): boolean {
  const m = value.match(/^f(['"])([\s\S]*)\1$/);
  if (!m) return false;
  const inner = m[2];
  let depth = 0;
  for (let i = 0; i < inner.length; i++) {
    if (inner[i] === '{') depth++;
    else if (inner[i] === '}') {
      depth--;
      if (depth < 0) return false;
    }
  }
  return depth === 0;
}

function diagnoseAssignmentSyntax(line: string, lineIndex: number): PythonDiagnostic | null {
  const trimmed = line.trim();
  const assignMatch = trimmed.match(/^([a-zA-Z_]\w*)\s*=\s*(.+)$/);
  if (!assignMatch || trimmed.includes('==') || trimmed.includes('!=')) return null;

  const value = assignMatch[2].trim();
  const hasBraces = value.includes('{') && value.includes('}');

  if (hasBraces) {
    if (/^f[a-zA-Z_À-ÿ]/.test(value)) {
      return {
        exceptionType: 'SyntaxError',
        message: `  File "main.py", line ${lineIndex + 1}\n    ${line}\nSyntaxError: f-string invalide — il manque un guillemet juste après le \`f\``,
        lineIndex,
        hint: 'Une f-string commence par `f` puis un guillemet : `f\'Salut {nom}\'` ou `f"Salut {nom}"`.',
        fixPreview: `f'${value.replace(/^f/, '').replace(/^['"]?|['"]?$/g, '')}'`,
        highlightText: 'f',
      };
    }

    if (/^f['"]/.test(value) && !isBalancedFString(value)) {
      const quote = value[1];
      return {
        exceptionType: 'SyntaxError',
        message: `  File "main.py", line ${lineIndex + 1}\n    ${line}\nSyntaxError: chaîne f-string non terminée`,
        lineIndex,
        hint: `La chaîne ouverte par \`${quote}\` n'est pas refermée correctement.`,
        highlightText: quote,
      };
    }

    if (!/^f['"]/.test(value) && !/^(['"])([\s\S]*)\1$/.test(value)) {
      if (/['"]/.test(value) || /\{[a-zA-Z_]\w*\}/.test(value)) {
        const varInBrace = value.match(/\{([a-zA-Z_]\w*)\}/)?.[1];
        return {
          exceptionType: 'SyntaxError',
          message: `  File "main.py", line ${lineIndex + 1}\n    ${line}\nSyntaxError: syntaxe de chaîne invalide`,
          lineIndex,
          hint: varInBrace
            ? `Pour insérer \`${varInBrace}\` dans du texte, utilisez une f-string : \`f'Salut {${varInBrace}}'\`.`
            : 'Pour mélanger texte et variables, utilisez une f-string : `f\'...{variable}...\'`.',
          fixPreview: varInBrace ? `f'Salut {${varInBrace}}'` : "f'...{variable}...'",
          highlightText: varInBrace ?? '{',
        };
      }
    }
  }

  if ((value.startsWith("'") || value.startsWith('"')) && !/^(['"])([\s\S]*)\1$/.test(value)) {
    const quote = value[0];
    return {
      exceptionType: 'SyntaxError',
      message: `  File "main.py", line ${lineIndex + 1}\n    ${line}\nSyntaxError: chaîne non terminée`,
      lineIndex,
      hint: `Il manque probablement un guillemet \`${quote}\` pour fermer la chaîne.`,
      highlightText: quote,
    };
  }

  return null;
}

function diagnoseDefSyntax(line: string, lineIndex: number): PythonDiagnostic | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith('def ')) return null;

  if (/^def\s+[a-zA-Z_]\w*\(\s*["']/.test(trimmed)) {
    return {
      exceptionType: 'SyntaxError',
      message: `  File "main.py", line ${lineIndex + 1}\n    ${line}\nSyntaxError: nom de paramètre invalide`,
      lineIndex,
      hint: 'Les paramètres d\'une fonction sont des noms (ex. `nom`), pas des valeurs entre guillemets.',
      fixPreview: trimmed.replace(/\(\s*["'][^"']*["']\s*\)/, '(nom)'),
      highlightText: '(',
    };
  }

  return null;
}

/** Retourne la première erreur détectée, ou null si rien d'évident. */
export function diagnosePythonCode(code: string): PythonDiagnostic | null {
  const lines = code.split('\n');
  const definedFunctions = collectDefinedFunctions(lines);
  const assignedVars = collectAssignedVars(lines);

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const fakeDef = trimmed.match(/^([a-zA-Z_]\w*)\s*\([^)]*\)\s*:\s*$/);
    if (fakeDef && !trimmed.startsWith('def ')) {
      const name = fakeDef[1];
      return {
        exceptionType: 'SyntaxError',
        message: `  File "main.py", line ${i + 1}\n    ${lines[i]}\nSyntaxError: il manque \`def\` pour déclarer la fonction`,
        lineIndex: i,
        hint: `En Python, une fonction commence par \`def ${name}(...):\` — le \`def\` est obligatoire.`,
        fixPreview: `def ${trimmed}`,
        highlightText: name,
      };
    }

    const defSyntax = diagnoseDefSyntax(trimmed, i);
    if (defSyntax) return defSyntax;

    const assignSyntax = diagnoseAssignmentSyntax(lines[i], i);
    if (assignSyntax) return assignSyntax;

    const callMatch = trimmed.match(/^([a-zA-Z_]\w*)\((.*)\)\s*$/);
    if (!callMatch || trimmed.includes(':')) continue;

    const fn = callMatch[1];
    const argsRaw = callMatch[2].trim();

    if (!definedFunctions.has(fn) && !BUILTINS.has(fn)) {
      return {
        exceptionType: 'NameError',
        message: `Traceback (most recent call last):\n  File "main.py", line ${i + 1}\nNameError: name '${fn}' is not defined. Did you mean to define it with \`def ${fn}(...):\` ?`,
        lineIndex: i,
        hint: `La fonction « ${fn} » n'est pas définie. Vérifiez l'orthographe ou ajoutez \`def ${fn}(...):\` plus haut.`,
        highlightText: fn,
      };
    }

    if (!argsRaw) continue;
    const args = argsRaw.split(',').map((a) => a.trim()).filter(Boolean);
    for (const arg of args) {
      if (/^["']/.test(arg) || /^-?\d/.test(arg) || arg === 'True' || arg === 'False' || arg === 'None') {
        continue;
      }
      if (/^[a-zA-Z_]\w*$/.test(arg) && !assignedVars.has(arg)) {
        return {
          exceptionType: 'NameError',
          message: `Traceback (most recent call last):\n  File "main.py", line ${i + 1}\nNameError: name '${arg}' is not defined`,
          lineIndex: i,
          hint: `« ${arg} » ressemble à du texte : en Python, les chaînes doivent être entre guillemets, ex. \`"${arg}"\`.`,
          fixPreview: `${fn}("${arg}")`,
          highlightText: arg,
        };
      }
    }
  }

  return null;
}
