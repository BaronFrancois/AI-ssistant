import { DidacticConcept, DidacticContext, DidacticFlag } from '../types';

function hasFStringContext(line: string): boolean {
  return /=\s*f["']/.test(line) || /f["']/.test(line);
}

export function inferPythonFlags(ctx: Omit<DidacticContext, 'flags'>): DidacticFlag[] {
  const line = ctx.surroundingLine ?? ctx.selection;
  const flags: DidacticFlag[] = [];

  if (hasFStringContext(line) || /^f["']/.test(ctx.selection)) {
    flags.push('f-string');
  }
  if (/["']/.test(line) || /^["']/.test(ctx.token)) {
    flags.push('inside-string');
  }
  if (/^\{[^}]+\}$/.test(ctx.token)) {
    flags.push('interpolation');
  }
  if (/^\s*def\s/.test(line)) flags.push('function-def');
  if (/\w+\s*\(/.test(line) && !/^\s*def\s/.test(line)) flags.push('function-call');
  if (/=/.test(line) && !/==/.test(line)) flags.push('assignment');

  return flags;
}

/** Base de connaissances Python — concepts réutilisables et extensibles */
export const PYTHON_CONCEPTS: DidacticConcept[] = [
  {
    id: 'python.fstring.interpolation',
    language: 'python',
    tags: ['f-string', 'string', 'variables', 'interpolation'],
    relatedIds: ['python.fstring.prefix', 'python.variable.identifier'],
    priority: 100,
    matches: (ctx) => /^\{[^}]+\}$/.test(ctx.token),
    levels: (ctx) => {
      const expr = ctx.token.slice(1, -1).trim();
      const inF = ctx.flags.includes('f-string') || hasFStringContext(ctx.surroundingLine ?? '');
      return [
        `Que doit-on insérer dynamiquement à la place de « ${expr} » ?`,
        inF
          ? `Les accolades { } entourent une expression (${expr}) à injecter dans la f-string — ce n'est pas du texte littéral.`
          : `Accolades autour de « ${expr} » : en Python normal ce serait du texte brut ; avec le préfixe f devant les guillemets, c'est une variable.`,
        inF
          ? `Dans une f-string (f"..."), \`${ctx.token}\` indique une **expression évaluée à l'exécution**. Python remplace \`${ctx.token}\` par la valeur de « ${expr} » (variable, calcul…), pas par les caractères « {${expr}} ». Les accolades servent de **placeholders dynamiques**. Cela ne fonctionne qu'avec le préfixe \`f\` — voir python.fstring.prefix.`
          : `\`${ctx.token}\` ressemble à une interpolation f-string, mais sans \`f\` devant les guillemets Python traiterait les accolades comme du texte ordinaire. Ajoutez \`f\` devant " ou ' pour activer l'injection de variables.`,
      ];
    },
  },
  {
    id: 'python.fstring.prefix',
    language: 'python',
    tags: ['f-string', 'string'],
    relatedIds: ['python.fstring.interpolation'],
    priority: 95,
    matches: (ctx) =>
      ctx.token === 'f' &&
      (ctx.flags.includes('f-string') ||
        /^f["']/.test(ctx.tokens.join('')) ||
        hasFStringContext(ctx.surroundingLine ?? '')),
    levels: [
      'Comment injecter une variable dans du texte ?',
      'Le préfixe f devant " ou \' crée une f-string : les {variables} seront remplacées par leurs valeurs.',
      'Le \`f\` avant les guillemets déclare une **f-string** (formatted string literal). Python parse la chaîne et, à chaque \`{expression}\`, évalue l\'expression et insère le résultat. Sans \`f\`, \`{nom}\` resterait du texte brut. Couplé aux accolades — voir python.fstring.interpolation.',
    ],
  },
  {
    id: 'python.fstring.quote',
    language: 'python',
    tags: ['f-string', 'string', 'syntax'],
    relatedIds: ['python.fstring.prefix'],
    priority: 85,
    matches: (ctx) =>
      (ctx.token === 'f"' || ctx.token === "f'" || /^f["']/.test(ctx.token)) &&
      ctx.flags.includes('f-string'),
    levels: [
      'Où commence la chaîne formatée ?',
      'f" ou f\' ouvre une f-string : guillemets + préfixe f.',
      'Combinaison \`f\` + guillemet : début d\'une f-string. Tout entre les guillemets ouvrants et fermants est le modèle de texte ; les segments \`{…}\` sont remplacés dynamiquement.',
    ],
  },
  {
    id: 'python.string.quote',
    language: 'python',
    tags: ['string', 'syntax'],
    priority: 40,
    matches: (ctx) => ctx.token === '"' || ctx.token === "'",
    levels: [
      'Où commence ou finit le texte ?',
      'Guillemet ouvrant ou fermant d\'une chaîne de caractères.',
      'Les guillemets \`"\` ou \`\'\` délimitent une chaîne (str). Tout ce qui est entre deux guillemets compatibles est du texte (ou des interpolations si f-string).',
    ],
  },
  {
    id: 'python.variable.identifier',
    language: 'python',
    tags: ['variables'],
    priority: 30,
    matches: (ctx) =>
      /^[a-zA-Z_]\w*$/.test(ctx.token) &&
      !['def', 'return', 'if', 'else', 'for', 'while', 'import', 'print', 'in', 'and', 'or', 'not', 'True', 'False', 'None'].includes(ctx.token),
    levels: (ctx) => [
      `« ${ctx.token} » — nom que vous avez choisi ou reçu ?`,
      `Identifiant « ${ctx.token} » : nom de variable, paramètre ou fonction selon le contexte.`,
      `« ${ctx.token} » est un **identifiant** : une étiquette qui référence une valeur en mémoire (variable locale, paramètre de fonction, etc.).`,
    ],
  },
  {
    id: 'python.keyword.def',
    language: 'python',
    tags: ['functions'],
    priority: 50,
    matches: (ctx) => ctx.token === 'def',
    levels: [
      'À quoi sert un bloc réutilisable ?',
      'Mot-clé def : début de la déclaration d\'une fonction.',
      '**def** introduit une fonction. Syntaxe : `def nom(paramètres):` puis un bloc indenté. Les paramètres (ex. nom) reçoivent les valeurs passées à l\'appel.',
    ],
  },
  {
    id: 'python.builtin.print',
    language: 'python',
    tags: ['io', 'functions'],
    priority: 50,
    matches: (ctx) => ctx.token === 'print',
    levels: [
      'Que voulez-vous afficher ?',
      'print envoie une valeur vers le terminal (sortie standard).',
      '**print(...)** affiche une ou plusieurs valeurs dans la console. Utile pour déboguer ou informer l\'utilisateur.',
    ],
  },
  {
    id: 'python.keyword.return',
    language: 'python',
    tags: ['functions'],
    priority: 50,
    matches: (ctx) => ctx.token === 'return',
    levels: [
      'Que doit renvoyer cette fonction ?',
      'return termine la fonction et transmet une valeur à l\'appelant.',
      '**return** stoppe la fonction et renvoie une valeur. Sans return explicite, Python renvoie None. Permet de réutiliser le résultat : `x = ma_fonction()`.',
    ],
  },
  {
    id: 'python.operator.assign',
    language: 'python',
    tags: ['variables'],
    priority: 35,
    matches: (ctx) => ctx.token === '=',
    levels: [
      'Quelle valeur associez-vous à ce nom ?',
      'Un seul = affecte une valeur (distinct de == qui compare).',
      '**=** est l\'**affectation** : lie un nom (à gauche) à une valeur ou expression (à droite). Ex. `message = f"..."` stocke la chaîne construite.',
    ],
  },
  {
    id: 'python.punctuation.paren-open',
    language: 'python',
    tags: ['syntax'],
    priority: 20,
    matches: (ctx) => ctx.token === '(',
    levels: [
      'Début d\'un groupement ou d\'appel ?',
      'Ouvre une liste d\'arguments ou une expression groupée.',
      '**(** ouvre un appel de fonction `nom(...)` ou un tuple. Les arguments passés à la fonction sont évalués avant l\'appel.',
    ],
  },
  {
    id: 'python.punctuation.paren-close',
    language: 'python',
    tags: ['syntax'],
    priority: 20,
    matches: (ctx) => ctx.token === ')',
    levels: [
      'Fin des arguments ?',
      'Ferme l\'appel de fonction ou le groupement.',
      '**)** clôt la liste d\'arguments d\'un appel de fonction.',
    ],
  },
];
