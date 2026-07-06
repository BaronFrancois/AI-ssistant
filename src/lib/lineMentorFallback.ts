/** Réponses hors-ligne / quota API pour le mentor ligne — CTA contextuels, pas de boucle. */

// Fonction du modèle de depart : point d'ancrage des suggestions contextuelles.
const CONTEXT_FUNCTION = 'dire_bonjour';

export interface LineMentorChoice {
  label: string;
  description: string;
  intent: string;
  /** essential = piste principale, stretch = variante, bonus = approfondissement */
  tier: 'essential' | 'stretch' | 'bonus';
}

interface LineSnapshot {
  lineIndex: number;
  isEmpty: boolean;
  currentLine: string;
  lines: string[];
  fnNames: string[];
  lastCall?: { name: string; lineIndex: number; args: string };
  hasReturnOnPrev: boolean;
}

function snapshot(code: string, lineIndex: number): LineSnapshot {
  const lines = code.split('\n');
  const currentLine = lines[lineIndex] ?? '';
  const fnNames = [...code.matchAll(/def\s+(\w+)\s*\(/g)].map((m) => m[1]);
  let lastCall: LineSnapshot['lastCall'];
  for (let i = lineIndex - 1; i >= 0; i--) {
    const m = lines[i].match(/(\w+)\(([^)]*)\)/);
    if (m && !lines[i].trim().startsWith('def ')) {
      lastCall = { name: m[1], lineIndex: i, args: m[2].trim() };
      break;
    }
  }
  const prev = lines[lineIndex - 1]?.trim() ?? '';
  return {
    lineIndex,
    isEmpty: !currentLine.trim(),
    currentLine: currentLine.trim(),
    lines,
    fnNames,
    lastCall,
    hasReturnOnPrev: /\breturn\b/.test(prev),
  };
}

function formatChoices(intro: string, choices: LineMentorChoice[]): string {
  const tierLabel = (t: LineMentorChoice['tier']) =>
    t === 'essential' ? 'Essentiel' : t === 'stretch' ? 'Approfondir' : 'Bonus';
  const ordered = [...choices].sort(
    (a, b) =>
      ({ essential: 0, stretch: 1, bonus: 2 }[a.tier] - { essential: 0, stretch: 1, bonus: 2 }[b.tier])
  );
  const body = ordered
    .map(
      (c, i) =>
        `${i + 1}. **${c.label}** : (${tierLabel(c.tier)}) ${c.description}`
    )
    .join('\n');
  return `${intro}\n\n${body}`;
}

function emptyLineCTAs(s: LineSnapshot): string {
  const n = s.lineIndex + 1;
  const afterCall = s.lastCall && s.lineIndex > s.lastCall.lineIndex;

  if (afterCall && s.lastCall?.name === CONTEXT_FUNCTION) {
    const arg = s.lastCall.args.replace(/['"]/g, '') || 'Développeur';
    return formatChoices(
      `Ligne ${n} libre, juste après \`${s.lastCall.name}("${arg}")\`. Choisissez une action :`,
      [
        {
          label: `Saluer Alice (L'option "Alice")`,
          description: `Remplacez « ${arg} » par « Alice » dans l'appel ligne ${s.lastCall.lineIndex + 1}, ou tapez un nouvel appel ici.`,
          intent: 'alice',
          tier: 'essential',
        },
        {
          label: `Au revoir (L'option "Au revoir")`,
          description: 'Créez `def dire_au_revoir(nom):` plus haut, puis appelez-la à cette ligne.',
          intent: 'au-revoir',
          tier: 'stretch',
        },
        {
          label: `Capturer le retour (L'option "Variable")`,
          description: `Sur la ligne ${s.lastCall.lineIndex + 1}, écrivez \`message = dire_bonjour("${arg}")\` pour garder le texte renvoyé.`,
          intent: 'variable',
          tier: 'bonus',
        },
      ]
    );
  }

  if (afterCall && s.lastCall) {
    return formatChoices(`Ligne ${n} libre, après \`${s.lastCall.name}(…)\`.`, [
      {
        label: `Rappeler ${s.lastCall.name} (L'option "Rappel")`,
        description: `Tapez un second appel à \`${s.lastCall.name}\` avec un autre argument.`,
        intent: 'recall',
        tier: 'essential',
      },
      {
        label: `Afficher un texte (L'option "Print")`,
        description: 'Utilisez `print(...)` pour montrer un message dans le terminal.',
        intent: 'print',
        tier: 'stretch',
      },
      {
        label: `Commenter (L'option "Note")`,
        description: 'Ajoutez `# …` pour noter ce que vous ferez ensuite.',
        intent: 'comment',
        tier: 'bonus',
      },
    ]);
  }

  if (s.fnNames.length && s.isEmpty) {
    const fn = s.fnNames[s.fnNames.length - 1];
    return formatChoices(`Ligne ${n} vide — le script a des fonctions mais peu d'appels.`, [
      {
        label: `Appeler ${fn} (L'option "Appel")`,
        description: `Tapez \`${fn}("…")\` pour exécuter la fonction.`,
        intent: 'call-fn',
        tier: 'essential',
      },
      {
        label: `Message simple (L'option "Print")`,
        description: 'Tapez `print("…")` pour tester la sortie terminal.',
        intent: 'print',
        tier: 'stretch',
      },
      {
        label: `Nouvelle fonction (L'option "Def")`,
        description: 'Ajoutez `def ma_fonction():` plus haut, puis appelez-la ici.',
        intent: 'new-fn',
        tier: 'bonus',
      },
    ]);
  }

  return formatChoices(`Ligne ${n} vide — par quoi commencer ?`, [
    {
      label: `Afficher (L'option "Print")`,
      description: 'Tapez `print("Bonjour")` puis Run Script.',
      intent: 'print',
      tier: 'essential',
    },
    {
      label: `Fonction (L'option "Def")`,
      description: 'Déclarez `def …:` plus haut et appelez-la ici.',
      intent: 'def',
      tier: 'stretch',
    },
    {
      label: `Commentaire (L'option "Plan")`,
      description: 'Écrivez `# étape suivante : …` pour planifier.',
      intent: 'comment',
      tier: 'bonus',
    },
  ]);
}

function filledLineCTAs(s: LineSnapshot): string {
  const preview = s.currentLine.length > 60 ? `${s.currentLine.slice(0, 60)}…` : s.currentLine;
  return formatChoices(`Ligne ${s.lineIndex + 1} : \`${preview}\``, [
    {
      label: `Comprendre (L'option "Lecture")`,
      description: 'Je vous explique cette ligne sans modifier le code.',
      intent: 'explain',
      tier: 'essential',
    },
    {
      label: `Corriger (L'option "Fix")`,
      description: 'Dites ce qui ne va pas ou ce que vous vouliez obtenir.',
      intent: 'fix',
      tier: 'stretch',
    },
    {
      label: `Ligne suivante (L'option "Suite")`,
      description: 'Proposez ce qui devrait venir juste après.',
      intent: 'next',
      tier: 'bonus',
    },
  ]);
}

function followUpAfterChoice(s: LineSnapshot, intent: string): string {
  const n = s.lineIndex + 1;

  switch (intent) {
    case 'alice':
      return `**Action concrète :** à la ligne ${s.lastCall?.lineIndex != null ? s.lastCall.lineIndex + 1 : n}, remplacez \`"Développeur"\` par \`"Alice"\`, puis **Run Script**. Le terminal doit afficher « Alice ».

Si vous préférez ajouter du code ici (ligne ${n}), tapez plutôt :
\`dire_bonjour("Alice")\`

1. **C'est fait (L'option "Run")** : J'ai modifié le code — je lance Run Script.
2. **Autre prénom (L'option "Input")** : Je veux demander le prénom avec \`input()\`.`;

    case 'au-revoir':
      return `**Étape 1 :** au-dessus de la ligne ${n}, ajoutez :
\`\`\`
def dire_au_revoir(nom):
    print(f"Au revoir, {nom} !")
\`\`\`
**Étape 2 :** ligne ${n}, tapez \`dire_au_revoir("Développeur")\` puis Run Script.

1. **Aide sur def (L'option "Def")** : Expliquez-moi \`def\` en une phrase.
2. **C'est écrit (L'option "Run")** : J'ai ajouté la fonction et l'appel.`;

    case 'variable':
      return `**Action :** ligne ${s.lastCall?.lineIndex != null ? s.lastCall.lineIndex + 1 : n}, remplacez l'appel par :
\`salutation = dire_bonjour("Développeur")\`
Puis Run Script — le terminal affiche toujours le message ; en plus, \`salutation\` contient le texte renvoyé.

1. **Voir la variable (L'option "Debug")** : Ajoutez \`print(salutation)\` en dessous.
2. **Comprendre return (L'option "Return")** : À quoi sert \`return\` ici ?`;

    case 'print':
      return `**Tapez à la ligne ${n} :** \`print("Fin du script")\` puis **Run Script**.

1. **Autre message (L'option "Perso")** : Je veux un message personnalisé.
2. **Variable (L'option "Var")** : Stocker le texte dans une variable avant d'afficher.`;

    case 'recall':
      return s.lastCall
        ? `**Tapez ici :** \`${s.lastCall.name}("AutreNom")\` — changez l'argument entre guillemets, puis Run Script.`
        : `**Tapez un appel de fonction** avec des parenthèses, puis Run Script.`;

    case 'call-fn':
      return s.fnNames[0]
        ? `**Tapez :** \`${s.fnNames[0]}("Test")\` à la ligne ${n}, puis Run Script.`
        : emptyLineCTAs(s);

    case 'explain':
      return s.hasReturnOnPrev
        ? `Cette ligne participe au flux du script. La ligne au-dessus utilise \`return\` : la fonction renvoie une valeur à l'appelant.\n\n**CTA :** double-cliquez l'appel \`dire_bonjour\` pour voir le flux d'exécution.`
        : `Lisez la ligne de gauche à droite : Python exécute chaque instruction dans l'ordre.\n\n**CTA :** Run Script pour voir l'effet dans le terminal.`;

    case 'run-done':
      return `Parfait — lancez **Run Script** et vérifiez le terminal. Ensuite, essayez un autre prénom ou ajoutez une ligne \`print\` ici.`;

    case 'input-name':
      return `**À la ligne ${n}**, tapez :
\`prenom = input("Votre prénom ? ")\`
puis \`dire_bonjour(prenom)\` en dessous. Run Script et répondez dans le terminal.`;

    case 'debug-var':
      return `**Ajoutez sous l'appel :** \`print(salutation)\` (ou le nom de votre variable), puis Run Script pour voir la valeur stockée.`;

    case 'explain-return':
      return `\`return message\` renvoie le texte à l'appelant : l'appel \`dire_bonjour(...)\` peut être stocké dans une variable. Sans \`return\`, la fonction renverrait \`None\`.`;

    case 'def-help':
      return `\`def nom(...):\` crée une fonction réutilisable ; le corps est indenté. Appelez-la avec \`nom(...)\` pour l'exécuter.`;

    case 'fix':
    case 'next':
    case 'comment':
      return followUpAfterChoice(s, defaultIntentForContext(s));

    default:
      return `**Prochaine étape :** écrivez une ligne dans l'éditeur, puis **Run Script**.\n\nBesoin d'une autre piste ? Décrivez en une phrase votre objectif.`;
  }
}

function defaultIntentForContext(s: LineSnapshot): string {
  if (
    s.lastCall?.name === CONTEXT_FUNCTION &&
    s.isEmpty &&
    s.lineIndex > (s.lastCall.lineIndex ?? -1)
  ) {
    return 'alice';
  }
  if (s.lastCall && s.isEmpty) return 'recall';
  if (s.fnNames.length && s.isEmpty) return 'call-fn';
  return 'print';
}

function detectChoiceIntent(userText: string): string | null {
  const t = userText.toLowerCase();
  const opt = userText.match(/^option\s+(.+)$/i);
  if (opt) {
    const name = opt[1].toLowerCase();
    if (/alice/.test(name)) return 'alice';
    if (/au revoir|au-revoir/.test(name)) return 'au-revoir';
    if (/variable|var|capturer|retour/.test(name)) return 'variable';
    if (/print|afficher|perso/.test(name)) return 'print';
    if (/rappel|recall|appel/.test(name)) return 'recall';
    if (/run|c'est fait|fait/.test(name)) return 'run-done';
    if (/input|prénom|prenom/.test(name)) return 'input-name';
    if (/debug/.test(name)) return 'debug-var';
    if (/return/.test(name)) return 'explain-return';
    if (/def/.test(name)) return 'def-help';
    if (/lecture|comprendre|explique/.test(name)) return 'explain';
    if (/fix|corriger|modification/.test(name)) return 'fix';
    if (/suite|suivant|next/.test(name)) return 'next';
    if (/comment|note|plan/.test(name)) return 'comment';
  }
  if (/alice|"alice"/.test(t)) return 'alice';
  if (/au revoir|au-revoir|dire_au_revoir/.test(t)) return 'au-revoir';
  if (/variable|capturer|retour/.test(t)) return 'variable';
  if (/print|afficher/.test(t)) return 'print';
  if (/rappel|recall/.test(t)) return 'recall';
  if (/comprendre|lecture|explique/.test(t)) return 'explain';
  if (/corriger|fix|modifier/.test(t)) return 'fix';
  if (/suite|suivant|next/.test(t)) return 'next';
  if (/appel|call/.test(t)) return 'call-fn';
  if (/choisis.*option "([^"]+)"/i.test(userText)) {
    const m = userText.match(/option "([^"]+)"/i);
    if (m) return detectChoiceIntent(`Option ${m[1]}`) ?? m[1].toLowerCase().replace(/\s+/g, '-');
  }
  if (/^je choisis/i.test(userText)) return 'generic-choice';
  return null;
}

function wantsActionNotMenu(userText: string): boolean {
  const q = userText.toLowerCase().trim();
  return (
    /que faire|quoi faire|^help$|^aide$/.test(q) ||
    /\?$/.test(q) ||
    /^(et maintenant|ensuite|du coup|ok|d'accord)/.test(q)
  );
}

function answerShortQuestion(s: LineSnapshot, userText: string): string {
  if (wantsActionNotMenu(userText)) {
    return followUpAfterChoice(s, defaultIntentForContext(s));
  }
  return s.isEmpty ? emptyLineCTAs(s) : filledLineCTAs(s);
}

export function resolveIntentFromReply(reply: string): string | null {
  return detectChoiceIntent(reply);
}

/** Réponses génériques de l'ancien fallback — à remplacer par le fallback contextuel local. */
export function isStaleLineMentorFallback(text: string): boolean {
  return (
    /Pistes pour votre question/i.test(text) ||
    /que souhaitez-vous y écrire\s*\?/i.test(text) ||
    /est vide\s*[—–-]\s*que voulez-vous écrire/i.test(text) ||
    /Comprendre le contexte \(L'option "Lecture"\)/i.test(text) ||
    /Agir dans l'éditeur \(L'option "Modification"\)/i.test(text)
  );
}

export function buildLineMentorFallback(
  code: string,
  lineIndex: number,
  userText?: string
): string {
  const s = snapshot(code, lineIndex);
  const reply = userText?.trim();

  if (reply) {
    const intent = detectChoiceIntent(reply);
    if (intent) {
      if (intent === 'generic-choice') {
        return followUpAfterChoice(s, 'print');
      }
      return followUpAfterChoice(s, intent);
    }
    return answerShortQuestion(s, reply);
  }

  return s.isEmpty ? emptyLineCTAs(s) : filledLineCTAs(s);
}

export function parseLineIndexFromConcept(concept: string): number | null {
  const m = concept.match(/Ligne\s+(\d+)/i);
  return m ? Number(m[1]) - 1 : null;
}

export function extractStudentReply(userQuestion: string): string | undefined {
  const marker = "Réponse de l'élève :";
  const idx = userQuestion.indexOf(marker);
  if (idx === -1) return undefined;
  return userQuestion.slice(idx + marker.length).trim();
}

export function isLineMentorRequest(userQuestion: string, concept: string): boolean {
  return (
    /Mode mentor/i.test(userQuestion) ||
    /LIGNE VIDE|ligne cliquée|LIGNE \d+/i.test(userQuestion) ||
    /^Ligne \d+$/i.test(concept.trim())
  );
}
