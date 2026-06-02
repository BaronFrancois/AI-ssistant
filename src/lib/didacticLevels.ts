import { DidacticLevel } from '../types';

export interface DidacticLevelConfig {
  level: DidacticLevel;
  name: string;
  subtitle: string;
  icon: string;
  color: string;
  description: string;
}

export const DIDACTIC_LEVELS: DidacticLevelConfig[] = [
  {
    level: 1,
    name: 'Explorateur',
    subtitle: 'Indices discrets',
    icon: 'explore',
    color: '#6b7280',
    description: 'Questions courtes pour vous faire réfléchir, sans spoiler la solution.',
  },
  {
    level: 2,
    name: 'Apprenti',
    subtitle: 'Pistes & analogies',
    icon: 'school',
    color: '#007acc',
    description: 'Analogies et orientation : vous savez où aller, vous codez vous-même.',
  },
  {
    level: 3,
    name: 'Mentor',
    subtitle: 'Tutoriel complet',
    icon: 'psychology',
    color: '#a855f7',
    description: 'Survol du code = bulles d’aide détaillées, comme un tuto de jeu vidéo.',
  },
];

export function getLevelConfig(level: DidacticLevel): DidacticLevelConfig {
  return DIDACTIC_LEVELS.find((l) => l.level === level) ?? DIDACTIC_LEVELS[2];
}

export function clampDidacticLevel(value: number): DidacticLevel {
  if (value <= 1) return 1;
  if (value >= 3) return 3;
  return value as DidacticLevel;
}
