import React, { useState, useRef, useEffect } from 'react';
import { TerminalOutput } from '../types';

/** Explications courtes des erreurs Python les plus frequentes. */
const ERROR_EXPLAIN: Record<string, string> = {
  NameError: "Un nom (variable ou fonction) est utilisé sans avoir été défini. Vérifiez l'orthographe, ou définissez-le avant de l'utiliser.",
  TypeError: "Une opération est appliquée à un type qui ne le permet pas (ex. additionner un nombre et une chaîne).",
  ValueError: "La valeur a le bon type mais un contenu invalide (ex. int('abc')).",
  IndexError: "On accède à un indice qui n'existe pas dans la liste ou la séquence.",
  KeyError: "On demande une clé absente d'un dictionnaire.",
  AttributeError: "On utilise un attribut ou une méthode qui n'existe pas sur cet objet.",
  ZeroDivisionError: 'Division par zéro : impossible en maths comme en Python.',
  IndentationError: "L'indentation (espaces en début de ligne) est incohérente.",
  TabError: "Mélange de tabulations et d'espaces dans l'indentation.",
  SyntaxError: "La grammaire Python n'est pas respectée (parenthèse, deux-points ou guillemet manquant).",
  ModuleNotFoundError: 'Le module importé est introuvable : nom erroné ou paquet non installé.',
  ImportError: "L'import a échoué : le nom importé n'existe pas dans le module.",
  FileNotFoundError: "Le fichier demandé n'existe pas au chemin indiqué.",
  RecursionError: "Trop d'appels récursifs : il manque sans doute une condition d'arrêt.",
  KeyboardInterrupt: 'Exécution interrompue manuellement (Ctrl+C).',
};

interface TerminalExplain {
  title: string;
  text: string;
}

/**
 * Resume automatique en francais sous une ligne d'erreur (sans action requise).
 * Ne se declenche que sur la ligne portant le type d'exception, pas sur tout
 * le traceback, pour rester discret.
 */
function frenchErrorHint(out: TerminalOutput): string | null {
  if (out.type !== 'stderr') return null;
  const m = out.text.trim().match(/^([A-Za-z_][\w.]*(?:Error|Exception|Interrupt))\b/);
  if (!m) return null;
  const name = m[1].split('.').pop() as string;
  return ERROR_EXPLAIN[name] ?? null;
}

/** Traduit une ligne de terminal en explication lisible (a la demande). */
function explainTerminalLine(text: string, type: string, selection?: string): TerminalExplain {
  const sel = selection?.trim();
  if (type === 'command') {
    return { title: 'Commande', text: 'La commande lancée dans le terminal. « python fichier.py » exécute votre script.' };
  }
  if (type === 'stderr') {
    if (/^Traceback/.test(text.trim())) {
      return {
        title: 'Traceback',
        text: "La pile des appels qui a mené à l'erreur. Lisez la DERNIÈRE ligne pour le type d'erreur, et « File ..., line N » pour l'endroit exact.",
      };
    }
    const m = text.trim().match(/^([A-Za-z_][\w.]*(?:Error|Exception|Warning|Interrupt))\b:?\s*(.*)$/);
    if (m) {
      const name = m[1].split('.').pop() as string;
      const base = ERROR_EXPLAIN[name] ?? "Une exception Python : le programme s'est arrêté ici.";
      const detail = m[2] ? `\n\nMessage : ${m[2]}` : '';
      return { title: name, text: base + detail };
    }
    return { title: "Sortie d'erreur", text: "Texte écrit sur la sortie d'erreur (stderr)." };
  }
  if (sel) {
    return { title: 'Extrait de sortie', text: `« ${sel} » fait partie de ce que votre programme a affiché (print / stdout).` };
  }
  return { title: 'Sortie du programme', text: "Ce que votre script a affiché à l'écran via print() (canal stdout)." };
}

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
  onAskMentor?: (request: { text: string; systemContext?: string }) => void;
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
  onAskMentor,
}: TerminalProps) {
  const [terminalInput, setTerminalInput] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  // Bulle « ca veut dire quoi ? » : ouverte a la demande via Ctrl/Cmd+clic sur
  // une ligne de sortie. Non intrusive : rien ne s'affiche sans ce geste.
  const [explain, setExplain] = useState<
    { x: number; y: number; title: string; text: string; raw: string; kind: string } | null
  >(null);

  const explainLine = (e: React.MouseEvent, out: TerminalOutput) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    const sel = (typeof window !== 'undefined' ? window.getSelection()?.toString() : '') || '';
    const info = explainTerminalLine(out.text, out.type, sel);
    const x = Math.min(e.clientX, window.innerWidth - 330);
    const y = Math.min(e.clientY + 14, window.innerHeight - 220);
    setExplain({ x, y, raw: out.text, kind: out.type, ...info });
  };

  const askMentorAboutOutput = () => {
    if (!explain) return;
    onAskMentor?.({
      text: 'Explique-moi cette sortie du terminal en une phrase, et dis-moi quoi faire ensuite.',
      systemContext: `Sortie du terminal (${explain.kind}) :\n${explain.raw}\n\nReponds dans le mentor de droite, simplement, sans donner tout le code.`,
    });
    setExplain(null);
  };

  useEffect(() => {
    if (!explain) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExplain(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [explain]);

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
    <div className="terminal-panel h-full font-sans rounded-none overflow-hidden flex flex-col select-none">
      
      {/* Log Tab Control Headers */}
      <div className="terminal-header h-9 flex items-center justify-between flex-shrink-0 px-4 overflow-x-hidden">
         <div className="flex gap-4 text-[11px] h-full items-end">
            {terminalTabs.map((tab) => {
               const tabKey = tab.key;
               const isActive = activeTab === tabKey;
               return (
                 <button
                   key={tabKey}
                   onClick={() => setActiveTab(tabKey)}
                   className={`terminal-tab cursor-pointer pb-2 pt-2.5 h-full transition-colors flex items-center gap-1 ${
                    isActive ? 'terminal-tab--active text-white border-b border-[#007acc]' : 'text-[#888888] hover:text-[#cccccc]'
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
         <div className="terminal-toolbar flex items-center gap-1.5 pr-2 whitespace-nowrap">
            <button 
              data-coach-target="run-script"
              onClick={onRunScript}
              disabled={isLoading}
              className="terminal-action flex items-center text-[11px] gap-0.5 px-2 py-0.5 border-none cursor-pointer rounded bg-transparent disabled:opacity-50"
            >
               <span className="material-symbols-outlined text-[14px]">play_arrow</span> Run
            </button>
            <div className="terminal-divider w-px h-3 mx-1"></div>
            <button
              type="button"
              className="terminal-action material-symbols-outlined text-[15px] p-0.5 rounded flex justify-center items-center cursor-pointer bg-transparent border-none"
              onClick={onClear}
              title="Vider"
              aria-label="Vider le terminal"
            >
              delete
            </button>
            <button
              type="button"
              className="terminal-action material-symbols-outlined text-[15px] p-0.5 rounded flex justify-center items-center cursor-pointer bg-transparent border-none"
              onClick={onCollapse}
              title="Masquer le terminal"
              aria-label="Masquer le terminal"
            >
              close
            </button>
         </div>
      </div>

      {/* Terminal logs bodies */}
      <div className="terminal-body flex-1 p-4 font-mono text-[12.5px] overflow-y-auto min-h-0 flex flex-col gap-0.5">
        {activeTab === 'terminal' && (
          <>
            {/* Initial powershell activate prompt */}
            <div className="font-mono flex items-start gap-2 break-all mt-1 mb-2 text-[#cccccc] leading-tight">
              <span className="text-[#61afef]">PS {currentPath}&gt;</span>
              <span><span className="text-[#dcdcaa]">(Set-ExecutionPolicy</span> -Scope Process -ExecutionPolicy RemoteSigned) ; (<span className="text-[#dcdcaa]">&amp;</span> C:\.venv\Scripts\Activate.ps1)</span>
            </div>

            {/* Astuce discrete : explication d'une sortie a la demande. */}
            <div className="text-[#5a5f66] text-[10px] italic mb-1 pl-1 select-none flex items-center gap-1">
              <span className="material-symbols-outlined text-[12px]">lightbulb</span>
              Astuce : Ctrl+clic sur une ligne de résultat pour l'expliquer.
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
                const hint = frenchErrorHint(out);
                return (
                  <div key={out.id}>
                    <div
                      onClick={(e) => explainLine(e, out)}
                      title="Ctrl+clic pour expliquer cette ligne"
                      className="terminal-explain-line select-text text-[#f48771] whitespace-pre-wrap leading-tight mt-1 pl-4"
                    >
                      {out.text}
                    </div>
                    {hint && (
                      <div className="terminal-fr-hint" role="note">
                        <span className="material-symbols-outlined text-[12px]" aria-hidden="true">translate</span>
                        En clair : {hint}
                      </div>
                    )}
                  </div>
                );
              }
              return (
                <div
                  key={out.id}
                  onClick={(e) => explainLine(e, out)}
                  title="Ctrl+clic pour expliquer cette ligne"
                  className="terminal-explain-line select-text text-[#cccccc] whitespace-pre-wrap leading-tight mt-1 pl-4"
                >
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
                  .map((out) => {
                    const hint = frenchErrorHint(out);
                    return (
                      <div key={out.id}>
                        <div
                          onClick={(e) => explainLine(e, out)}
                          title="Ctrl+clic pour expliquer cette ligne"
                          className={`terminal-explain-line select-text ${out.type === 'stderr' ? 'text-[#f48771] whitespace-pre-wrap' : 'text-[#cccccc] whitespace-pre-wrap'}`}
                        >
                          {out.text}
                        </div>
                        {hint && (
                          <div className="terminal-fr-hint" role="note">
                            <span className="material-symbols-outlined text-[12px]" aria-hidden="true">translate</span>
                            En clair : {hint}
                          </div>
                        )}
                      </div>
                    );
                  })}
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

      {explain && (
        <div
          className="context-ai-bubble"
          style={{ position: 'fixed', left: explain.x, top: explain.y, zIndex: 80, width: 'min(320px, calc(100vw - 24px))' }}
          role="dialog"
          aria-label="Explication de la sortie"
        >
          <div className="context-ai-bubble__header">
            <span className="context-ai-bubble__kicker">
              <span className="material-symbols-outlined text-[12px]">
                {explain.kind === 'stderr' ? 'error' : 'terminal'}
              </span>
              Ca veut dire quoi&nbsp;?
            </span>
            <button type="button" onClick={() => setExplain(null)} aria-label="Fermer">
              <span className="material-symbols-outlined text-[16px]">close</span>
            </button>
          </div>
          <h4>{explain.title}</h4>
          <div className="context-ai-bubble__body">
            <p style={{ whiteSpace: 'pre-wrap' }}>{explain.text}</p>
          </div>
          {onAskMentor && (
            <div className="context-ai-bubble__form" style={{ borderTop: 'none', paddingTop: 0 }}>
              <button
                type="button"
                onClick={askMentorAboutOutput}
                style={{
                  width: 'auto',
                  flex: 1,
                  height: 30,
                  padding: '0 10px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  fontSize: 11,
                  fontWeight: 700,
                }}
              >
                <span className="material-symbols-outlined text-[14px]">forum</span>
                Demander au mentor
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
