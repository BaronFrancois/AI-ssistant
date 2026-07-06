import React from 'react';

export interface HoverHintData {
  x: number;
  y: number;
  token: string;
  text: string;
  lineIndex: number;
}

interface HoverHintTooltipProps {
  hint: HoverHintData;
  levelLabel: string;
  /** Width of the code container, used to keep the tooltip on-screen. */
  containerWidth: number;
}

/** Video-game-style hover bubble describing the token/line under the cursor. */
export default function HoverHintTooltip({ hint, levelLabel, containerWidth }: HoverHintTooltipProps) {
  return (
    <div
      className="absolute z-50 max-w-[280px] tutorial-tooltip animate-fade-in"
      style={{
        left: Math.min(hint.x, containerWidth - 290),
        top: hint.y,
      }}
    >
      <div className="flex items-center gap-1.5 mb-1">
        <span className="material-symbols-outlined text-[14px] text-purple-500">lightbulb</span>
        <span className="text-[10px] font-bold text-purple-700 uppercase tracking-wide font-sans">
          {levelLabel} · {hint.token}
        </span>
      </div>
      <p className="text-xs text-gray-700 leading-relaxed font-sans">{hint.text}</p>
      <p className="text-[10px] text-[#0058bd] mt-2 pt-2 border-t border-purple-100 flex items-center gap-1 font-sans">
        <span className="material-symbols-outlined text-[13px]">ads_click</span>
        Double-cliquez pour voir l'exécution pas à pas
      </p>
      <p className="text-[10px] text-gray-500 mt-1 flex items-center gap-1 font-sans">
        <span className="material-symbols-outlined text-[12px]">text_select_start</span>
        Sélectionnez du texte pour le décrypter mot à mot
      </p>
    </div>
  );
}
