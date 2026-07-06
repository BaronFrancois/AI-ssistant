/** Arbre de compétences Python: progression globale, sous-competences et liens aux étapes. */

export type HelpLevel = 'solo' | 'guided' | 'heavy';

/** Crédit maîtrise selon l'autonomie (100 % = sans aide). */
export const HELP_CREDIT: Record<HelpLevel, number> = {
  solo: 1,
  guided: 0.75,
  heavy: 0.5,
};

/** Sous-competence détaillée : ce qu'on sait FAIRE une fois acquise (data-first). */
export interface SkillTopic {
  name: string;
  detail: string;
}

export interface SkillModule {
  id: string;
  title: string;
  description: string;
  /** Résultat « je sais faire » vise par le module. */
  goal: string;
  /** Part du total 100 % si le module est valide entierement en solo. */
  weight: number;
  stepIds: string[];
  conceptIds: string[];
  /** Prerequis suggeres, non bloquants. */
  prerequisites?: string[];
  /** Etiquettes courtes (vue compacte). */
  lessons: string[];
  /** Sous-competences detaillees (vue data-first, détaillée). */
  topics: SkillTopic[];
}

export const PYTHON_SKILL_MODULES: SkillModule[] = [
  {
    id: 'syntax-basics',
    title: 'Syntaxe & lecture',
    description: 'Lire un fichier, reconnaitre instructions, espaces de bloc, commentaires et ordre ligne par ligne.',
    goal: 'Lire un script Python et suivre son exécution ligne par ligne.',
    weight: 6,
    stepIds: ['read-greeting', 'spot-execution-order', 'fix-indentation'],
    conceptIds: ['syntax-basics'],
    lessons: ['Ordre de lecture', 'Definitions vs appels', 'Indentation', 'Commentaires', 'Trace visuelle'],
    topics: [
      { name: "Ordre d'exécution", detail: 'Suivre le deroule de haut en bas et reperer ou ca saute (def, appels).' },
      { name: 'Definitions vs appels', detail: "Distinguer définir une fonction (def) et l'appeler." },
      { name: 'Indentation', detail: "Comprendre que les blocs sont delimites par l'indentation, pas des accolades." },
      { name: 'Commentaires & docstrings', detail: 'Annoter le code avec # et le documenter avec des docstrings.' },
      { name: 'print & f-strings', detail: 'Afficher des valeurs et insérer des variables dans un texte.' },
      { name: 'Erreurs de syntaxe', detail: 'Lire un SyntaxError et corriger parenthese ou deux-points manquants.' },
    ],
  },
  {
    id: 'variables',
    title: 'Variables & types simples',
    description: 'Affectation, noms, str/int/float/bool, conversions et f-strings.',
    goal: 'Stocker, nommer et convertir des données simples sans se tromper de type.',
    weight: 6,
    stepIds: ['understand-fstring', 'create-variable', 'read-user-input', 'convert-type'],
    conceptIds: ['variables'],
    prerequisites: ['syntax-basics'],
    lessons: ['Nommer une variable', 'Types simples', 'Conversions', 'Lire une entrée avec input()', 'f-strings', 'Valeur vs nom'],
    topics: [
      { name: 'Affectation & noms', detail: 'Créer des variables avec des noms clairs (snake_case).' },
      { name: 'str / int / float / bool', detail: 'Reconnaitre et choisir le bon type de base.' },
      { name: 'Conversions', detail: "Passer d'un type a l'autre (int(), str(), float()) sans casser." },
      { name: 'Opérateurs', detail: 'Calcul arithmetique, concatenation, comparaisons.' },
      { name: 'f-strings avancees', detail: 'Formater nombres, decimales, alignements.' },
      { name: 'None & référence', detail: 'Comprendre None et le nom qui pointe vers une valeur.' },
    ],
  },
  {
    id: 'control-flow',
    title: 'Conditions & boucles',
    description: 'if/elif/else, for, while, break/continue et raisonnement par cas.',
    goal: 'Faire prendre des decisions et répéter des actions au programme.',
    weight: 7,
    stepIds: ['branch-on-name', 'repeat-greetings', 'guard-empty-name'],
    conceptIds: ['loops', 'conditions'],
    prerequisites: ['variables'],
    lessons: ['Conditions', 'Boucle for', 'Boucle while', 'break/continue', 'Cas limites'],
    topics: [
      { name: 'if / elif / else', detail: 'Brancher le programme selon des cas.' },
      { name: 'Booleens & logique', detail: 'Combiner des conditions avec and / or / not.' },
      { name: 'Boucle for', detail: 'Parcourir une sequence element par element.' },
      { name: 'Boucle while', detail: "Répéter tant qu'une condition tient, sans boucle infinie." },
      { name: 'break / continue', detail: 'Sortir tot ou sauter un tour.' },
      { name: 'Cas limites', detail: 'Gerer liste vide, valeur nulle, bornes.' },
    ],
  },
  {
    id: 'collections',
    title: 'Collections',
    description: 'Listes, tuples, dictionnaires, sets, slicing, comprehensions et iteration.',
    goal: 'Organiser des groupes de données et les parcourir efficacement.',
    weight: 7,
    stepIds: ['build-name-list', 'count-with-dict', 'list-comprehension'],
    conceptIds: ['collections'],
    prerequisites: ['control-flow'],
    lessons: ['list / tuple', 'dict', 'set', 'slicing', 'comprehensions', 'Iteration'],
    topics: [
      { name: 'list & tuple', detail: 'Sequences ordonnees, mutables ou non.' },
      { name: 'dict', detail: 'Associer des cles a des valeurs.' },
      { name: 'set', detail: 'Ensembles uniques, union et intersection.' },
      { name: 'Slicing', detail: 'Decouper avec [start:stop:step].' },
      { name: 'Comprehensions', detail: 'Construire listes/dicts en une ligne lisible.' },
      { name: 'Iteration avancee', detail: 'enumerate, zip, items().' },
    ],
  },
  {
    id: 'functions',
    title: 'Fonctions & flux',
    description: "def, parametres, appels, return, portee et ordre d'exécution.",
    goal: 'Decouper un programme en fonctions reutilisables et testables.',
    weight: 8,
    stepIds: ['adapt-greeting', 'new-function', 'return-and-reuse', 'split-responsibilities'],
    conceptIds: ['functions'],
    prerequisites: ['variables'],
    lessons: ['Appeler une fonction', 'Parametres', 'return', 'Portee locale', 'Responsabilite unique'],
    topics: [
      { name: 'Définir & appeler', detail: 'def, arguments, valeur de retour.' },
      { name: 'Parametres', detail: 'Positionnels, nommes, valeurs par defaut, *args/**kwargs.' },
      { name: 'return', detail: 'Renvoyer un résultat plutôt que tout afficher.' },
      { name: 'Portee (scope)', detail: 'Local vs global, éviter les effets de bord.' },
      { name: 'Responsabilite unique', detail: 'Une fonction = une intention claire.' },
      { name: 'Lambdas & fonctions passees', detail: 'Petites fonctions, fonction en argument.' },
    ],
  },
  {
    id: 'files-errors',
    title: 'Fichiers & erreurs',
    description: 'Lire/ecrire des fichiers, interpreter une traceback et gerer les exceptions.',
    goal: 'Lire/ecrire des fichiers et gerer les erreurs sans masquer les bugs.',
    weight: 7,
    stepIds: ['trigger-error', 'handle-missing-file', 'read-json-config', 'write-output-file'],
    conceptIds: ['exceptions', 'files'],
    prerequisites: ['functions'],
    lessons: ['open/read/write', 'Pathlib', 'JSON', 'Traceback', 'try/except', 'Erreurs metier'],
    topics: [
      { name: 'open / read / write', detail: 'Lire et écrire du texte avec with.' },
      { name: 'pathlib', detail: 'Manipuler les chemins de facon portable.' },
      { name: 'JSON', detail: 'Charger et sauvegarder des données structurees.' },
      { name: 'Lire un traceback', detail: "Trouver le type d'erreur et la ligne fautive." },
      { name: 'try / except / finally', detail: 'Attraper les erreurs proprement.' },
      { name: 'Exceptions metier', detail: 'Lever des erreurs explicites avec raise.' },
    ],
  },
  {
    id: 'oop',
    title: 'Programmation objet',
    description: 'Classes, instances, attributs, méthodes, dataclasses, heritage et composition.',
    goal: 'Modeliser des concepts du domaine avec des classes claires.',
    weight: 7,
    stepIds: ['create-user-class', 'add-method', 'use-dataclass'],
    conceptIds: ['oop'],
    prerequisites: ['functions', 'collections'],
    lessons: ['class', 'instance', 'méthodes', 'dataclass', 'composition', 'Heritage prudent'],
    topics: [
      { name: 'class & instance', detail: 'Définir un modèle et créer des objets.' },
      { name: 'Attributs & __init__', detail: "État d'un objet et constructeur." },
      { name: 'Methodes & self', detail: "Comportements lies a l'objet." },
      { name: 'dataclasses', detail: 'Classes de données concises.' },
      { name: 'Composition', detail: 'Assembler des objets plutôt que tout heriter.' },
      { name: 'Heritage & dunder', detail: '__str__, __eq__, et quand heriter.' },
    ],
  },
  {
    id: 'modules-packaging',
    title: 'Modules & packaging',
    description: 'Imports, environnements, pip, pyproject, structure de projet et dependances.',
    goal: 'Structurer un projet en modules avec des dependances maitrisees.',
    weight: 5,
    stepIds: ['split-module', 'import-helper', 'define-requirements'],
    conceptIds: ['modules'],
    prerequisites: ['functions'],
    lessons: ['import', 'venv', 'pip', 'requirements.txt', 'pyproject.toml', 'structure package'],
    topics: [
      { name: 'import', detail: 'Reutiliser du code entre fichiers.' },
      { name: 'Modules & packages', detail: 'Organiser en dossiers avec __init__.' },
      { name: 'venv', detail: "Isoler les dependances d'un projet." },
      { name: 'pip & requirements.txt', detail: 'Installer et figer des dependances.' },
      { name: 'pyproject.toml', detail: 'Decrire le projet de facon moderne.' },
      { name: '__main__', detail: "if __name__ == '__main__' : point d'entrée." },
    ],
  },
  {
    id: 'typing-contracts',
    title: 'Typing & contrats',
    description: 'Type hints, Optional/Union, generics, Protocol, validation et lecture des signatures.',
    goal: 'Annoter le code pour le rendre sur, lisible et auto-documente.',
    weight: 5,
    stepIds: ['annotate-function', 'model-with-pydantic', 'protocol-contract'],
    conceptIds: ['typing'],
    prerequisites: ['functions', 'collections'],
    lessons: ['annotations', 'mypy/pyright', 'Protocol', 'Pydantic', 'signatures', 'Contrats API'],
    topics: [
      { name: 'Annotations', detail: 'Typer arguments et valeurs de retour.' },
      { name: 'Optional / Union', detail: 'Decrire les valeurs possibles (et None).' },
      { name: 'Generics & Sequence', detail: 'Typer listes, dicts, generiques.' },
      { name: 'Protocol', detail: 'Contrats par duck typing structurel.' },
      { name: 'mypy / pyright', detail: 'Vérifier les types statiquement.' },
      { name: 'Pydantic', detail: "Valider des données a l'exécution." },
    ],
  },
  {
    id: 'tests-tdd',
    title: 'Tests & TDD',
    description: 'pytest, assertions, fixtures, mocks, couverture et cycle rouge-vert-refactor.',
    goal: 'Prouver que le code marche et le faire evoluer sans peur.',
    weight: 8,
    stepIds: ['write-first-test', 'test-edge-case', 'fixture-and-mock', 'red-green-refactor'],
    conceptIds: ['tests', 'tdd'],
    prerequisites: ['functions', 'files-errors'],
    lessons: ['assert', 'pytest', 'fixtures', 'mocks', 'coverage', 'TDD', 'Refactor'],
    topics: [
      { name: 'assert', detail: 'Exprimer une attente verifiable.' },
      { name: 'pytest', detail: 'Lancer et organiser des tests.' },
      { name: 'Fixtures', detail: 'Preparer un contexte de test reutilisable.' },
      { name: 'Mocks', detail: 'Isoler reseau, temps, hasard.' },
      { name: 'Couverture', detail: 'Mesurer ce qui est teste.' },
      { name: 'Cycle TDD', detail: 'Rouge -> vert -> refactor.' },
    ],
  },
  {
    id: 'debug-quality',
    title: 'Debug & qualité',
    description: 'Debugger, logs, lint, formatting, refactoring, lisibilité et dette technique.',
    goal: 'Diagnostiquer, nettoyer et garder un code lisible dans le temps.',
    weight: 5,
    stepIds: ['add-logging', 'use-debugger', 'format-and-lint', 'refactor-duplication'],
    conceptIds: ['debugging', 'quality'],
    prerequisites: ['tests-tdd'],
    lessons: ['breakpoints', 'logging', 'ruff', 'black', 'pyright', 'refactoring'],
    topics: [
      { name: 'Breakpoints & debugger', detail: "Inspecter l'état pas a pas." },
      { name: 'logging', detail: 'Tracer sans print() sauvage.' },
      { name: 'ruff / lint', detail: 'Reperer erreurs et mauvaises odeurs.' },
      { name: 'black / format', detail: 'Formatage automatique cohérent.' },
      { name: 'Refactoring', detail: 'Améliorer sans changer le comportement.' },
      { name: 'Dette technique', detail: 'Reperer et réduire la complexité.' },
    ],
  },
  {
    id: 'data-python',
    title: 'Data Python',
    description: 'CSV/JSON, pandas, numpy, nettoyage, groupby, visualisation et notebooks.',
    goal: 'Charger, nettoyer et analyser des données reelles.',
    weight: 7,
    stepIds: ['read-csv-clean', 'aggregate-data', 'plot-result', 'notebook-to-script'],
    conceptIds: ['pandas', 'data'],
    prerequisites: ['collections', 'files-errors'],
    lessons: ['csv/json', 'pandas', 'numpy', 'groupby', 'matplotlib', 'Notebook vers script'],
    topics: [
      { name: 'csv / json', detail: 'Lire des données tabulaires et structurees.' },
      { name: 'pandas DataFrame', detail: 'Manipuler des tables (filtres, colonnes).' },
      { name: 'numpy', detail: 'Calcul vectoriel rapide.' },
      { name: 'Nettoyage', detail: 'Gerer valeurs manquantes et types.' },
      { name: 'groupby & agregation', detail: 'Resumer par categorie.' },
      { name: 'Visualisation', detail: 'matplotlib pour voir les résultats.' },
    ],
  },
  {
    id: 'web-api',
    title: 'Web & API',
    description: 'HTTP, requests, FastAPI, schemas, auth simple, erreurs API et pagination.',
    goal: 'Consommer et exposer des services web fiables.',
    weight: 6,
    stepIds: ['call-http-api', 'build-fastapi-route', 'validate-api-schema', 'handle-auth-pagination'],
    conceptIds: ['web', 'api'],
    prerequisites: ['typing-contracts', 'files-errors'],
    lessons: ['HTTP', 'requests/httpx', 'FastAPI', 'schemas', 'auth', 'pagination', 'Erreurs API'],
    topics: [
      { name: 'HTTP', detail: 'Methodes, statuts, en-tetes.' },
      { name: 'requests / httpx', detail: 'Appeler une API et lire la réponse.' },
      { name: 'FastAPI', detail: 'Exposer des routes typees.' },
      { name: 'Schemas', detail: 'Valider entrées/sorties (pydantic).' },
      { name: 'Auth simple', detail: 'Cles, tokens, en-tetes.' },
      { name: 'Erreurs & pagination', detail: 'Gerer 4xx/5xx et grandes listes.' },
    ],
  },
  {
    id: 'async-python',
    title: 'Async & concurrence',
    description: 'async/await, asyncio, taches, timeouts, queues et limites de concurrence.',
    goal: 'Gerer des taches simultanees sans bloquer le programme.',
    weight: 4,
    stepIds: ['await-http-calls', 'limit-concurrency', 'handle-timeouts'],
    conceptIds: ['async'],
    prerequisites: ['web-api'],
    lessons: ['async def', 'await', 'gather', 'TaskGroup', 'timeout', 'queue'],
    topics: [
      { name: 'async / await', detail: 'Écrire des coroutines.' },
      { name: 'asyncio', detail: "Boucle d'evenements et taches." },
      { name: 'gather / TaskGroup', detail: 'Lancer plusieurs taches en parallele.' },
      { name: 'Timeouts', detail: 'Borner les operations lentes.' },
      { name: 'Limiter la concurrence', detail: 'Semaphores, files (queue).' },
      { name: 'Pieges', detail: 'Ne pas bloquer la boucle (CPU, I/O sync).' },
    ],
  },
  {
    id: 'databases',
    title: 'Bases de données',
    description: 'SQLite/Postgres, SQL, ORM, migrations, transactions et modelisation.',
    goal: 'Persister et interroger des données de facon fiable.',
    weight: 5,
    stepIds: ['query-sqlite', 'model-postgres-table', 'use-sqlalchemy-session', 'migration-basics'],
    conceptIds: ['databases'],
    prerequisites: ['web-api'],
    lessons: ['SQL', 'sqlite', 'Postgres', 'SQLAlchemy', 'transactions', 'migrations'],
    topics: [
      { name: 'SQL de base', detail: 'SELECT / INSERT / UPDATE / DELETE.' },
      { name: 'sqlite', detail: 'Base locale sans serveur.' },
      { name: 'Postgres', detail: 'Base serveur de production.' },
      { name: 'SQLAlchemy', detail: 'ORM et sessions.' },
      { name: 'Transactions', detail: 'Tout-ou-rien, integrite.' },
      { name: 'Migrations', detail: 'Faire evoluer le schéma.' },
    ],
  },
  {
    id: 'frameworks-deploy',
    title: 'Frameworks & production',
    description: 'Django, FastAPI avance, CLI, jobs, Docker, CI/CD, monitoring et sécurité.',
    goal: 'Livrer un service maintenable et observable en production.',
    weight: 7,
    stepIds: ['django-crud-view', 'background-job', 'dockerize-service', 'ci-cd-render', 'monitoring-security'],
    conceptIds: ['frameworks', 'deployment'],
    prerequisites: ['tests-tdd', 'web-api', 'databases'],
    lessons: ['Django', 'FastAPI avance', 'Typer', 'Jobs', 'Docker', 'CI/CD', 'Render', 'monitoring', 'sécurité'],
    topics: [
      { name: 'Django', detail: 'Framework complet (ORM, admin).' },
      { name: 'FastAPI avance', detail: 'Dependances, middlewares.' },
      { name: 'CLI (Typer)', detail: 'Outils en ligne de commande.' },
      { name: 'Jobs & taches de fond', detail: 'Travaux planifies ou asynchrones.' },
      { name: 'Docker', detail: "Empaqueter l'app de facon reproductible." },
      { name: 'CI/CD & monitoring', detail: 'Tests auto, deploiement, observabilite, sécurité.' },
    ],
  },
];

export function getModuleForStep(stepId: string): SkillModule | undefined {
  return PYTHON_SKILL_MODULES.find((m) => m.stepIds.includes(stepId));
}

export function getModuleById(moduleId: string): SkillModule | undefined {
  return PYTHON_SKILL_MODULES.find((m) => m.id === moduleId);
}

export interface StepCompletionRecord {
  stepId: string;
  helpLevel: HelpLevel;
  completedAt: number;
}

function stepShareInModule(module: SkillModule): number {
  if (module.stepIds.length === 0) return 0;
  return module.weight / module.stepIds.length;
}

export function getModuleCreditedPoints(
  module: SkillModule,
  records: StepCompletionRecord[]
): number {
  let credited = 0;
  for (const stepId of module.stepIds) {
    const rec = records.find((r) => r.stepId === stepId);
    if (!rec) continue;
    credited += stepShareInModule(module) * HELP_CREDIT[rec.helpLevel];
  }
  return credited;
}

export function getModuleMasteryPercent(
  moduleId: string,
  records: StepCompletionRecord[]
): { credited: number; max: number; ratio: number } {
  const mod = getModuleById(moduleId);
  if (!mod || mod.stepIds.length === 0) {
    return { credited: 0, max: mod?.weight ?? 0, ratio: 0 };
  }
  const credited = getModuleCreditedPoints(mod, records);
  return {
    credited: Math.round(credited * 10) / 10,
    max: mod.weight,
    ratio: mod.weight > 0 ? credited / mod.weight : 0,
  };
}

export function getGlobalMasteryPercent(records: StepCompletionRecord[]): number {
  const total = PYTHON_SKILL_MODULES.reduce(
    (sum, mod) => sum + getModuleCreditedPoints(mod, records),
    0
  );
  return Math.round(Math.min(100, total));
}

export function inferHelpLevel(opts: {
  usedLineMentor?: boolean;
  mentorChoiceCount?: number;
  usedReveal?: boolean;
  usedCoachHint?: boolean;
}): HelpLevel {
  if (opts.usedReveal) return 'heavy';
  if (opts.usedLineMentor || (opts.mentorChoiceCount ?? 0) > 0 || opts.usedCoachHint) {
    return 'guided';
  }
  return 'solo';
}

export function isConceptMastered(
  conceptId: string,
  records: StepCompletionRecord[],
  threshold = 0.85
): boolean {
  const mod = PYTHON_SKILL_MODULES.find((m) => m.conceptIds.includes(conceptId));
  if (!mod) return false;
  const { ratio } = getModuleMasteryPercent(mod.id, records);
  return ratio >= threshold;
}
