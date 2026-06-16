/**
 * skillMastery — le modèle de maîtrise « à 3 portes » (+1).
 *
 * Chaque COMPÉTENCE se gagne par paliers cumulatifs, façon arbre de compétences
 * de jeu de rôle :
 *   👁️  Voir        +30 %  (suivre la démonstration « montre-moi »)
 *   💪  Refaire seul +30 %  (réussir l'exercice sans aide de l'IA — crédit solo)
 *   🗣️  Expliquer    +30 %  (verbaliser le concept ; évalué par le mentor)
 *   🌱  Transférer   +10 %  (réutiliser le concept dans SON projet)
 *
 * Ce module ne contient que des TYPES et des FONCTIONS PURES (aucun état React,
 * aucun stockage). L'état vit dans le hook `useSkillMastery`.
 */

export type SkillGate = 'vu' | 'refaitSolo' | 'explique' | 'transfere';

/** État des quatre portes d'une compétence. */
export interface SkillGates {
  vu: boolean;
  refaitSolo: boolean;
  explique: boolean;
  transfere: boolean;
}

export const EMPTY_GATES: SkillGates = {
  vu: false,
  refaitSolo: false,
  explique: false,
  transfere: false,
};

/** Poids de chaque porte dans le pourcentage de maîtrise (total = 100). */
export const GATE_WEIGHT: Record<SkillGate, number> = {
  vu: 30,
  refaitSolo: 30,
  explique: 30,
  transfere: 10,
};

/** Métadonnées d'affichage par porte (icône Material Symbols + libellé). */
export const GATE_META: Record<SkillGate, { label: string; icon: string; hint: string }> = {
  vu: { label: 'Vu', icon: 'visibility', hint: 'Tu as suivi la démonstration.' },
  refaitSolo: { label: 'Refait seul', icon: 'fitness_center', hint: 'Réussi sans aide de l\'IA.' },
  explique: { label: 'Expliqué', icon: 'record_voice_over', hint: 'Tu sais l\'expliquer avec tes mots.' },
  transfere: { label: 'Transféré', icon: 'eco', hint: 'Réutilisé dans ton propre projet.' },
};

/** Ordre canonique d'affichage des portes. */
export const GATE_ORDER: SkillGate[] = ['vu', 'refaitSolo', 'explique', 'transfere'];

export type SkillTier = 'none' | 'bronze' | 'silver' | 'gold' | 'eclat';

/** Métadonnées d'affichage par palier. */
export const TIER_META: Record<SkillTier, { label: string; color: string }> = {
  none: { label: 'À découvrir', color: '#9ca3af' },
  bronze: { label: 'Découvert', color: '#b45309' },
  silver: { label: 'Appris', color: '#475569' },
  gold: { label: 'Maîtrisé', color: '#b8860b' },
  eclat: { label: 'Ancré', color: '#7c3aed' },
};

/** Pourcentage de maîtrise (0…100) à partir des portes ouvertes. */
export function masteryPercent(gates: SkillGates): number {
  let percent = 0;
  for (const gate of GATE_ORDER) {
    if (gates[gate]) percent += GATE_WEIGHT[gate];
  }
  return percent;
}

/**
 * Palier atteint selon le pourcentage.
 * Seuils : 30 = découvert (bronze), 60 = appris (argent, débloque la suite),
 * 90 = maîtrisé (or), 100 = ancré (éclat).
 */
export function tierFromPercent(percent: number): SkillTier {
  if (percent >= 100) return 'eclat';
  if (percent >= 90) return 'gold';
  if (percent >= 60) return 'silver';
  if (percent >= 30) return 'bronze';
  return 'none';
}

/** Vrai si la compétence est au moins « apprise » (argent) → débloque la suite. */
export function isLearned(gates: SkillGates): boolean {
  return masteryPercent(gates) >= 60;
}
