interface CopilotMenuProps {
  contextModeActive: boolean;
  onToggleContextMode: () => void;
  didacticLevel: number;
}

export default function CopilotMenu({
  contextModeActive,
  onToggleContextMode,
  didacticLevel,
}: CopilotMenuProps) {
  const label = contextModeActive ? 'Aide IA active' : 'Aide IA en pause';

  return (
    <div className="absolute right-6 bottom-5 z-20 flex justify-end">
      <div className="group relative flex justify-end">
        <div className="aissistant-copilot-popover">
          <div className="aissistant-copilot-popover__title">{label}</div>
          {contextModeActive ? (
            <ul className="aissistant-copilot-popover__list">
              {didacticLevel === 3 && (
                <li>
                  <span className="material-symbols-outlined">route</span>
                  <span>Ctrl+clic sur une ligne — la voir tourner pas à pas</span>
                </li>
              )}
              <li>
                <span className="material-symbols-outlined">ads_click</span>
                <span>Double-clic sur une ligne — exécution pas à pas</span>
              </li>
              {didacticLevel === 3 && (
                <li>
                  <span className="material-symbols-outlined">psychology</span>
                  <span>Alt+clic sur une ligne — question au mentor</span>
                </li>
              )}
            </ul>
          ) : (
            <p className="aissistant-copilot-popover__detail">
              Les aides automatiques de l'éditeur sont coupees.
            </p>
          )}
        </div>
        <button
          type="button"
          title={contextModeActive ? 'Mettre en pause les aides IA' : 'Activer les aides IA'}
          onClick={onToggleContextMode}
          aria-label={contextModeActive ? 'Mettre en pause les aides IA' : 'Activer les aides IA'}
          aria-pressed={contextModeActive}
          className={`aissistant-action-btn ${contextModeActive ? 'aissistant-action-btn--active' : ''}`}
        >
          <span className="material-symbols-outlined text-[20px]">auto_awesome</span>
        </button>
      </div>
    </div>
  );
}
