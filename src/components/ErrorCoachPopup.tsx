import React from 'react';
import { PythonDiagnostic } from '../lib/pythonDiagnostics';

interface ErrorCoachPopupProps {
  diagnostic: PythonDiagnostic;
  onDismiss: () => void;
  onGoToLine: () => void;
  onAskMentor: () => void;
}

export default function ErrorCoachPopup({
  diagnostic,
  onDismiss,
  onGoToLine,
  onAskMentor,
}: ErrorCoachPopupProps) {
  const lineNum = diagnostic.lineIndex + 1;
  const typeLabel =
    diagnostic.exceptionType === 'SyntaxError'
      ? 'Syntaxe'
      : diagnostic.exceptionType === 'NameError'
        ? 'Nom inconnu'
        : 'Indentation';

  return (
    <div className="error-coach-popup ui-surface--light animate-fade-in" role="alertdialog" aria-labelledby="error-coach-title">
      <div className="error-coach-popup__header">
        <span className="material-symbols-outlined text-[22px] text-red-500">error</span>
        <div className="min-w-0 flex-1">
          <p id="error-coach-title" className="text-sm font-bold text-red-900">
            Erreur Python · {typeLabel}
          </p>
          <p className="text-[10px] text-red-700/80">Ligne {lineNum} · le script s&apos;est arrêté</p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="text-gray-400 hover:text-gray-700 bg-transparent border-none cursor-pointer p-0"
          aria-label="Fermer"
        >
          <span className="material-symbols-outlined text-[18px]">close</span>
        </button>
      </div>

      <p className="error-coach-popup__hint">{diagnostic.hint}</p>

      {diagnostic.fixPreview && (
        <div className="error-coach-popup__fix">
          <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wide">Piste</span>
          <code className="text-[11px] font-mono text-emerald-800">{diagnostic.fixPreview}</code>
        </div>
      )}

      <div className="error-coach-popup__actions">
        <button type="button" onClick={onGoToLine} className="ui-skeuo-btn ui-skeuo-btn--sm ui-skeuo-btn--warm">
          <span className="material-symbols-outlined text-[14px]">my_location</span>
          Voir la ligne {lineNum}
        </button>
        <button type="button" onClick={onAskMentor} className="ui-skeuo-btn ui-skeuo-btn--sm ui-skeuo-btn--success">
          <span className="material-symbols-outlined text-[14px]">psychology</span>
          Comprendre l&apos;erreur
        </button>
        <button type="button" onClick={onDismiss} className="ui-skeuo-btn ui-skeuo-btn--sm ui-skeuo-btn--ghost">
          Plus tard
        </button>
      </div>
    </div>
  );
}
