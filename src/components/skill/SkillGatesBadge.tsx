import React from 'react';
import {
  SkillGates,
  GATE_META,
  GATE_ORDER,
  TIER_META,
  masteryPercent,
  tierFromPercent,
} from '../../lib/curriculum/skillMastery';

/**
 * SkillGatesBadge — affiche, de façon compacte, l'état des portes d'une
 * compétence : les quatre icônes (allumées / éteintes), le palier atteint et le
 * pourcentage. Pensé pour le header (lecture instantanée de « où j'en suis »).
 */
export function SkillGatesBadge({ title, gates }: { title: string; gates: SkillGates }) {
  const percent = masteryPercent(gates);
  const tier = tierFromPercent(percent);
  const meta = TIER_META[tier];

  return (
    <div
      className="flex items-center gap-2 px-2.5 py-1 rounded-full bg-white border border-[#e1e3e4]"
      title="Maîtrise de la compétence en cours (Voir · Refaire seul · Expliquer · Transférer)"
    >
      <span className="text-[11px] font-semibold text-[#475569] max-w-[120px] truncate">{title}</span>

      <div className="flex items-center gap-0.5">
        {GATE_ORDER.map((gate) => {
          const on = gates[gate];
          const m = GATE_META[gate];
          return (
            <span
              key={gate}
              title={`${m.label} — ${m.hint}`}
              className="material-symbols-outlined text-[15px] transition-opacity"
              style={{ color: on ? meta.color : '#cbd5e1', opacity: on ? 1 : 0.55 }}
            >
              {m.icon}
            </span>
          );
        })}
      </div>

      <span
        className="text-[10px] font-bold px-1.5 py-0.5 rounded-full whitespace-nowrap"
        style={{ backgroundColor: `${meta.color}22`, color: meta.color }}
      >
        {meta.label} · {percent}%
      </span>
    </div>
  );
}
