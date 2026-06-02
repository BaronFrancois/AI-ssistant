import { DidacticLevel } from '../../types';

export type ChallengeType = 'explore' | 'modify' | 'adapt' | 'fix-error';

export interface CurriculumStep {
  id: string;
  /** Niveau d'aide minimum pour proposer cette étape */
  levelMin: DidacticLevel;
  title: string;
  instruction: string;
  challengeType: ChallengeType;
  /** Indication locale de réussite (sans LLM) */
  verify?: (code: string, stdout: string) => boolean;
}

export interface GlobalObjective {
  id: string;
  title: string;
  /** Visible dans l'arbre ; masqué dans le parcours quotidien */
  hiddenLabel?: string;
  conceptIds: string[];
  steps: CurriculumStep[];
}

/** Feuille de route fixe — le LLM adapte le ton, pas la structure */
export const GLOBAL_OBJECTIVES: GlobalObjective[] = [
  {
    id: 'python-basics',
    title: 'Premiers pas en Python',
    conceptIds: ['functions'],
    steps: [
      {
        id: 'read-greeting',
        levelMin: 1,
        title: 'Lire le script',
        instruction: 'Survolez chaque ligne, puis double-cliquez sur l\'appel `dire_bonjour` pour voir le flux.',
        challengeType: 'explore',
      },
      {
        id: 'understand-fstring',
        levelMin: 2,
        title: 'Comprendre la f-string',
        instruction: 'Sélectionnez `{nom}` dans la fonction et parcourez l\'explication mot à mot.',
        challengeType: 'explore',
        verify: (code) => code.includes('{nom}') || code.includes('f"'),
      },
      {
        id: 'adapt-greeting',
        levelMin: 3,
        title: 'Adapter la salutation',
        instruction:
          'Modifiez le code pour saluer « Alice » au lieu de « Développeur », puis exécutez le script. Le terminal doit afficher « Alice ».',
        challengeType: 'adapt',
        verify: (code, stdout) =>
          code.includes('Alice') && stdout.toLowerCase().includes('alice'),
      },
      {
        id: 'new-function',
        levelMin: 3,
        title: 'Créer votre variante',
        instruction:
          'Dupliquez l\'idée : créez une fonction `dire_au_revoir(nom)` qui affiche « Au revoir, {nom} ! » et appelez-la une fois.',
        challengeType: 'adapt',
        verify: (code) => /def\s+dire_au_revoir/.test(code) && code.includes('dire_au_revoir('),
      },
    ],
  },
  {
    id: 'errors-resilience',
    title: 'Comprendre les erreurs',
    conceptIds: ['exceptions'],
    steps: [
      {
        id: 'trigger-error',
        levelMin: 2,
        title: 'Observer une erreur',
        instruction: 'Quand une erreur apparaît dans le terminal, ouvrez le Mentor et cliquez « Aide sur l\'erreur ».',
        challengeType: 'fix-error',
      },
    ],
  },
];
