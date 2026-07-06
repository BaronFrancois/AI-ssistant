import React from 'react';

/**
 * QuestPopup — engagement immédiat : à chaque nouvelle quête, le mentor vient
 * proposer la mission au centre, dans le ton « Atelier calme ». C'est le miroir
 * du panneau mentor (replié à droite) : la voix vient à toi, puis se range.
 *
 * Non envahissant dans la durée : il ne s'ouvre qu'UNE fois par quête (l'appelant
 * mémorise les quêtes vues). Fermeture facile : clic dehors, croix, ou Échap.
 */

interface QuestPopupProps {
  objectiveTitle: string;
  stepTitle: string;
  instruction: string;
  stepIndex: number;
  totalSteps: number;
  /** « C'est parti » — on ferme et l'attention va à l'éditeur. */
  onStart: () => void;
  /** « Explorer d'abord » — on ferme sans presser l'utilisateur. */
  onExplore: () => void;
  /** Fermeture neutre (croix, clic dehors, Échap). */
  onClose: () => void;
}

export default function QuestPopup({
  objectiveTitle,
  stepTitle,
  instruction,
  stepIndex,
  totalSteps,
  onStart,
  onExplore,
  onClose,
}: QuestPopupProps) {
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="quest-popup__scrim"
      role="dialog"
      aria-modal="true"
      aria-label="Nouvelle quête"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="quest-popup" onMouseDown={(e) => e.stopPropagation()}>
        <div className="quest-popup__head">
          <div className="quest-popup__avatar">
            <span className="material-symbols-outlined text-[18px]">auto_awesome</span>
          </div>
          <div className="quest-popup__who">
            <div className="quest-popup__who-label">Ton mentor</div>
            <span className="quest-popup__pill">
              <span className="material-symbols-outlined text-[12px]">flag</span>
              {objectiveTitle} · {stepIndex}/{totalSteps}
            </span>
          </div>
          <button
            type="button"
            className="quest-popup__close"
            onClick={onClose}
            aria-label="Fermer"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        <div className="quest-popup__title">{stepTitle}</div>
        <div className="quest-popup__instr">{instruction}</div>

        <div className="quest-popup__actions">
          <button type="button" className="quest-popup__start" onClick={onStart}>
            <span className="material-symbols-outlined text-[18px]">play_arrow</span>
            C'est parti
          </button>
          <button type="button" className="quest-popup__secondary" onClick={onExplore}>
            Explorer d'abord
          </button>
        </div>

        <div className="quest-popup__foot">
          <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
          ensuite, ton mentor t'attend à droite, replié
        </div>
      </div>
    </div>
  );
}
