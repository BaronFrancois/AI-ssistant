/** Inline "learning autocomplete" ghost-text hint computed from the current line. */

export interface LearningHint {
  type: 'declaration' | 'loop' | 'function' | 'condition' | 'import' | 'assignment' | 'return';
  hint: string;
  desc: string;
}

/**
 * Returns the contextual hint for the line currently being typed, or null.
 * Pure: depends only on the text up to the cursor's current line.
 */
export function computeLearningHint(currentLine: string): LearningHint | null {
  if (currentLine.match(/^\s*def\s+$/)) {
    return {
      type: 'declaration',
      hint: 'nom_fonction(arguments):',
      desc: "Créez une fonction avec 'def'. N'oubliez pas les paramètres et les deux-points :",
    };
  }
  if (currentLine.match(/^\s*for\s+$/)) {
    return {
      type: 'loop',
      hint: 'element in liste:',
      desc: "Boucle 'for' : itère sur chaque élément d'une collection.",
    };
  }
  if (currentLine.trim().endsWith('print(')) {
    return {
      type: 'function',
      hint: '"message")',
      desc: 'Affiche un message ou une variable. Fermez bien la parenthèse !',
    };
  }
  if (currentLine.match(/^\s*if\s+$/)) {
    return {
      type: 'condition',
      hint: 'condition:',
      desc: 'Structure conditionnelle. Terminez la condition par des deux-points :',
    };
  }
  if (currentLine.match(/^\s*import\s+$/)) {
    return {
      type: 'import',
      hint: 'nom_module',
      desc: 'Importe une bibliothèque. Ex: import pandas as pd',
    };
  }
  if (currentLine.trim().endsWith('=')) {
    return {
      type: 'assignment',
      hint: ' valeur',
      desc: "Assignation : affecte une valeur ou le résultat d'une expression à une variable.",
    };
  }
  if (currentLine.match(/^\s*return\s+$/)) {
    return {
      type: 'return',
      hint: 'résultat',
      desc: "Stoppe la fonction et renvoie une valeur à l'appelant.",
    };
  }
  return null;
}
