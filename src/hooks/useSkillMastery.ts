import React from 'react';
import {
  SkillGate,
  SkillGates,
  EMPTY_GATES,
  masteryPercent,
  tierFromPercent,
  SkillTier,
} from '../lib/curriculum/skillMastery';

/**
 * useSkillMastery — suit l'état des portes de chaque compétence, persisté.
 *
 * C'est l'évolution centrale de la Phase A : on passe d'UNE complétion par étape
 * à un suivi par PORTES (vu / refait seul / expliqué / transféré) par
 * compétence. Le tout est persisté en localStorage et exposé via une API simple
 * que l'app appelle quand un geste pédagogique se produit.
 */

/** Carte skillId -> portes. */
type GateMap = Record<string, SkillGates>;

const STORAGE_KEY = 'aissistant-skill-gates-v1';

export interface SkillMasteryApi {
  /** Portes d'une compétence (jamais null : portes vides par défaut). */
  gatesOf: (skillId: string) => SkillGates;
  /** Pourcentage de maîtrise d'une compétence (0…100). */
  masteryOf: (skillId: string) => number;
  /** Palier d'une compétence. */
  tierOf: (skillId: string) => SkillTier;
  /** Ouvre (ou ferme) une porte d'une compétence. */
  markGate: (skillId: string, gate: SkillGate, value?: boolean) => void;
  /** Indice d'autonomie global : part des compétences touchées réussies en solo. */
  autonomy: () => number;
  /** Carte complète (lecture seule), pour l'arbre de compétences. */
  all: GateMap;
}

function loadMap(): GateMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as GateMap) : {};
  } catch {
    return {};
  }
}

export function useSkillMastery(): SkillMasteryApi {
  const [map, setMap] = React.useState<GateMap>(loadMap);

  React.useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
    } catch {
      // Stockage indisponible : on continue sans persister.
    }
  }, [map]);

  const gatesOf = React.useCallback(
    (skillId: string): SkillGates => map[skillId] ?? EMPTY_GATES,
    [map]
  );

  const markGate = React.useCallback((skillId: string, gate: SkillGate, value = true) => {
    setMap((prev) => {
      const current = prev[skillId] ?? EMPTY_GATES;
      if (current[gate] === value) return prev; // pas de changement → pas de re-render
      return { ...prev, [skillId]: { ...current, [gate]: value } };
    });
  }, []);

  const masteryOf = React.useCallback(
    (skillId: string): number => masteryPercent(map[skillId] ?? EMPTY_GATES),
    [map]
  );

  const tierOf = React.useCallback(
    (skillId: string): SkillTier => tierFromPercent(masteryPercent(map[skillId] ?? EMPTY_GATES)),
    [map]
  );

  const autonomy = React.useCallback((): number => {
    const ids = Object.keys(map);
    if (ids.length === 0) return 0;
    const soloCount = ids.filter((id) => map[id].refaitSolo).length;
    return Math.round((100 * soloCount) / ids.length);
  }, [map]);

  return { gatesOf, masteryOf, tierOf, markGate, autonomy, all: map };
}
