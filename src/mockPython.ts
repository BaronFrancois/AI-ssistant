/**
 * A pedagogical virtual machine for executing basic Python scripts
 * on the client-side to ensure zero-latency feedback loops.
 */

import { diagnosePythonCode, PythonDiagnostic } from './lib/pythonDiagnostics';

export type { PythonDiagnostic } from './lib/pythonDiagnostics';

export interface PythonResult {
  stdout: string[];
  stderr: string[];
  variables: Record<string, any>;
  hasError: boolean;
  exceptionType?: string;
  diagnostic?: PythonDiagnostic;
}

export function runPythonCode(code: string, files: Record<string, string>): PythonResult {
  const diagnostic = diagnosePythonCode(code);
  if (diagnostic) {
    return {
      stdout: [],
      stderr: [diagnostic.message],
      variables: {},
      hasError: true,
      exceptionType: diagnostic.exceptionType,
      diagnostic,
    };
  }

  const stdout: string[] = [];
  const stderr: string[] = [];
  const variables: Record<string, any> = {};
  let hasError = false;
  let exceptionType: string | undefined = undefined;

  // Split lines and trim empty space safely
  const lines = code.split('\n');

  try {
    let lineIdx = 0;
    let tryActive = false;
    let exceptActive = false;
    let skipUntilExcept = false;

    // Functions storage
    const functions: Record<string, { args: string[], body: string[] }> = {};
    let currentBuildingFunction: string | null = null;
    let functionIndent = 0;

    const getIndent = (line: string) => {
      const match = line.match(/^([ \t]*)/);
      return match ? match[0].length : 0;
    };

    const evaluateFString = (str: string, vars: Record<string, any>) => {
      let result = str.substring(2, str.length - 1);
      const braces = result.match(/\{(.*?)\}/g);
      if (braces) {
        for (const brace of braces) {
          const innerVar = brace.slice(1, -1).trim();
          if (vars[innerVar] !== undefined) {
            result = result.replace(brace, String(vars[innerVar]));
          } else {
            result = result.replace(brace, `[NameError: ${innerVar}]`);
          }
        }
      }
      return result;
    };

    const processLines = (linesToProcess: string[], localVars: Record<string, any>) => {
      let idx = 0;
      while (idx < linesToProcess.length) {
        if (hasError) break;
        let rawLine = linesToProcess[idx];
        let line = rawLine.trim();

        if (!line || line.startsWith('#')) {
          idx++;
          continue;
        }

        const indent = getIndent(rawLine);

        // Function definition parsing
        if (currentBuildingFunction && indent > functionIndent) {
          functions[currentBuildingFunction].body.push(rawLine);
          idx++;
          continue;
        } else if (currentBuildingFunction && indent <= functionIndent) {
          currentBuildingFunction = null;
        }

        if (line.startsWith('def ')) {
          const match = line.match(/def\s+([a-zA-Z_]\w*)\((.*?)\):/);
          if (match) {
            currentBuildingFunction = match[1];
            functionIndent = indent;
            functions[currentBuildingFunction] = {
              args: match[2].split(',').map(a => a.trim()).filter(a => a.length > 0),
              body: []
            };
          }
          idx++;
          continue;
        }

        // Try/except basics
        if (line.startsWith('try:')) {
          tryActive = true; skipUntilExcept = false; idx++; continue;
        }
        if (line.startsWith('except') || line.startsWith('except FileNotFoundError:')) {
          tryActive = false; exceptActive = true; skipUntilExcept = false; idx++; continue;
        }
        if (tryActive && skipUntilExcept) { idx++; continue; }
        if (exceptActive && !hasError) {
          idx++;
          while (idx < linesToProcess.length && getIndent(linesToProcess[idx]) > indent && linesToProcess[idx].trim()) { idx++; }
          exceptActive = false;
          continue;
        }
        if (exceptActive && hasError) { hasError = false; }

        // Assignments
        if (line.includes('=') && !line.startsWith('import') && !line.startsWith('if ')) {
          const parts = line.split('=');
          const varName = parts[0].trim();
          const valueExpr = parts.slice(1).join('=').trim();

          if (valueExpr.startsWith('f"') || valueExpr.startsWith("f'")) {
            localVars[varName] = evaluateFString(valueExpr, localVars);
          } else if (valueExpr.startsWith("'") || valueExpr.startsWith('"')) {
            localVars[varName] = valueExpr.replace(/['"]/g, '');
          } else if (!isNaN(Number(valueExpr))) {
            localVars[varName] = Number(valueExpr);
          } else if (valueExpr === 'None') {
            localVars[varName] = null;
          } else if (localVars[valueExpr] !== undefined) {
            localVars[varName] = localVars[valueExpr];
          } else {
            localVars[varName] = valueExpr; // fallback
          }
          idx++;
          continue;
        }

        // Function Calls
        // Matches forms like `dire_bonjour("Développeur")`
        const funcCallMatch = line.match(/^([a-zA-Z_]\w*)\((.*)\)$/);
        if (funcCallMatch && functions[funcCallMatch[1]]) {
          const funcName = funcCallMatch[1];
          const funcArgsStr = funcCallMatch[2];
          const funcArgs = funcArgsStr.split(',').map(a => {
            let arg = a.trim();
            if (arg.startsWith('"') || arg.startsWith("'")) return arg.slice(1, -1);
            if (!isNaN(Number(arg))) return Number(arg);
            if (localVars[arg] !== undefined) return localVars[arg];
            return arg;
          });

          const funcMeta = functions[funcName];
          const funcLocalVars = { ...localVars };
          funcMeta.args.forEach((argName, i) => {
            funcLocalVars[argName] = funcArgs[i];
          });
          
          processLines(funcMeta.body, funcLocalVars);
          // Pass back modified or returned vars? In simple terms, locals isolate.
          // Just update variables to preserve across global if needed (for our simple IDE debugger tab)
          Object.assign(localVars, { __return__: funcLocalVars['__return__'] });
          idx++;
          continue;
        }

        if (line.startsWith('print(')) {
          const match = line.match(/print\((.*?)\)/);
          if (match) {
            const arg = match[1].trim();
            if (arg.startsWith('f"') || arg.startsWith("f'")) {
              stdout.push(evaluateFString(arg, localVars));
            } else if (arg.startsWith('"') || arg.startsWith("'")) {
              stdout.push(arg.replace(/['"]/g, ''));
            } else {
              if (localVars[arg] !== undefined) {
                if (typeof localVars[arg] === 'object' && localVars[arg] !== null) {
                  stdout.push(JSON.stringify(localVars[arg]));
                } else {
                  stdout.push(String(localVars[arg]));
                }
              } else {
                stdout.push(arg);
              }
            }
          }
          idx++;
          continue;
        }

        if (line.startsWith('return ')) {
          const retVal = line.substring(7).trim();
          localVars['__return__'] = localVars[retVal] !== undefined ? localVars[retVal] : retVal;
          idx++;
          continue;
        }

        idx++;
      }
    };

    processLines(lines, variables);

  } catch (err: any) {
    stderr.push(`RuntimeError: ${err.message}`);
    hasError = true;
  }

  return {
    stdout,
    stderr,
    variables,
    hasError,
    exceptionType
  };
}
