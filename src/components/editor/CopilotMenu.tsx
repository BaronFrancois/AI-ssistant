import React, { useState } from 'react';

interface CopilotMenuProps {
  activeFile: string;
  levelLabel: string;
}

/**
 * Floating bottom-right "AIssistant Actions" menu. The action buttons are
 * presentational placeholders (no handlers yet); owns its open state.
 */
export default function CopilotMenu({ activeFile, levelLabel }: CopilotMenuProps) {
  const [showCopilotMenu, setShowCopilotMenu] = useState(false);

  return (
    <div className="absolute right-6 bottom-6 flex flex-col gap-2 z-20">
      {showCopilotMenu && (
        <div className="bg-[#1e1e1e] border border-[#3e3e42] shadow-2xl rounded-xl p-3 flex flex-col gap-2 w-72 mb-2 animate-fade-in origin-bottom-right">
          <div className="flex justify-between items-center border-b border-[#3e3e42] pb-2 mb-1">
            <span className="font-semibold text-gray-200 text-xs flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[14px] text-indigo-400">auto_awesome</span>
              AIssistant Actions
            </span>
            <button
              onClick={() => setShowCopilotMenu(false)}
              className="text-gray-500 hover:text-white cursor-pointer p-0.5 rounded transition-colors bg-transparent border-none"
            >
              <span className="material-symbols-outlined text-[14px]">close</span>
            </button>
          </div>
          <p className="text-[11px] text-gray-400 mb-2 leading-relaxed">
            Appliquez un refactoring ou demandez une explication sur <strong>{activeFile}</strong> (niveau{' '}
            {levelLabel}).
          </p>
          <div className="flex flex-col gap-1.5">
            <button className="flex items-start gap-2 p-2 hover:bg-[#2d2d30] rounded-lg text-left transition-colors cursor-pointer border border-transparent hover:border-[#4d4d50] bg-transparent text-gray-200">
              <span className="material-symbols-outlined text-[16px] text-emerald-400 mt-0.5">help_center</span>
              <div>
                <div className="text-xs font-semibold">Expliquer le code</div>
                <div className="text-[10px] text-gray-500">Ajoute des commentaires didactiques</div>
              </div>
            </button>
            <button className="flex items-start gap-2 p-2 hover:bg-[#2d2d30] rounded-lg text-left transition-colors cursor-pointer border border-transparent hover:border-[#4d4d50] bg-transparent text-gray-200">
              <span className="material-symbols-outlined text-[16px] text-blue-400 mt-0.5">build</span>
              <div>
                <div className="text-xs font-semibold">Trouver les bugs potentiels</div>
                <div className="text-[10px] text-gray-500">Audit et suggestions de corrections</div>
              </div>
            </button>
            <button className="flex items-start gap-2 p-2 hover:bg-[#2d2d30] rounded-lg text-left transition-colors cursor-pointer border border-transparent hover:border-[#4d4d50] bg-transparent text-gray-200">
              <span className="material-symbols-outlined text-[16px] text-purple-400 mt-0.5">code_blocks</span>
              <div>
                <div className="text-xs font-semibold">Optimiser l'architecture</div>
                <div className="text-[10px] text-gray-500">Améliore la lisibilité et la performance</div>
              </div>
            </button>
          </div>
        </div>
      )}

      <div className="group flex justify-end relative">
        {!showCopilotMenu && (
          <div className="bg-[#1e1e1e] border border-[#3e3e42] shadow-xl rounded-lg p-2.5 flex invisible opacity-0 group-hover:visible group-hover:opacity-100 transition-all absolute bottom-3 right-14 w-48 text-[11px] text-gray-300 pointer-events-none whitespace-normal text-center">
            Interagir avec le fichier
          </div>
        )}
        <button
          title="Copilot Actions"
          onClick={() => setShowCopilotMenu(!showCopilotMenu)}
          className={`w-11 h-11 rounded-full shadow-lg flex items-center justify-center text-white cursor-pointer transition-transform hover:scale-105 active:scale-95 ml-auto relative border ${
            showCopilotMenu
              ? 'bg-indigo-700 border-indigo-400'
              : 'bg-indigo-600 hover:bg-indigo-500 border-indigo-400/50'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">
            {showCopilotMenu ? 'close' : 'auto_awesome'}
          </span>
        </button>
      </div>
    </div>
  );
}
