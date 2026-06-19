import React, { useState } from 'react';

interface CopilotMenuProps {
  activeFile: string;
  levelLabel: string;
  lineLabel?: string;
  selectionLabel?: string | null;
  canUseLine: boolean;
  canUseSelection: boolean;
  contextModeActive: boolean;
  onToggleContextMode: () => void;
  onExplainLine: () => void;
  onTraceFlow: () => void;
  onAskSelection: () => void;
}

export default function CopilotMenu({
  activeFile,
  levelLabel,
  lineLabel,
  selectionLabel,
  canUseLine,
  canUseSelection,
  contextModeActive,
  onToggleContextMode,
  onExplainLine,
  onTraceFlow,
  onAskSelection,
}: CopilotMenuProps) {
  const [showCopilotMenu, setShowCopilotMenu] = useState(false);
  const actionContext = selectionLabel || lineLabel || activeFile;

  const runAction = (action: () => void) => {
    action();
    setShowCopilotMenu(false);
  };

  return (
    <div className="absolute right-6 bottom-6 flex flex-col gap-2 z-20">
      {contextModeActive && (
        <div className="bg-sky-950/95 border border-sky-500/40 shadow-xl rounded-xl px-3 py-2 text-[11px] text-sky-100 font-sans animate-fade-in max-w-[260px]">
          <div className="flex items-center gap-1.5 font-bold">
            <span className="material-symbols-outlined text-[14px] text-sky-300">auto_awesome</span>
            Mode contexte actif
          </div>
          <p className="mt-0.5 text-sky-200/80 leading-snug">
            Survolez une ligne pour ouvrir une bulle. Une seule bulle reste active.
          </p>
        </div>
      )}

      {showCopilotMenu && (
        <div className="bg-[#1e1e1e] border border-[#3e3e42] shadow-2xl rounded-xl p-3 flex flex-col gap-2 w-76 mb-2 animate-fade-in origin-bottom-right">
          <div className="flex justify-between items-center border-b border-[#3e3e42] pb-2 mb-1">
            <span className="font-semibold text-gray-200 text-xs flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[14px] text-cyan-300">auto_awesome</span>
              Demander a AIssistant
            </span>
            <button
              type="button"
              onClick={() => setShowCopilotMenu(false)}
              className="text-gray-500 hover:text-white cursor-pointer p-0.5 rounded transition-colors bg-transparent border-none"
            >
              <span className="material-symbols-outlined text-[14px]">close</span>
            </button>
          </div>

          <p className="text-[11px] text-gray-400 mb-2 leading-relaxed">
            Contexte : <strong className="text-gray-200">{actionContext}</strong> · niveau {levelLabel}.
          </p>

          <div className="flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => runAction(onToggleContextMode)}
              className="flex items-start gap-2 p-2 hover:bg-[#2d2d30] rounded-lg text-left transition-colors cursor-pointer border border-transparent hover:border-[#4d4d50] bg-transparent text-gray-200"
            >
              <span className={`material-symbols-outlined text-[16px] mt-0.5 ${contextModeActive ? 'text-sky-300' : 'text-gray-400'}`}>
                {contextModeActive ? 'toggle_on' : 'toggle_off'}
              </span>
              <div>
                <div className="text-xs font-semibold">Mode contexte local</div>
                <div className="text-[10px] text-gray-500">Survol stable = indice court, question a droite</div>
              </div>
            </button>

            <button
              type="button"
              disabled={!canUseLine}
              onClick={() => runAction(onExplainLine)}
              className="flex items-start gap-2 p-2 hover:bg-[#2d2d30] rounded-lg text-left transition-colors cursor-pointer border border-transparent hover:border-[#4d4d50] bg-transparent text-gray-200 disabled:opacity-40 disabled:cursor-default"
            >
              <span className="material-symbols-outlined text-[16px] text-emerald-400 mt-0.5">forum</span>
              <div>
                <div className="text-xs font-semibold">Demander sur cette ligne</div>
                <div className="text-[10px] text-gray-500">Ouvre une question libre ancree au code</div>
              </div>
            </button>

            <button
              type="button"
              disabled={!canUseLine}
              onClick={() => runAction(onTraceFlow)}
              className="flex items-start gap-2 p-2 hover:bg-[#2d2d30] rounded-lg text-left transition-colors cursor-pointer border border-transparent hover:border-[#4d4d50] bg-transparent text-gray-200 disabled:opacity-40 disabled:cursor-default"
            >
              <span className="material-symbols-outlined text-[16px] text-cyan-300 mt-0.5">account_tree</span>
              <div>
                <div className="text-xs font-semibold">Suivre le trajet</div>
                <div className="text-[10px] text-gray-500">Montre l'ordre d'execution si c'est utile</div>
              </div>
            </button>

            <button
              type="button"
              disabled={!canUseSelection}
              onClick={() => runAction(onAskSelection)}
              className="flex items-start gap-2 p-2 hover:bg-[#2d2d30] rounded-lg text-left transition-colors cursor-pointer border border-transparent hover:border-[#4d4d50] bg-transparent text-gray-200 disabled:opacity-40 disabled:cursor-default"
            >
              <span className="material-symbols-outlined text-[16px] text-violet-300 mt-0.5">stylus_note</span>
              <div>
                <div className="text-xs font-semibold">Demander sur la selection</div>
                <div className="text-[10px] text-gray-500">Attache le passage a une question libre</div>
              </div>
            </button>
          </div>
        </div>
      )}

      <div className="group flex justify-end gap-2 relative">
        {!contextModeActive && !showCopilotMenu && (
          <div className="bg-[#1e1e1e] border border-[#3e3e42] shadow-xl rounded-lg p-2.5 flex invisible opacity-0 group-hover:visible group-hover:opacity-100 transition-all absolute bottom-3 right-24 w-52 text-[11px] text-gray-300 pointer-events-none whitespace-normal text-center">
            Activer les indices au survol
          </div>
        )}
        <button
          type="button"
          title={contextModeActive ? 'Desactiver les indices au survol' : 'Activer les indices au survol'}
          onClick={onToggleContextMode}
          className={`aissistant-action-btn ${contextModeActive ? 'aissistant-action-btn--active' : ''}`}
        >
          <span className="material-symbols-outlined text-[20px]">
            {contextModeActive ? 'close' : 'auto_awesome'}
          </span>
        </button>
        <button
          type="button"
          title="Actions AIssistant"
          onClick={() => setShowCopilotMenu(!showCopilotMenu)}
          className={`h-9 w-9 rounded-lg border border-[#3e3e42] bg-[#1e1e1e] text-gray-300 hover:text-white hover:border-[#5e42cc] shadow-lg flex items-center justify-center cursor-pointer transition-colors ${
            showCopilotMenu ? 'border-[#5e42cc] text-white' : ''
          }`}
          aria-label="Actions AIssistant"
        >
          <span className="material-symbols-outlined text-[18px]">
            {showCopilotMenu ? 'close' : 'more_horiz'}
          </span>
        </button>
      </div>
    </div>
  );
}
