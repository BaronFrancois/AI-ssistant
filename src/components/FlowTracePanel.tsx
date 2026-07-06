import React from 'react';
import { FlowStep } from '../types';

interface FlowTracePanelProps {
  anchorLine: number;
  scrollTop: number;
  steps: FlowStep[];
  currentStep: number;
  onStepChange: (step: number) => void;
  onClose: () => void;
  globalFlow?: string;
  loading?: boolean;
  title?: string;
  variant?: 'flow' | 'words';
}

const LINE_HEIGHT = 22;
const PADDING_TOP = 16;

export default function FlowTracePanel({
  anchorLine,
  scrollTop,
  steps,
  currentStep,
  onStepChange,
  onClose,
  globalFlow,
  loading,
  title,
  variant = 'flow',
}: FlowTracePanelProps) {
  const step = steps[currentStep];
  const top = Math.max(PADDING_TOP, anchorLine * LINE_HEIGHT + PADDING_TOP - scrollTop);
  const isWords = variant === 'words';
  const panelClass = isWords ? 'flow-trace-panel flow-trace-panel--words' : 'flow-trace-panel';
  const icon = isWords ? 'text_fields' : 'route';
  const titleColor = isWords ? 'text-purple-900' : 'text-emerald-900';

  return (
    <div
      className={`absolute z-[60] w-[min(300px,calc(100%-24px))] ${panelClass} animate-fade-in pointer-events-auto font-sans flex flex-col`}
      style={{
        top,
        right: 8,
        maxHeight: `min(320px, calc(100% - ${top}px - 16px))`,
        overflow: 'hidden',
      }}
    >
      <div className={`flex items-center justify-between gap-2 pb-2 border-b flex-shrink-0 ${isWords ? 'border-purple-200/60' : 'border-emerald-200/60'}`}>
        <div className="flex items-center gap-1.5 min-w-0">
          <span className={`material-symbols-outlined text-[18px] flex-shrink-0 ${isWords ? 'text-purple-600' : 'text-emerald-600'}`}>{icon}</span>
          <span className={`text-xs font-bold truncate ${titleColor}`}>{title ?? (isWords ? 'Mot à mot' : "Exécution pas à pas")}</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-gray-400 hover:text-gray-700 bg-transparent border-none cursor-pointer p-0 flex-shrink-0"
        >
          <span className="material-symbols-outlined text-[16px]">close</span>
        </button>
      </div>

      {loading ? (
        <div className={`flex items-center gap-2 text-xs py-4 ${isWords ? 'text-purple-700' : 'text-emerald-700'}`}>
          <span className="material-symbols-outlined text-sm animate-spin">autorenew</span>
          {isWords ? 'Décryptage…' : 'Analyse du flux en cours…'}
        </div>
      ) : step ? (
        <>
          <div className="flow-trace-panel__scroll flex-1 min-h-0 overflow-y-auto pt-2 pr-0.5">
            <div className="flex items-center gap-1 mb-2">
              {steps.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => onStepChange(i)}
                  className={`h-1.5 flex-1 rounded-full border-none cursor-pointer transition-all ${
                    i === currentStep
                      ? isWords ? 'bg-purple-500' : 'bg-emerald-500'
                      : i < currentStep
                        ? isWords ? 'bg-purple-300' : 'bg-emerald-300'
                        : isWords ? 'bg-purple-100' : 'bg-emerald-100'
                  }`}
                  title={`Étape ${i + 1}`}
                />
              ))}
            </div>

            <div className={`text-[10px] font-bold uppercase tracking-wider mb-1 ${isWords ? 'text-purple-600' : 'text-emerald-600'}`}>
              {isWords ? 'Mot' : 'Étape'} {currentStep + 1} / {steps.length}
              {!isWords && step && (
                <span className="font-normal normal-case ml-1 text-gray-500">· L{step.line + 1}</span>
              )}
            </div>
            <h4 className="text-sm font-semibold text-gray-900 mb-1.5">{step.title}</h4>
            {step.token && (
              <code className={`text-[10px] px-1.5 py-0.5 rounded border mb-2 inline-block font-mono ${isWords ? 'bg-purple-50 text-purple-800 border-purple-200' : 'bg-emerald-50 text-emerald-800 border-emerald-200'}`}>
                {step.token}
              </code>
            )}
            <p className="text-xs text-gray-700 leading-relaxed">{step.explanation}</p>

            {globalFlow && currentStep === steps.length - 1 && (
              <p className={`mt-3 text-[10px] text-gray-500 leading-relaxed border-t pt-2 ${isWords ? 'border-purple-100' : 'border-emerald-100'}`}>
                <strong className="text-gray-600">{isWords ? 'Ligne :' : "Vue d'ensemble :"}</strong> {globalFlow}
              </p>
            )}
          </div>

          <div className={`flow-trace-panel__nav flex gap-2 justify-between items-center pt-2 mt-2 border-t flex-shrink-0 ${isWords ? 'border-purple-100' : 'border-emerald-100'}`}>
            <button
              type="button"
              disabled={currentStep === 0}
              onClick={() => onStepChange(currentStep - 1)}
              className={`px-2.5 py-1 text-[11px] bg-white border rounded-md disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${isWords ? 'border-purple-200 hover:bg-purple-50' : 'border-emerald-200 hover:bg-emerald-50'}`}
            >
              ← Préc.
            </button>
            <span className="text-[10px] font-semibold text-gray-400 tabular-nums">
              {currentStep + 1}/{steps.length}
            </span>
            <button
              type="button"
              disabled={currentStep === steps.length - 1}
              onClick={() => onStepChange(currentStep + 1)}
              className={`px-2.5 py-1 text-[11px] text-white border-none rounded-md disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${isWords ? 'bg-purple-600 hover:bg-purple-700' : 'bg-emerald-600 hover:bg-emerald-700'}`}
            >
              Suiv. →
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}

export { LINE_HEIGHT, PADDING_TOP };
