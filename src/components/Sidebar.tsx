import React from 'react';
import { WorkspaceFile } from '../types';

interface SidebarProps {
  files: Record<string, string>;
  activeFile: string;
  onSelectFile: (name: string) => void;
  onCreateFile: (name: string, content: string) => void;
  onDeleteFile: (name: string) => void;
  activeTab: 'explorer' | 'debugger' | 'history' | 'settings' | 'help';
  setActiveTab: (tab: 'explorer' | 'debugger' | 'history' | 'settings' | 'help') => void;
  variables: Record<string, any>;
  lessonTitle: string;
}

export default function Sidebar({
  files,
  activeFile,
  onSelectFile,
  onCreateFile,
  onDeleteFile,
  activeTab,
  setActiveTab,
  variables,
  lessonTitle
}: SidebarProps) {
  const [newFileName, setNewFileName] = React.useState('');
  const [isAddingFile, setIsAddingFile] = React.useState(false);
  const [newFolderName, setNewFolderName] = React.useState('');
  const [isAddingFolder, setIsAddingFolder] = React.useState(false);
  const [customFolders, setCustomFolders] = React.useState<string[]>([]);

  // VSCode-style Mock folder tree expansion state
  const [expandedFolders, setExpandedFolders] = React.useState<Record<string, boolean>>({
    'WORKSPACE': true,
  });

  const toggleFolder = (folderKey: string) => {
    setExpandedFolders(prev => ({
      ...prev,
      [folderKey]: !prev[folderKey]
    }));
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFileName.trim()) return;
    
    let name = newFileName.trim();
    if (!name.includes('.')) {
      name += '.py';
    }
    onCreateFile(name, '# Created in workspace AIssistant\n');
    setNewFileName('');
    setIsAddingFile(false);
  };

  const handleCreateFolderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    
    setCustomFolders(prev => [...prev, newFolderName.trim()]);
    setNewFolderName('');
    setIsAddingFolder(false);
  };

  return (
    <aside className="w-full h-full bg-[#1e1e1e] text-[#cccccc] border-r border-[#2d2d2d] flex flex-col z-40 select-none">
      
      {/* Barre d'onglets de la vue de gauche.
          Compacte et sans label superflu pour rester lisible même en faible
          largeur (overflow-x-auto plutôt que chevauchement). */}
      <div className="flex bg-[#181818] border-b border-[#2d2d2d] items-stretch gap-1 px-2 h-9 flex-shrink-0 overflow-x-auto">
        <button
          onClick={() => setActiveTab('explorer')}
          title="Fichiers du projet"
          className={`cursor-pointer px-2 text-[11px] font-semibold whitespace-nowrap border-b-2 ${activeTab === 'explorer' ? 'text-white border-[#0058bd]' : 'text-gray-400 hover:text-white border-transparent'}`}
        >
          Fichiers
        </button>
        <button
          onClick={() => setActiveTab('debugger')}
          title="Variables en mémoire après exécution"
          className={`cursor-pointer px-2 text-[11px] font-semibold whitespace-nowrap border-b-2 ${activeTab === 'debugger' ? 'text-white border-[#0058bd]' : 'text-gray-400 hover:text-white border-transparent'}`}
        >
          Variables
        </button>
        <button
          onClick={() => setActiveTab('history')}
          title="Historique des étapes franchies"
          className={`cursor-pointer px-2 text-[11px] font-semibold whitespace-nowrap border-b-2 ${activeTab === 'history' ? 'text-white border-[#0058bd]' : 'text-gray-400 hover:text-white border-transparent'}`}
        >
          Historique
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto flex flex-col">
        {activeTab === 'explorer' && (
          <div className="flex flex-col text-xs font-sans h-full">
            
            {/* Top Level Sidebar Header for VSCode list */}
            <div className="flex items-center justify-between px-3 py-2 text-[#969696] font-semibold text-[11px] tracking-wider uppercase">
              <span>EXPLORER</span>
              <div className="flex gap-1.5 items-center">
                <span className="material-symbols-outlined text-[14px] hover:text-white cursor-pointer" title="More Actions">more_horiz</span>
              </div>
            </div>

            {/* Root folder container (WORKSPACE) */}
            <div className="flex flex-col">
              
              {/* TOP LEVEL ROOT: WORKSPACE with action items */}
              <div className="flex items-center justify-between px-2 py-1.5 hover:bg-[#2a2a2a] cursor-pointer text-white font-bold tracking-wide">
                <div 
                  className="flex items-center gap-1.5 flex-1"
                  onClick={() => toggleFolder('WORKSPACE')}
                >
                  <span className="material-symbols-outlined text-[15px] text-gray-400">
                    {expandedFolders['WORKSPACE'] ? 'keyboard_arrow_down' : 'keyboard_arrow_right'}
                  </span>
                  <span className="text-xs uppercase tracking-wider">WORKSPACE</span>
                </div>
                
                {/* VSCode visual action buttons */}
                <div className="flex items-center gap-1 opacity-60 group-hover:opacity-100 px-1">
                  <span 
                    onClick={(e) => { e.stopPropagation(); setIsAddingFile(true); setIsAddingFolder(false); }}
                    className="material-symbols-outlined text-[15px] hover:text-white cursor-pointer px-0.5" 
                    title="Nouveau fichier"
                  >
                    post_add
                  </span>
                  <span 
                    onClick={(e) => { e.stopPropagation(); setIsAddingFolder(true); setIsAddingFile(false); }}
                    className="material-symbols-outlined text-[15px] hover:text-white cursor-pointer px-0.5" 
                    title="Nouveau dossier"
                  >
                    create_new_folder
                  </span>
                  <span 
                    onClick={(e) => { e.stopPropagation(); }}
                    className="material-symbols-outlined text-[15px] hover:text-white cursor-pointer px-0.5" 
                    title="Rafraîchir"
                  >
                    refresh
                  </span>
                  <span 
                    onClick={(e) => { e.stopPropagation(); }}
                    className="material-symbols-outlined text-[15px] hover:text-white cursor-pointer px-0.5" 
                    title="Réduire"
                  >
                    unfold_less
                  </span>
                </div>
              </div>

              {/* Collapsed folders listed sequentially inside WORKSPACE if expanded */}
              {expandedFolders['WORKSPACE'] && (
                <div className="pl-3.5 flex flex-col text-[#b1b1b1]">
                  
                  {/* Active Files and Folders nested inside workspace block */}
                  <div className="pl-4 flex flex-col border-l border-[#333333] ml-1.5 my-1 gap-0.5">
                    
                    {/* Folders */}
                    {customFolders.map(folderName => (
                      <div key={folderName} className="flex flex-col">
                        <div className="flex items-center justify-between group py-1 px-2 rounded cursor-pointer transition-colors text-gray-400 hover:text-white hover:bg-[#252525]">
                          <div className="flex items-center gap-1.5 overflow-hidden truncate">
                            <span className="material-symbols-outlined text-[15px] text-gray-500">folder</span>
                            <span className="truncate text-xs">{folderName}</span>
                          </div>
                          
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setCustomFolders(prev => prev.filter(f => f !== folderName));
                            }}
                            className="opacity-0 group-hover:opacity-100 p-0.5 hover:bg-[#ff0000]/20 text-red-400 rounded transition-opacity"
                            title="Supprimer dossier"
                          >
                            <span className="material-symbols-outlined text-[12px]">close</span>
                          </button>
                        </div>
                      </div>
                    ))}

                    {/* Files */}
                    {Object.keys(files).map((fileName) => {
                      const isCsv = fileName.endsWith('.csv');
                      const isActive = activeFile === fileName;
                      return (
                        <div
                          key={fileName}
                          onClick={() => onSelectFile(fileName)}
                          className={`flex items-center justify-between group py-1 px-2 rounded cursor-pointer transition-colors ${
                            isActive
                              ? 'bg-[#2d2d2d] text-white font-semibold border-l-2 border-[#0058bd]'
                              : 'text-gray-400 hover:text-white hover:bg-[#252525]'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 overflow-hidden truncate">
                            <span className="material-symbols-outlined text-[14px] text-gray-500">
                              {isCsv ? 'table_chart' : 'description'}
                            </span>
                            <span className="truncate text-xs">{fileName}</span>
                          </div>
                          
                          {/* Delete Action */}
                          <button
                            onClick={(e) => {
                                e.stopPropagation();
                                onDeleteFile(fileName);
                            }}
                            className="opacity-0 group-hover:opacity-100 p-0.5 hover:bg-[#ff0000]/20 text-red-400 rounded transition-opacity"
                            title="Supprimer"
                          >
                            <span className="material-symbols-outlined text-[12px]">close</span>
                          </button>
                        </div>
                      );
                    })}

                    {/* Folder Adding form input inline within workspace root */}
                    {isAddingFolder && (
                      <form onSubmit={handleCreateFolderSubmit} className="mt-1 pr-2">
                        <input
                          type="text"
                          placeholder="nom_dossier"
                          value={newFolderName}
                          onChange={(e) => setNewFolderName(e.target.value)}
                          className="w-full text-xs p-1 border border-[#444444] rounded bg-[#2a2a2a] text-white focus:outline-none focus:border-[#0058bd]"
                          autoFocus
                        />
                        <div className="flex gap-1.5 mt-1 justify-end text-[10px]">
                          <button
                            type="button"
                            onClick={() => setIsAddingFolder(false)}
                            className="text-gray-400 hover:underline"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            className="text-[#0058bd] font-bold hover:underline"
                          >
                            Create
                          </button>
                        </div>
                      </form>
                    )}

                    {/* File Adding form input inline within workspace root */}
                    {isAddingFile && (
                      <form onSubmit={handleCreateSubmit} className="mt-1 pr-2">
                        <input
                          type="text"
                          placeholder="nom_fichier.py"
                          value={newFileName}
                          onChange={(e) => setNewFileName(e.target.value)}
                          className="w-full text-xs p-1 border border-[#444444] rounded bg-[#2a2a2a] text-white focus:outline-none focus:border-[#0058bd]"
                          autoFocus
                        />
                        <div className="flex gap-1.5 mt-1 justify-end text-[10px]">
                          <button
                            type="button"
                            onClick={() => setIsAddingFile(false)}
                            className="text-gray-400 hover:underline"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            className="text-[#0058bd] font-bold hover:underline"
                          >
                            Create
                          </button>
                        </div>
                      </form>
                    )}
                  </div>

                </div>
              )}
            </div>

          </div>
        )}

        {/* Debug / stack views inside left nav */}
        {activeTab === 'debugger' && (
          <div className="p-4 text-xs font-mono text-gray-300 flex flex-col gap-3">
            <div className="text-[11px] font-bold text-[#969696] uppercase tracking-wider">Variables en mémoire</div>
            <p className="text-[11px] text-gray-500 font-sans leading-relaxed -mt-1">
              Après chaque exécution, retrouve ici la valeur de tes variables — utile pour comprendre ce que fait ton code, pas à pas.
            </p>
            {Object.keys(variables).length === 0 ? (
              <div className="text-gray-500 italic">Aucune variable pour l'instant. Lance ton script pour les voir apparaître.</div>
            ) : (
              <div className="flex flex-col gap-2">
                {Object.entries(variables).map(([name, value]) => {
                  if (name.startsWith('__')) return null;
                  let disp = String(value);
                  if (typeof value === 'object' && value !== null) {
                    disp = `${value.type || 'Object'} (${value.data?.length || 0} rows)`;
                  }
                  return (
                    <div key={name} className="flex justify-between border-b border-[#333333] pb-1.5">
                      <span className="text-[#61afef] font-semibold">{name}</span>
                      <span className="text-gray-400 max-w-[140px] truncate" title={disp}>{disp}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'history' && (
          <div className="p-4 text-xs flex flex-col gap-2 text-gray-300">
            <div className="font-semibold text-[#969696] mb-1 uppercase text-[10px] tracking-wider">Milestones History</div>
            <div className="border-l-2 border-[#5e42cc] pl-3 relative py-0.5">
              <span className="font-bold text-white small">WORKSPACE LOADED</span>
              <p className="text-[10px] text-gray-400 mt-0.5">V-CPU boot matched successfully.</p>
              <div className="w-1.5 h-1.5 rounded-full bg-[#5e42cc] absolute -left-[4px] top-2"></div>
            </div>
          </div>
        )}
      </nav>

      {/* Under Settings & Help Drawer Footer in VSCode format */}
      <div className="p-3 border-t border-[#2d2d2d] bg-[#181818] flex flex-col gap-1 flex-shrink-0 text-xs">
        <button
          onClick={() => setActiveTab('settings')}
          className={`flex items-center gap-3 p-2 rounded text-gray-400 hover:bg-[#2d2d2d] hover:text-white text-left w-full transition-colors ${
            activeTab === 'settings' ? 'bg-[#2d2d2d] text-white font-medium' : ''
          }`}
        >
          <span className="material-symbols-outlined text-[16px]">settings</span>
          <span>Workspace Settings</span>
        </button>
        <button
          onClick={() => setActiveTab('help')}
          className={`flex items-center gap-3 p-2 rounded text-gray-400 hover:bg-[#2d2d2d] hover:text-white text-left w-full transition-colors ${
            activeTab === 'help' ? 'bg-[#2d2d2d] text-white font-medium' : ''
          }`}
        >
          <span className="material-symbols-outlined text-[16px]">help</span>
          <span>Aide &amp; Didactique</span>
        </button>
      </div>
    </aside>
  );
}

