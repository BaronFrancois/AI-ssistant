import React from 'react';
import { FlowTraceResult } from '../types';
import { MissionHelpPhase } from '../hooks/useMissionHelp';
import { MissionEditTarget } from '../lib/curriculum/missionHelp';
import { CoachAnnotation } from '../lib/coach/annotations';
import { LINE_HEIGHT, PADDING_TOP } from './FlowTracePanel';

interface MissionHelpPanelProps {
  anchorLine: number;
  scrollTop: number;
  phase: MissionHelpPhase;
  stepTitle: string;
  userIntent: string;
  onUserIntentChange: (value: string) => void;
  feedback: string;
  flow: FlowTraceResult | null;
  hintIndex: number;
  loading: boolean;
  editTarget: MissionEditTarget | null;
  coachAnnotations: CoachAnnotation[];
  primaryCoachId: string | null;
  onCoachAction: (annotation: CoachAnnotation) => void;
  onSubmitIntent: () => void;
  onNextHint: () => void;
  onReveal: () => void;
  onClose: () => void;
}

export default function MissionHelpPanel({
  anchorLine,
  scrollTop,
  phase,
  stepTitle,
  userIntent,
  onUserIntentChange,
  feedback,
  flow,
  hintIndex,
  loading,
  editTarget,
  coachAnnotations,
  primaryCoachId,
  onCoachAction,
  onSubmitIntent,
  onNextHint,
  onReveal,
  onClose,
}: MissionHelpPanelProps) {
  const top = Math.max(PADDING_TOP, anchorLine * LINE_HEIGHT + PADDING_TOP - scrollTop);
  const flowStep = flow?.steps[hintIndex];

  return (
    <div
      className="absolute z-[65] w-[min(340px,calc(100%-32px))] mission-help-panel animate-fade-in pointer-events-auto font-sans"
      style={{
        top,
        right: 8,
        maxHeight: `calc(100% - ${top}px - 16px)`,
      }}
    >
      <div className="flex items-center justify-between gap-2 mb-2 pb-2 border-b border-amber-200/70">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="material-symbols-outlined text-[18px] text-amber-600 flex-shrink-0">help</span>
          <div className="min-w-0">
            <span className="text-xs font-bold text-amber-900 block truncate">Aide · {stepTitle}</span>
            <span className="text-[9px] text-amber-700/80">Ligne {anchorLine + 1}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer l'aide"
          className="text-gray-400 hover:text-gray-700 bg-transparent border-none cursor-pointer p-0 flex-shrink-0"
        >
          <span className="material-symbols-outlined text-[16px]">close</span>
        </button>
      </div>

      {phase === 'asking' && (
        <>
          <p className="text-xs text-gray-700 leading-relaxed mb-2">
            Que pensez-vous qu'il faut faire pour cette étape ?
          </p>
          <textarea
            value={userIntent}
            onChange={(e) => onUserIntentChange(e.target.value)}
            disabled={loading}
            autoFocus
            placeholder="Ex : modifier l'appel pour changer le nom…"
            className="w-full text-xs bg-white/80 border border-amber-200 rounded-lg px-2 py-1.5 text-gray-800 resize-none h-16 focus:outline-none focus:border-amber-500 placeholder-gray-400 mb-2"
          />
          <button
            type="button"
            onClick={onSubmitIntent}
            disabled={loading || !userIntent.trim()}
            className="w-full py-2 text-xs bg-amber-600 hover:bg-amber-700 disabled:opacity-40 text-white rounded-lg border-none cursor-pointer font-semibold"
          >
            {loading ? 'Analyse…' : 'Valider ma réponse'}
          </button>
        </>
      )}

      {(phase === 'guiding' || phase === 'revealed') && (
        <>
          <div className="text-[10px] text-gray-500 italic border-l-2 border-amber-300 pl-2 mb-2">
            Vous : « {userIntent.trim()} »
          </div>

          {feedback && (
            <div className="text-xs text-gray-800 leading-relaxed whitespace-pre-wrap bg-white/60 rounded-lg p-2 border border-amber-100 mb-2 max-h-32 overflow-y-auto">
              {feedback}
            </div>
          )}

          {phase === 'guiding' && flowStep && flow?.steps && (
            <>
              <div className="flex items-center gap-1 mb-2">
                {flow.steps.map((_, i) => (
                  <div
                    key={i}
                    className={`h-1.5 flex-1 rounded-full transition-all ${
                      i === hintIndex
                        ? 'bg-amber-500'
                        : i < hintIndex
                          ? 'bg-amber-300'
                          : 'bg-amber-100'
                    }`}
                  />
                ))}
              </div>
              <div className="rounded-lg bg-amber-50/80 border border-amber-200 p-2 mb-2">
                <div className="text-[10px] font-bold text-amber-700 uppercase mb-1">
                  Pas à pas · étape {hintIndex + 1}/{flow.steps.length}
                </div>
                <h4 className="text-sm font-semibold text-gray-900 mb-1">{flowStep.title}</h4>
                {flowStep.token && (
                  <code className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-200 font-mono inline-block mb-1">
                    {flowStep.token}
                  </code>
                )}
                <p className="text-xs text-gray-700 leading-relaxed">{flowStep.explanation}</p>
              </div>
            </>
          )}

          {loading && !feedback && (
            <div className="text-[10px] text-amber-700 flex items-center gap-1 mb-2">
              <span className="material-symbols-outlined text-sm animate-spin">autorenew</span>
              Réflexion…
            </div>
          )}

          {phase === 'guiding' && !loading && (
            <div className="flex flex-col gap-1.5 pt-1 border-t border-amber-100">
              {flow && hintIndex < flow.steps.length - 1 && (
                <button
                  type="button"
                  onClick={onNextHint}
                  className="w-full py-1.5 text-[11px] bg-white border border-amber-300 text-amber-900 rounded-lg cursor-pointer hover:bg-amber-50"
                >
                  Indice suivant →
                </button>
              )}
              <button
                type="button"
                onClick={onReveal}
                className="w-full py-1.5 text-[11px] bg-purple-100 border border-purple-200 text-purple-900 rounded-lg cursor-pointer hover:bg-purple-50"
              >
                Je n'ai pas compris
              </button>
            </div>
          )}

          {coachAnnotations.length > 0 && (phase === 'guiding' || phase === 'revealed') && !loading && (
            <div className="coach-steps-list mb-2">
              <p className="text-[9px] font-bold text-amber-700 uppercase mb-1">À faire · cliquez</p>
              {coachAnnotations.map((ann) => (
                <button
                  key={ann.id}
                  type="button"
                  className={`coach-step-btn ${ann.id === primaryCoachId ? 'coach-step-btn--active' : ''}`}
                  onClick={() => onCoachAction(ann)}
                  disabled={ann.action === 'none'}
                >
                  <span className="material-symbols-outlined text-[14px] flex-shrink-0">
                    {ann.kind === 'ui' ? 'touch_app' : 'edit'}
                  </span>
                  <span>
                    <strong className="block text-[11px]">{ann.label}</strong>
                    <span className="text-[10px] opacity-80">{ann.hint}</span>
                  </span>
                </button>
              ))}
            </div>
          )}

          {phase === 'revealed' && !loading && (
            <>
              {editTarget && (
                <p className="text-[10px] text-amber-800 bg-amber-100/80 rounded-lg px-2 py-1.5 mb-1.5 border border-amber-300">
                  <span className="material-symbols-outlined text-[12px] align-middle mr-0.5">edit</span>
                  Modifiez <strong>{editTarget.highlightText}</strong> en <strong>{editTarget.replacementHint}</strong> — c'est surligné dans le code.
                </p>
              )}
              <p className="text-[10px] text-purple-700 pt-1 border-t border-amber-100">
                Essayez dans l'éditeur, puis validez la mission dans le panneau Parcours.
              </p>
            </>
          )}

          {phase === 'guiding' && editTarget && !loading && (
            <p className="text-[10px] text-amber-800 bg-amber-100/80 rounded-lg px-2 py-1.5 border border-amber-300">
              Regardez la ligne surlignée : remplacez <strong>{editTarget.highlightText}</strong> par <strong>{editTarget.replacementHint}</strong>.
            </p>
          )}
        </>
      )}
    </div>
  );
}
