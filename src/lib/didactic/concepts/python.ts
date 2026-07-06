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
  {
    id: 'python.keyword.if',
    language: 'python',
    tags: ['condition', 'keyword'],
    relatedIds: ['python.operator.comparison', 'python.operator.logical'],
    priority: 88,
    matches: (ctx) => ctx.token === 'if' || ctx.token === 'elif',
    levels: [
      'Sous quelle condition ce bloc doit-il tourner ?',
      "if teste une condition : le bloc indente en dessous ne s'execute que si elle est vraie.",
      "**if condition:** evalue l'expression apres le mot-cle. Vraie -> Python execute le bloc indente ; fausse -> il le saute. **elif** enchaine un autre test si le precedent a echoue. L'indentation delimite ce qui appartient au bloc.",
    ],
  },
  {
    id: 'python.keyword.else',
    language: 'python',
    tags: ['condition', 'keyword'],
    relatedIds: ['python.keyword.if'],
    priority: 86,
    matches: (ctx) => ctx.token === 'else',
    levels: [
      'Et si aucune condition ne correspond ?',
      "else attrape tous les cas ou les conditions precedentes etaient fausses.",
      "**else:** ne prend pas de condition : son bloc s'execute uniquement quand le **if** (et les **elif**) au-dessus ont tous echoue. C'est le chemin par defaut.",
    ],
  },
  {
    id: 'python.keyword.for',
    language: 'python',
    tags: ['boucle', 'keyword'],
    relatedIds: ['python.keyword.in', 'python.builtin.range'],
    priority: 88,
    matches: (ctx) => ctx.token === 'for',
    levels: [
      'Que veut-on repeter, et pour chaque quoi ?',
      'for repete le bloc indente une fois par element de la sequence.',
      "**for element in sequence:** parcourt la sequence (liste, chaine, range...) et execute le bloc une fois par element. A chaque tour, la variable de boucle prend la valeur de l'element courant.",
    ],
  },
  {
    id: 'python.keyword.while',
    language: 'python',
    tags: ['boucle', 'keyword'],
    relatedIds: ['python.keyword.for', 'python.operator.comparison'],
    priority: 86,
    matches: (ctx) => ctx.token === 'while',
    levels: [
      'Jusqu\'a quand faut-il continuer ?',
      'while repete le bloc tant que la condition reste vraie.',
      "**while condition:** reteste la condition avant chaque tour. Si rien dans le bloc ne finit par la rendre fausse, la boucle est infinie : verifiez qu'une variable evolue a chaque tour.",
    ],
  },
  {
    id: 'python.keyword.in',
    language: 'python',
    tags: ['boucle', 'operateur'],
    relatedIds: ['python.keyword.for'],
    priority: 70,
    matches: (ctx) => ctx.token === 'in',
    levels: [
      'Dans quoi cherche-t-on ou itere-t-on ?',
      "in relie la variable de boucle a la sequence, ou teste l'appartenance.",
      "Deux roles : dans **for x in liste**, il fournit les elements un par un ; seul (**'a' in mot**), il repond True/False selon que la valeur est presente.",
    ],
  },
  {
    id: 'python.keyword.import',
    language: 'python',
    tags: ['module', 'keyword'],
    relatedIds: [],
    priority: 80,
    matches: (ctx) => ctx.token === 'import' || ctx.token === 'from',
    levels: [
      'Quel outil externe ce fichier utilise-t-il ?',
      'import charge un module : du code deja ecrit que votre script peut reutiliser.',
      "**import module** rend le module disponible (usage : module.fonction()). **from module import nom** importe un seul nom, utilisable directement. Les imports se placent en haut du fichier.",
    ],
  },
  {
    id: 'python.keyword.try',
    language: 'python',
    tags: ['erreurs', 'keyword'],
    relatedIds: [],
    priority: 80,
    matches: (ctx) => ['try', 'except', 'finally', 'raise'].includes(ctx.token),
    levels: [
      'Que faire si ca tourne mal ici ?',
      "try protege un bloc : si une erreur survient, except la rattrape au lieu de tout arreter.",
      "**try:** entoure le code risque. **except TypeErreur:** capture ce type d'erreur et execute son bloc a la place du crash. **finally:** s'execute dans tous les cas. **raise** declenche soi-meme une erreur.",
    ],
  },
  {
    id: 'python.keyword.class',
    language: 'python',
    tags: ['objets', 'keyword'],
    relatedIds: ['python.keyword.def'],
    priority: 78,
    matches: (ctx) => ctx.token === 'class',
    levels: [
      'Quel type d\'objet est-on en train de definir ?',
      "class definit un moule : un type d'objet avec ses donnees et ses fonctions.",
      "**class Nom:** cree un nouveau type. Ses fonctions (methodes) recoivent **self** : l'objet en cours. On fabrique un objet en appelant le nom comme une fonction : mon_objet = Nom().",
    ],
  },
  {
    id: 'python.operator.comparison',
    language: 'python',
    tags: ['condition', 'operateur'],
    relatedIds: ['python.keyword.if', 'python.operator.assign'],
    priority: 75,
    matches: (ctx) => ['==', '!=', '<', '>', '<=', '>='].includes(ctx.token),
    levels: [
      'Que compare-t-on, et qu\'obtient-on ?',
      'Une comparaison repond toujours True ou False.',
      "**==** teste l'egalite (a ne pas confondre avec **=** qui affecte), **!=** la difference, **< > <= >=** l'ordre. Le resultat est un booleen, directement utilisable dans un if ou un while.",
    ],
  },
  {
    id: 'python.operator.logical',
    language: 'python',
    tags: ['condition', 'operateur'],
    relatedIds: ['python.operator.comparison', 'python.keyword.if'],
    priority: 75,
    matches: (ctx) => ['and', 'or', 'not'].includes(ctx.token),
    levels: [
      'Comment combiner plusieurs conditions ?',
      'and exige les deux, or se contente d\'une seule, not inverse.',
      "**a and b** est vrai si les deux le sont ; **a or b** si au moins une l'est ; **not a** inverse. On groupe avec des parentheses pour clarifier : if (age > 8) and (age < 18).",
    ],
  },
  {
    id: 'python.value.boolean',
    language: 'python',
    tags: ['valeurs', 'types'],
    relatedIds: ['python.operator.comparison'],
    priority: 72,
    matches: (ctx) => ['True', 'False', 'None'].includes(ctx.token),
    levels: [
      'Vrai, faux... ou rien du tout ?',
      'True et False sont les deux booleens ; None represente l\'absence de valeur.',
      "**True/False** (majuscule obligatoire) resultent des comparaisons et pilotent les if/while. **None** signifie « pas de valeur » : c'est ce que renvoie une fonction sans return. Test : if x is None.",
    ],
  },
  {
    id: 'python.builtin.input',
    language: 'python',
    tags: ['fonctions', 'entree'],
    relatedIds: ['python.builtin.print', 'python.variable.identifier'],
    priority: 76,
    matches: (ctx) => ctx.token === 'input',
    levels: [
      'Qui fournit cette valeur au programme ?',
      "input() met le programme en pause et attend que l'utilisateur tape une reponse.",
      "**input(\"question\")** affiche la question, attend la saisie, et renvoie **toujours une chaine de caracteres**. Pour un nombre, convertissez : age = int(input(\"Age ? \")).",
    ],
  },
  {
    id: 'python.builtin.len',
    language: 'python',
    tags: ['fonctions', 'collections'],
    relatedIds: ['python.punctuation.bracket'],
    priority: 72,
    matches: (ctx) => ctx.token === 'len',
    levels: [
      'Combien d\'elements y a-t-il la-dedans ?',
      'len() compte les elements d\'une liste ou les caracteres d\'une chaine.',
      "**len(objet)** renvoie un entier : nombre d'elements d'une liste, de caracteres d'une chaine, de cles d'un dictionnaire. Indispensable avec les indices : le dernier element est liste[len(liste) - 1].",
    ],
  },
  {
    id: 'python.builtin.range',
    language: 'python',
    tags: ['fonctions', 'boucle'],
    relatedIds: ['python.keyword.for'],
    priority: 72,
    matches: (ctx) => ctx.token === 'range',
    levels: [
      'Combien de tours de boucle veut-on ?',
      'range(n) genere les nombres de 0 a n-1, pratique pour repeter n fois.',
      "**range(5)** produit 0,1,2,3,4 (le 5 est exclu). **range(2, 8)** demarre a 2. **range(0, 10, 2)** avance de 2 en 2. Usage type : for i in range(n).",
    ],
  },
  {
    id: 'python.punctuation.bracket',
    language: 'python',
    tags: ['collections', 'ponctuation'],
    relatedIds: ['python.builtin.len'],
    priority: 60,
    matches: (ctx) => ctx.token === '[' || ctx.token === ']',
    levels: [
      'Une liste... ou un acces a un element ?',
      'Les crochets creent une liste, ou vont chercher un element par sa position.',
      "Deux roles : **[1, 2, 3]** cree une liste ordonnee et modifiable ; **liste[0]** lit l'element a la position 0 (on compte depuis zero !). Sur une chaine, mot[0] donne la premiere lettre.",
    ],
  },
  {
    id: 'python.punctuation.brace',
    language: 'python',
    tags: ['collections', 'ponctuation'],
    relatedIds: ['python.fstring.interpolation'],
    priority: 58,
    matches: (ctx) => (ctx.token === '{' || ctx.token === '}') && !ctx.flags.includes('f-string'),
    levels: [
      'Un dictionnaire cle -> valeur ?',
      'Les accolades creent un dictionnaire : chaque cle donne acces a sa valeur.',
      "**{\"nom\": \"Alice\", \"age\": 30}** associe des cles a des valeurs : d[\"nom\"] renvoie \"Alice\". Dans une f-string, les accolades jouent un tout autre role (interpolation) — voir python.fstring.interpolation.",
    ],
  },
];
