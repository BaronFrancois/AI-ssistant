import { DidacticLevel } from '../../types';

export type ChallengeType = 'explore' | 'modify' | 'adapt' | 'fix-error';

export interface CurriculumStep {
  id: string;
  levelMin: DidacticLevel;
  title: string;
  instruction: string;
  challengeType: ChallengeType;
  verify?: (code: string, stdout: string) => boolean;
}

export interface GlobalObjective {
  id: string;
  title: string;
  hiddenLabel?: string;
  conceptIds: string[];
  steps: CurriculumStep[];
}

const hasCode =
  (...patterns: RegExp[]) =>
  (code: string) =>
    patterns.every((pattern) => pattern.test(code));

const hasCodeOr =
  (...patterns: RegExp[]) =>
  (code: string) =>
    patterns.some((pattern) => pattern.test(code));

const hasCodeAndOutput =
  (codePattern: RegExp, outputPattern: RegExp) =>
  (code: string, stdout: string) =>
    codePattern.test(code) && outputPattern.test(stdout);

function hasFunctionDefinitionAndCall(functionName: string, code: string): boolean {
  const lines = code.split('\n');
  const defIndex = lines.findIndex((line) =>
    new RegExp(`^\\s*def\\s+${functionName}\\s*\\(`).test(line)
  );
  if (defIndex < 0) return false;
  return lines.some(
    (line, index) =>
      index !== defIndex &&
      new RegExp(`\\b${functionName}\\s*\\(`).test(line) &&
      !line.trimStart().startsWith('#')
  );
}

export const GLOBAL_OBJECTIVES: GlobalObjective[] = [
  {
    id: 'syntax-basics',
    title: 'Lire un script Python',
    hiddenLabel: 'Socle debutant',
    conceptIds: ['syntax-basics'],
    steps: [
      {
        id: 'read-greeting',
        levelMin: 1,
        title: 'Lire le script de haut en bas',
        instruction:
          'Survolez le fichier, repérez la définition def, puis la ligne qui appelle la fonction.',
        challengeType: 'explore',
      },
      {
        id: 'spot-execution-order',
        levelMin: 1,
        title: "Reperer l'ordre d'exécution",
        instruction:
          "Expliquez quelle ligne est lue comme définition et quelle ligne déclenche vraiment l'affichage.",
        challengeType: 'explore',
        verify: hasCode(/def\s+dire_bonjour\s*\(/, /dire_bonjour\s*\(\s*["']/),
      },
      {
        id: 'fix-indentation',
        levelMin: 2,
        title: 'Comprendre les espaces de bloc',
        instruction:
          'Ajoutez puis corrigez les espaces au debut des lignes pour voir comment Python sait ce qui appartient a la fonction.',
        challengeType: 'fix-error',
        verify: hasCode(/def\s+\w+\s*\([^)]*\):\r?\n\s{2,}\S/),
      },
    ],
  },
  {
    id: 'variables',
    title: 'Variables et types simples',
    hiddenLabel: 'Nommer, stocker, transformer',
    conceptIds: ['variables'],
    steps: [
      {
        id: 'understand-fstring',
        levelMin: 2,
        title: 'Comprendre la f-string',
        instruction:
          'Sélectionnez `{nom}` : le mot dans les accolades vient de la variable reçue par la fonction.',
        challengeType: 'explore',
        verify: (code) => /f["'][^"'\n]*\{\s*\w+/.test(code) || code.includes('{nom}'),
      },
      {
        id: 'create-variable',
        levelMin: 2,
        title: 'Créer une variable claire',
        instruction:
          'Créez une variable avec un nom lisible, puis reutilisez-la au lieu de recopier une valeur.',
        challengeType: 'modify',
        verify: hasCode(/\b[a-zA-Z_]\w*\s*=(?!=)\s*\S/),
      },
      {
        id: 'read-user-input',
        levelMin: 2,
        title: 'Lire une entrée utilisateur',
        instruction:
          'Demandez une information avec input() (ex. le prenom), stockez-la dans une variable puis affichez-la.',
        challengeType: 'modify',
        verify: hasCode(/\b\w+\s*=\s*input\s*\(/),
      },
      {
        id: 'convert-type',
        levelMin: 3,
        title: 'Convertir un type',
        instruction:
          'Transformez une valeur avec str(), int(), float() ou bool() et observez le résultat.',
        challengeType: 'modify',
        verify: hasCodeOr(/\bstr\s*\(/, /\bint\s*\(/, /\bfloat\s*\(/, /\bbool\s*\(/),
      },
    ],
  },
  {
    id: 'control-flow',
    title: 'Conditions et boucles',
    hiddenLabel: 'Choisir et répéter',
    conceptIds: ['conditions', 'loops'],
    steps: [
      {
        id: 'branch-on-name',
        levelMin: 2,
        title: 'Ajouter une condition',
        instruction:
          'Ajoutez un if/else pour changer le message selon le nom fourni.',
        challengeType: 'adapt',
        verify: hasCode(/if\s+.+:/, /else\s*:/),
      },
      {
        id: 'repeat-greetings',
        levelMin: 2,
        title: 'Répéter avec for',
        instruction:
          'Faites saluer plusieurs personnes avec une boucle for au lieu de copier-coller les appels.',
        challengeType: 'adapt',
        verify: hasCode(/for\s+\w+\s+in\s+.+:/),
      },
      {
        id: 'guard-empty-name',
        levelMin: 3,
        title: 'Gerer le cas vide',
        instruction:
          'Ajoutez une protection si le nom est vide, afin de raisonner par cas.',
        challengeType: 'adapt',
        verify: hasCodeOr(/if\s+not\s+\w+\s*:/, /if\s+\w+\s*==\s*["']["']\s*:/),
      },
    ],
  },
  {
    id: 'collections',
    title: 'Collections',
    hiddenLabel: 'Manipuler plusieurs valeurs',
    conceptIds: ['collections'],
    steps: [
      {
        id: 'build-name-list',
        levelMin: 2,
        title: 'Construire une liste',
        instruction:
          'Stockez plusieurs noms dans une liste, puis parcourez-la avec une boucle.',
        challengeType: 'adapt',
        verify: hasCode(/\w+\s*=\s*\[[\s\S]*\]/, /for\s+\w+\s+in\s+\w+\s*:/),
      },
      {
        id: 'count-with-dict',
        levelMin: 3,
        title: 'Compter avec un dictionnaire',
        instruction:
          'Utilisez un dict pour associer une cle a une valeur, par exemple un nom et un compteur.',
        challengeType: 'adapt',
        verify: hasCodeOr(/\w+\s*=\s*\{[\s\S]*\}/, /\.get\s*\(/, /Counter\s*\(/),
      },
      {
        id: 'list-comprehension',
        levelMin: 3,
        title: 'Transformer avec comprehension',
        instruction:
          'Remplacez une petite boucle de transformation par une list comprehension lisible.',
        challengeType: 'modify',
        verify: hasCode(/\[[^\]]*?\bfor\s+\w+\s+in\b[\s\S]*?\]/),
      },
    ],
  },
  {
    id: 'functions',
    title: 'Fonctions et flux',
    hiddenLabel: 'Écrire puis appeler',
    conceptIds: ['functions'],
    steps: [
      {
        id: 'adapt-greeting',
        levelMin: 3,
        title: 'Adapter la salutation',
        instruction:
          'Modifiez l\'appel `dire_bonjour("Développeur")` pour saluer Alice, puis exécutez.',
        challengeType: 'adapt',
        verify: hasCodeAndOutput(/dire_bonjour\s*\(\s*["']Alice["']\s*\)/i, /alice/i),
      },
      {
        id: 'new-function',
        levelMin: 3,
        title: 'Créer votre variante',
        instruction:
          'Créez `dire_au_revoir(nom)` sur le même modèle, puis appelez-la.',
        challengeType: 'adapt',
        verify: (code) => hasFunctionDefinitionAndCall('dire_au_revoir', code),
      },
      {
        id: 'return-and-reuse',
        levelMin: 3,
        title: 'Retourner puis réutiliser',
        instruction:
          'Stockez le retour d\'une fonction dans une variable, puis réutilisez cette variable.',
        challengeType: 'adapt',
        verify: hasCode(/\b\w+\s*=\s*\w+\s*\([^)]*\)/, /return\s+.+/),
      },
      {
        id: 'split-responsibilities',
        levelMin: 3,
        title: 'Separer deux responsabilites',
        instruction:
          'Isolez la construction du message dans une fonction, et gardez l\'affichage dans une autre.',
        challengeType: 'modify',
        verify: hasCode(/def\s+(construire|créer|format).*message\s*\(/i, /def\s+dire_bonjour\s*\(/),
      },
    ],
  },
  {
    id: 'files-errors',
    title: 'Fichiers et erreurs',
    hiddenLabel: 'Lire, écrire, diagnostiquer',
    conceptIds: ['exceptions', 'files'],
    steps: [
      {
        id: 'trigger-error',
        levelMin: 2,
        title: 'Observer une erreur',
        instruction:
          'Quand une erreur apparait, lisez la dernière ligne de traceback avant de corriger.',
        challengeType: 'fix-error',
      },
      {
        id: 'handle-missing-file',
        levelMin: 3,
        title: 'Gerer un fichier absent',
        instruction:
          'Ajoutez un try/except FileNotFoundError pour transformer une erreur brute en message utile.',
        challengeType: 'fix-error',
        verify: hasCode(/try\s*:/, /except\s+FileNotFoundError\b/),
      },
      {
        id: 'read-json-config',
        levelMin: 3,
        title: 'Lire une configuration JSON',
        instruction:
          'Chargez un petit fichier JSON et utilisez une valeur de configuration dans le programme.',
        challengeType: 'adapt',
        verify: hasCode(/import\s+json|from\s+json\s+import/i, /json\.loads?\s*\(/),
      },
      {
        id: 'write-output-file',
        levelMin: 3,
        title: 'Écrire un fichier résultat',
        instruction:
          'Ecrivez une sortie dans un fichier avec open(..., "w") ou Path.write_text().',
        challengeType: 'adapt',
        verify: hasCodeOr(/open\s*\([^)]*["']w["']/, /\.write_text\s*\(/),
      },
    ],
  },
  {
    id: 'oop',
    title: 'Programmation objet',
    hiddenLabel: 'Modeliser un domaine',
    conceptIds: ['oop'],
    steps: [
      {
        id: 'create-user-class',
        levelMin: 3,
        title: 'Créer une classe metier',
        instruction:
          'Créez une classe simple pour representer un utilisateur, une leçon ou une progression.',
        challengeType: 'adapt',
        verify: hasCode(/class\s+\w+/, /self\./),
      },
      {
        id: 'add-method',
        levelMin: 3,
        title: 'Ajouter une méthode',
        instruction:
          'Ajoutez une méthode qui utilise les attributs de l\'instance plutôt qu\'une variable globale.',
        challengeType: 'adapt',
        verify: hasCode(/def\s+\w+\s*\(\s*self\b/, /self\.\w+/),
      },
      {
        id: 'use-dataclass',
        levelMin: 3,
        title: 'Simplifier avec dataclass',
        instruction:
          'Transformez une classe de données en dataclass pour clarifier les champs.',
        challengeType: 'modify',
        verify: hasCode(/@dataclass|from\s+dataclasses\s+import\s+dataclass/),
      },
    ],
  },
  {
    id: 'modules-packaging',
    title: 'Modules et packaging',
    hiddenLabel: 'Structurer un projet',
    conceptIds: ['modules'],
    steps: [
      {
        id: 'split-module',
        levelMin: 3,
        title: 'Extraire un module',
        instruction:
          'Deplacez une fonction dans un fichier sépare et importez-la depuis le script principal.',
        challengeType: 'modify',
        verify: hasCodeOr(/from\s+\w+\s+import\s+\w+/, /import\s+\w+/),
      },
      {
        id: 'import-helper',
        levelMin: 3,
        title: 'Importer un helper local',
        instruction:
          'Créez un helper local, par exemple utils.py, puis appelez-le depuis main.py.',
        challengeType: 'adapt',
        verify: hasCodeOr(/from\s+utils\s+import\s+\w+/, /import\s+utils/),
      },
      {
        id: 'define-requirements',
        levelMin: 3,
        title: 'Declarer les dependances',
        instruction:
          'Identifiez ce qui doit aller dans requirements.txt ou pyproject.toml pour refaire le projet ailleurs.',
        challengeType: 'explore',
      },
    ],
  },
  {
    id: 'typing-contracts',
    title: 'Typing et contrats',
    hiddenLabel: 'Rendre les intentions explicites',
    conceptIds: ['typing'],
    steps: [
      {
        id: 'annotate-function',
        levelMin: 3,
        title: 'Annoter une fonction',
        instruction:
          'Ajoutez des types aux parametres et au retour d\'une fonction importante.',
        challengeType: 'modify',
        verify: hasCode(/def\s+\w+\s*\([^)]*\w+\s*:\s*[A-Za-z_][\w\[\], |.]*\)\s*->\s*[A-Za-z_][\w\[\], |.]*\s*:/),
      },
      {
        id: 'model-with-pydantic',
        levelMin: 3,
        title: 'Valider un modèle',
        instruction:
          'Utilisez un modèle Pydantic ou equivalent pour valider des données d\'entrée.',
        challengeType: 'adapt',
        verify: hasCodeOr(/BaseModel/, /pydantic/i),
      },
      {
        id: 'protocol-contract',
        levelMin: 3,
        title: 'Lire un contrat Protocol',
        instruction:
          'Repérez ou écrivez un Protocol pour decrire ce qu\'un objet doit savoir faire.',
        challengeType: 'explore',
        verify: hasCodeOr(/\bProtocol\b/, /from\s+typing\s+import[\s\S]*Protocol/),
      },
    ],
  },
  {
    id: 'tests-tdd',
    title: 'Tests et TDD',
    hiddenLabel: 'Prouver avant de changer',
    conceptIds: ['tests', 'tdd'],
    steps: [
      {
        id: 'write-first-test',
        levelMin: 3,
        title: 'Écrire un premier test',
        instruction:
          'Ajoutez un test pytest minimal avec une assertion claire.',
        challengeType: 'adapt',
        verify: hasCode(/def\s+test_\w+\s*\(/, /\bassert\b/),
      },
      {
        id: 'test-edge-case',
        levelMin: 3,
        title: 'Tester un cas limite',
        instruction:
          'Ajoutez un test pour le cas vide, une erreur attendue ou une valeur inhabituelle.',
        challengeType: 'adapt',
        verify: hasCodeOr(/pytest\.raises\s*\(/, /parametrize\s*\(/, /def\s+test_\w*(vide|empty|edge|limite|zéro|none)/i),
      },
      {
        id: 'fixture-and-mock',
        levelMin: 3,
        title: 'Isoler avec fixture ou mock',
        instruction:
          'Utilisez une fixture, monkeypatch ou Mock pour tester sans dependance externe.',
        challengeType: 'adapt',
        verify: hasCodeOr(/@pytest\.fixture/, /\bmonkeypatch\b/, /\bMock\s*\(/),
      },
      {
        id: 'red-green-refactor',
        levelMin: 3,
        title: 'Pratiquer rouge-vert-refactor',
        instruction:
          'Formulez le cycle : test qui échoue, correction minimale, puis refactor lisible.',
        challengeType: 'explore',
      },
    ],
  },
  {
    id: 'debug-quality',
    title: 'Debug et qualité',
    hiddenLabel: 'Comprendre avant de modifier',
    conceptIds: ['debugging', 'quality'],
    steps: [
      {
        id: 'add-logging',
        levelMin: 3,
        title: 'Ajouter des logs utiles',
        instruction:
          'Ajoutez logging pour observer un flux sans saturer le terminal.',
        challengeType: 'adapt',
        verify: hasCodeOr(/import\s+logging/, /logging\.\w+\s*\(/),
      },
      {
        id: 'use-debugger',
        levelMin: 3,
        title: 'Faire une pause debugger',
        instruction:
          'Placez un breakpoint() ou expliquez ou le placer pour vérifier une hypothese.',
        challengeType: 'explore',
        verify: hasCodeOr(/breakpoint\s*\(/, /\bpdb\./),
      },
      {
        id: 'format-and-lint',
        levelMin: 3,
        title: 'Formater et linter',
        instruction:
          'Repérez ce que black/ruff/pyright verifieraient dans le fichier.',
        challengeType: 'explore',
      },
      {
        id: 'refactor-duplication',
        levelMin: 3,
        title: 'Réduire une duplication',
        instruction:
          'Remplacez deux blocs similaires par une fonction, une boucle ou une donnée.',
        challengeType: 'modify',
        verify: hasCode(/def\s+\w+\s*\(/, /for\s+\w+\s+in\s+.+:/),
      },
    ],
  },
  {
    id: 'data-python',
    title: 'Data Python',
    hiddenLabel: 'Nettoyer et analyser',
    conceptIds: ['pandas', 'data'],
    steps: [
      {
        id: 'read-csv-clean',
        levelMin: 3,
        title: 'Lire et nettoyer un CSV',
        instruction:
          'Chargez un CSV avec pandas ou csv, puis nettoyez une colonne.',
        challengeType: 'adapt',
        verify: hasCodeOr(/pd\.read_csv\s*\(/, /csv\.DictReader/, /\.dropna\s*\(/),
      },
      {
        id: 'aggregate-data',
        levelMin: 3,
        title: 'Agreger des données',
        instruction:
          'Calculez un total, une moyenne, un groupby ou un value_counts.',
        challengeType: 'adapt',
        verify: hasCodeOr(/\.groupby\s*\(/, /\.value_counts\s*\(/, /\.mean\s*\(/, /\.sum\s*\(/),
      },
      {
        id: 'plot-result',
        levelMin: 3,
        title: 'Visualiser un résultat',
        instruction:
          'Produisez un graphique simple avec matplotlib, pandas.plot ou seaborn.',
        challengeType: 'adapt',
        verify: hasCodeOr(/matplotlib|pyplot|plt\./, /\.plot\s*\(/, /seaborn|sns\./i),
      },
      {
        id: 'notebook-to-script',
        levelMin: 3,
        title: 'Passer du notebook au script',
        instruction:
          'Ajoutez un point d\'entrée main pour transformer une exploration en script rejouable.',
        challengeType: 'modify',
        verify: hasCode(/if\s+__name__\s*==\s*["']__main__["']\s*:/),
      },
    ],
  },
  {
    id: 'web-api',
    title: 'Web et API',
    hiddenLabel: 'Dialoguer avec un service',
    conceptIds: ['web', 'api'],
    steps: [
      {
        id: 'call-http-api',
        levelMin: 3,
        title: 'Appeler une API HTTP',
        instruction:
          'Faites un appel GET avec requests ou httpx, puis lisez le code de statut.',
        challengeType: 'adapt',
        verify: hasCodeOr(/requests\.get\s*\(/, /httpx\.get\s*\(/, /\.status_code\b/),
      },
      {
        id: 'build-fastapi-route',
        levelMin: 3,
        title: 'Créer une route FastAPI',
        instruction:
          'Exposez une fonction via une route FastAPI simple.',
        challengeType: 'adapt',
        verify: hasCode(/FastAPI\s*\(/, /@app\.(get|post|put|delete)\s*\(/),
      },
      {
        id: 'validate-api-schema',
        levelMin: 3,
        title: 'Valider schéma entrée/sortie',
        instruction:
          'Ajoutez un modèle de requete/reponse pour éviter les données implicites.',
        challengeType: 'adapt',
        verify: hasCodeOr(/response_model\s*=/, /BaseModel/, /pydantic/i),
      },
      {
        id: 'handle-auth-pagination',
        levelMin: 3,
        title: 'Auth et pagination',
        instruction:
          'Repérez comment passer un token et parcourir plusieurs pages de résultats.',
        challengeType: 'explore',
        verify: hasCodeOr(/Authorization|Bearer/i, /\b(page|cursor|next)\b/i),
      },
    ],
  },
  {
    id: 'async-python',
    title: 'Async et concurrence',
    hiddenLabel: 'Attendre sans bloquer',
    conceptIds: ['async'],
    steps: [
      {
        id: 'await-http-calls',
        levelMin: 3,
        title: 'Utiliser async/await',
        instruction:
          'Ecrivez une fonction async et attendez un appel reseau ou une tache.',
        challengeType: 'adapt',
        verify: hasCode(/async\s+def\s+\w+/, /\bawait\b/),
      },
      {
        id: 'limit-concurrency',
        levelMin: 3,
        title: 'Limiter la concurrence',
        instruction:
          'Utilisez Semaphore, gather ou TaskGroup sans lancer un nombre illimite de taches.',
        challengeType: 'adapt',
        verify: hasCodeOr(/Semaphore\s*\(/, /asyncio\.gather\s*\(/, /TaskGroup\s*\(/),
      },
      {
        id: 'handle-timeouts',
        levelMin: 3,
        title: 'Gerer timeouts et annulation',
        instruction:
          'Ajoutez un timeout ou une gestion CancelledError/TimeoutError.',
        challengeType: 'fix-error',
        verify: hasCodeOr(/timeout/i, /TimeoutError/, /CancelledError/, /wait_for\s*\(/),
      },
    ],
  },
  {
    id: 'databases',
    title: 'Bases de données',
    hiddenLabel: 'Persistant local puis preprod',
    conceptIds: ['databases'],
    steps: [
      {
        id: 'query-sqlite',
        levelMin: 3,
        title: 'Faire une requete SQLite',
        instruction:
          'Créez une table locale ou exécutez un SELECT avec sqlite3.',
        challengeType: 'adapt',
        verify: hasCodeOr(/sqlite3/, /\bSELECT\b/i, /\.execute\s*\(/),
      },
      {
        id: 'model-postgres-table',
        levelMin: 3,
        title: 'Modeliser une table Postgres',
        instruction:
          'Decrivez une table utilisateur/progression et ses colonnes principales.',
        challengeType: 'adapt',
        verify: hasCodeOr(/postgres/i, /CREATE\s+TABLE/i, /mapped_column|Column\s*\(/),
      },
      {
        id: 'use-sqlalchemy-session',
        levelMin: 3,
        title: 'Utiliser une session ORM',
        instruction:
          'Lisez ou écrivez une entite via SQLAlchemy, en fermant correctement la session.',
        challengeType: 'adapt',
        verify: hasCodeOr(/Session\s*\(/, /sessionmaker\s*\(/, /select\s*\(/),
      },
      {
        id: 'migration-basics',
        levelMin: 3,
        title: 'Comprendre les migrations',
        instruction:
          'Expliquez ou écrivez une migration Alembic simple : upgrade et rollback.',
        challengeType: 'explore',
        verify: hasCodeOr(/alembic/i, /upgrade\s*\(/, /downgrade\s*\(/, /migration/i),
      },
    ],
  },
  {
    id: 'frameworks-deploy',
    title: 'Frameworks et production',
    hiddenLabel: 'Du script au service',
    conceptIds: ['frameworks', 'deployment'],
    steps: [
      {
        id: 'django-crud-view',
        levelMin: 3,
        title: 'Comprendre un CRUD Django',
        instruction:
          'Repérez modèle, vue, formulaire/serializer et route dans un mini CRUD Django.',
        challengeType: 'explore',
        verify: hasCodeOr(/django/i, /models\.Model/, /APIView|ViewSet|views\.py/),
      },
      {
        id: 'background-job',
        levelMin: 3,
        title: 'Lancer une tache de fond',
        instruction:
          'Identifiez quand sortir un traitement long vers Celery, RQ ou une tache async.',
        challengeType: 'explore',
        verify: hasCodeOr(/celery/i, /\brq\b/i, /create_task\s*\(/, /background/i),
      },
      {
        id: 'dockerize-service',
        levelMin: 3,
        title: 'Conteneuriser un service',
        instruction:
          'Repérez Dockerfile, commande de lancement et variables d\'environnement.',
        challengeType: 'explore',
        verify: hasCodeOr(/Dockerfile/i, /\bdocker\b/i, /uvicorn|gunicorn/),
      },
      {
        id: 'ci-cd-render',
        levelMin: 3,
        title: 'Preparer CI/CD et preprod',
        instruction:
          'Reliez tests, build, render.yaml ou workflow GitHub Actions avant le deploiement.',
        challengeType: 'explore',
        verify: hasCodeOr(/render\.yaml/i, /\.github\/workflows/i, /\bCI\b/, /pytest/),
      },
      {
        id: 'monitoring-security',
        levelMin: 3,
        title: 'Surveiller et securiser',
        instruction:
          'Ajoutez au moins une notion de logs, secrets, CORS, rate limit, Sentry ou alerting.',
        challengeType: 'explore',
        verify: hasCodeOr(/sentry/i, /rate.?limit/i, /\bsecret\b/i, /\bcors\b/i, /logging/i),
      },
    ],
  },
];
