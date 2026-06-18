import React, { useState, useRef, useEffect } from 'react';
import { TerminalOutput } from '../types';

interface TerminalProps {
  outputs: TerminalOutput[];
  onClear: () => void;
  onRunScript: () => void;
  isLoading: boolean;
  onFixPath: () => void;
  activeError: string | null;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  variables: Record<string, any>;
  onCommandSubmit: (cmd: string) => void;
  currentPath: string;
  onCollapse?: () => void;
}

export default function Terminal({
  outputs,
  onClear,
  onRunScript,
  isLoading,
  onFixPath,
  activeError,
  activeTab,
  setActiveTab,
  variables,
  onCommandSubmit,
  currentPath,
  onCollapse,
}: TerminalProps) {
  const [terminalInput, setTerminalInput] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [outputs, activeTab]);

  const handleCommandSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!terminalInput.trim()) return;
    onCommandSubmit(terminalInput);
    setTerminalInput('');
  };

  const getProblemsCount = () => {
    return activeError ? 1 : 0;
  };
  const terminalTabs = [
    { key: 'problems', label: 'PROBLEMES' },
    { key: 'output', label: 'SORTIE' },
    { key: 'terminal', label: 'TERMINAL' },
  ];

  return (
    <div className="h-full bg-[#1e1e1e] text-[#cccccc] font-sans rounded-none overflow-hidden border-t border-[#2d2d2d] flex flex-col select-none">
      
      {/* Log Tab Control Headers */}
      <div className="h-9 flex items-center justify-between flex-shrink-0 px-4 overflow-x-hidden border-b border-[#2d2d2d] bg-[#1e1e1e]">
         <div className="flex gap-4 text-[11px] h-full items-end">
            {terminalTabs.map((tab) => {
               const tabKey = tab.key;
               const isActive = activeTab === tabKey;
               return (
                 <button
                   key={tabKey}
                   onClick={() => setActiveTab(tabKey)}
                   className={`cursor-pointer pb-2 pt-2.5 h-full transition-colors flex items-center gap-1 ${
                    isActive ? 'text-white border-b border-[#007acc]' : 'text-[#888888] hover:text-[#cccccc]'
                   }`}
                 >
                    {tab.label}
                    {tabKey === 'problems' && getProblemsCount() > 0 && (
                      <span className="px-1.5 py-0.5 bg-[#4d1f1f] text-[#f48771] rounded-full text-[9px] font-bold">
                        {getProblemsCount()}
                      </span>
                    )}
                 </button>
               );
            })}
         </div>

         {/* Clean and run tools */}
         <div className="flex items-center gap-1.5 text-[#cccccc] pr-2 whitespace-nowrap">
            <button 
              data-coach-target="run-script"
              onClick={onRunScript}
              disabled={isLoading}
              className="flex items-center text-[11px] gap-0.5 text-white hover:bg-[#333333] px-2 py-0.5 border-none cursor-pointer rounded bg-transparent disabled:opacity-50"
            >
               <span className="material-symbols-outlined text-[14px]">play_arrow</span> Run
            </button>
            <div className="w-px h-3 bg-[#444444] mx-1"></div>
            <button
              type="button"
              className="material-symbols-outlined text-[15px] hover:bg-[#333333] p-0.5 rounded flex justify-center items-center cursor-pointer bg-transparent border-none text-[#cccccc]"
              onClick={onClear}
              title="Vider"
              aria-label="Vider le terminal"
            >
              delete
            </button>
            <button
              type="button"
              className="material-symbols-outlined text-[15px] hover:bg-[#333333] p-0.5 rounded flex justify-center items-center cursor-pointer bg-transparent border-none text-[#cccccc]"
              onClick={onCollapse}
              title="Masquer le terminal"
              aria-label="Masquer le terminal"
            >
              close
            </button>
         </div>
      </div>

      {/* Terminal logs bodies */}
      <div className="flex-1 p-4 font-mono text-[12.5px] bg-[#1e1e1e] overflow-y-auto min-h-0 flex flex-col gap-0.5">
        {activeTab === 'terminal' && (
          <>
            {/* Initial powershell activate prompt */}
            <div className="font-mono flex items-start gap-2 break-all mt-1 mb-2 text-[#cccccc] leading-tight">
              <span className="text-[#61afef]">PS {currentPath}&gt;</span>
              <span><span className="text-[#dcdcaa]">(Set-ExecutionPolicy</span> -Scope Process -ExecutionPolicy RemoteSigned) ; (<span className="text-[#dcdcaa]">&amp;</span> C:\.venv\Scripts\Activate.ps1)</span>
            </div>

            {outputs.map((out) => {
              if (out.type === 'command') {
                return (
                  <div key={out.id} className="font-mono flex items-start gap-1 break-all mt-1 leading-tight">
                    <span className="text-[#39c539]">(.venv)</span>
                    <span className="text-[#61afef]">PS {currentPath}&gt;</span>
                    <span className="text-[#cccccc] ml-1">{out.text}</span>
                  </div>
                );
              }
              if (out.type === 'stderr') {
                return (
                  <div key={out.id} className="text-[#f48771] whitespace-pre-wrap leading-tight mt-1 pl-4">
                    {out.text}
                  </div>
                );
              }
              return (
                <div key={out.id} className="text-[#cccccc] whitespace-pre-wrap leading-tight mt-1 pl-4">
                  {out.text}
                </div>
              );
            })}

            {/* Standard input dialogue box for the terminal */}
            <form onSubmit={handleCommandSubmit} className="mt-2 text-[#cccccc] flex items-center gap-1 flex-shrink-0">
              <span className="text-[#39c539]">(.venv)</span>
              <span className="text-[#61afef]">PS {currentPath}&gt;</span>
              <input
                type="text"
                value={terminalInput}
                onChange={(e) => setTerminalInput(e.target.value)}
                placeholder=""
                className="flex-1 bg-transparent border-none outline-none text-[#cccccc] font-mono text-xs focus:ring-0 w-full ml-1"
                disabled={isLoading}
                spellCheck={false}
              />
            </form>
            <div ref={endRef} className="h-1 flex-shrink-0" />
          </>
        )}

        {activeTab === 'output' && (
          <div className="p-1 font-sans">
            {outputs.some((out) => out.type !== 'command') ? (
              <div className="flex flex-col gap-1 font-mono text-xs">
                {outputs
                  .filter((out) => out.type !== 'command')
                  .map((out) => (
                    <div
                      key={out.id}
                      className={out.type === 'stderr' ? 'text-[#f48771] whitespace-pre-wrap' : 'text-[#cccccc] whitespace-pre-wrap'}
                    >
                      {out.text}
                    </div>
                  ))}
              </div>
            ) : (
              <p className="text-[#888888] text-xs">Aucune sortie pour le moment. Cliquez sur Run.</p>
            )}
          </div>
        )}

        {activeTab === 'debug' && (
          <div className="p-1 font-sans">
            <h4 className="font-semibold text-gray-300 mb-2">Variables actives en mémoire (V-CPU)</h4>
            {Object.keys(variables).length === 0 ? (
              <p className="text-[#888888] italic text-xs">La mémoire est vide. Exécutez le script avec 'Run' pour l'activer.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {Object.entries(variables).map(([key, val]) => {
                  if (key.startsWith('__')) return null;
                  const isDF = typeof val === 'object' && val !== null && val.type === 'DataFrame';
                  return (
                    <div key={key} className="bg-[#2a2d33] p-2.5 border border-[#3b4047] rounded font-mono text-xs select-text">
                      <div className="flex justify-between border-b border-[#444444] pb-1.5 mb-2">
                        <span className="text-[#9cdcfe] font-semibold">{key}</span>
                        <span className="text-[#4ec9b0]">{isDF ? 'DataFrame' : typeof val}</span>
                      </div>
                      
                      {isDF ? (
                        <div className="overflow-x-auto text-[#cccccc]">
                          <table className="w-full text-[10px] text-left border-collapse">
                            <thead>
                              <tr className="border-b border-[#444444]">
                                {val.columns.map((col: string) => (
                                  <th key={col} className="pb-1 pr-2 text-[#888888] font-normal">{col}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {val.data.slice(0, 3).map((row: any[], i: number) => (
                                <tr key={i} className="border-none">
                                  {row.map((cell: any, cellIdx: number) => (
                                    <td key={cellIdx} className="py-0.5 pr-2 truncate max-w-[80px]">
                                      {cell === null ? <span className="text-[#f48771] italic">None</span> : String(cell)}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <div className="text-[#ce9178] py-0.5 break-all">
                          {val === null ? <span className="text-[#f48771] italic">None</span> : String(val)}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'problems' && (
          <div className="p-1 font-sans">
            {activeError ? (
              <div className="flex items-start gap-2 text-[#f48771] mt-2 leading-relaxed">
                <span className="material-symbols-outlined text-[16px]">error</span>
                <div>
                  <div className="font-bold">
                    {activeError.match(/^([\w.]+(?:Error|Exception|Warning))\b/)?.[1] ?? 'Erreur Python'}
                  </div>
                  <div className="text-[11px] mt-0.5 font-mono">{activeError}</div>
                  {(activeError.includes('FileNotFoundError') || activeError.includes('dataset.csv')) && (
                    <button
                      onClick={onFixPath}
                      className="mt-2 text-[11px] text-[#007acc] underline block hover:text-white bg-transparent border-none p-0 cursor-pointer text-left"
                    >
                      Action automatique: Créer "dataset.csv" &gt;
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-[#23d18b] flex items-center gap-1.5 font-sans mt-2 text-xs">
                <span className="material-symbols-outlined text-[16px]">check_circle</span>
                Aucun problème détecté dans l'espace de travail.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
