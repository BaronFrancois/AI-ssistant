import React from 'react';
import { MasteryConcept } from '../types';
import {
  PYTHON_SKILL_MODULES,
  StepCompletionRecord,
  getGlobalMasteryPercent,
  getModuleMasteryPercent,
  HELP_CREDIT,
} from '../lib/curriculum/skillTree';
import { GLOBAL_OBJECTIVES } from '../lib/curriculum/objectives';

interface ProgressTreeProps {
  concepts: MasteryConcept[];
  stepProgress: StepCompletionRecord[];
  onBackToCode: () => void;
  onToggleConcept: (id: string) => void;
}

export default function ProgressTree({
  concepts,
  stepProgress,
  onBackToCode,
  onToggleConcept,
}: ProgressTreeProps) {
  const progressPercent = getGlobalMasteryPercent(stepProgress);
  const stepById = React.useMemo(
    () =>
      new Map(
        GLOBAL_OBJECTIVES.flatMap((objective) =>
          objective.steps.map((step) => [step.id, step] as const)
        )
      ),
    []
  );

  const modules = PYTHON_SKILL_MODULES.map((mod) => {
    const { credited, max, ratio } = getModuleMasteryPercent(mod.id, stepProgress);
    const prereqOk =
      !mod.prerequisites?.length ||
      mod.prerequisites.every((p) => concepts.find((c) => c.id === p)?.mastered);
    const hasSteps = mod.stepIds.length > 0;
    const mastered = ratio >= 0.85;
    const inProgress = credited > 0 && !mastered;
    return {
      ...mod,
      credited,
      max,
      ratio,
      prereqOk,
      hasSteps,
      mastered,
      inProgress,
      current: hasSteps && prereqOk && !mastered,
    };
  });

  const activeCount = modules.filter((m) => m.mastered).length;

  return (
    <div className="h-full overflow-y-auto bg-slate-900 text-white p-8 flex flex-col gap-6 font-sans">
      <div className="flex justify-between items-center border-b border-slate-800 pb-5">
        <div className="flex items-center gap-3">
          <button
            onClick={onBackToCode}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-gray-300 text-xs font-semibold hover:text-white transition-all cursor-pointer"
          >
            <span className="material-symbols-outlined text-sm">arrow_back</span>
            Retour à l'éditeur
          </button>
          <div className="h-5 w-px bg-slate-800" />
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
              <span className="material-symbols-outlined text-[#6366f1]">mediation</span>
              Arbre de compétences Python
            </h1>
            <p className="text-xs text-slate-400">
              100 % = tous les modules validés sans aide · aide = crédit réduit
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 bg-slate-950 px-5 py-2.5 rounded-xl border border-slate-800">
          <div className="flex flex-col text-right">
            <span className="text-[10px] text-slate-400 font-bold tracking-wider uppercase">Maîtrise</span>
            <span className="text-lg font-black text-[#6366f1]">{progressPercent}%</span>
          </div>
          <div className="w-24 bg-slate-800 h-2 rounded-full overflow-hidden">
            <div
              className="bg-indigo-500 h-full transition-all duration-1000"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      <div className="bg-gradient-to-r from-indigo-950 to-slate-900 border border-indigo-900/50 rounded-2xl p-5 flex items-start gap-5">
        <div className="text-4xl">🎓</div>
        <div>
          <h3 className="text-sm font-semibold text-indigo-200">Crédit partiel selon l'aide</h3>
          <p className="text-xs text-slate-300 leading-relaxed mt-1">
            Chaque module pèse un pourcentage du total (ex. Fonctions = 40 %). Terminer avec le mentor
            ligne ou des indices compte à <strong>{Math.round(HELP_CREDIT.guided * 100)} %</strong> du crédit ;
            révélation complète à <strong>{Math.round(HELP_CREDIT.heavy * 100)} %</strong>.
            Ex. module 40 % avec aide guidée → <strong>{40 * HELP_CREDIT.guided} %</strong> du total.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 my-2">
        {modules.map((m, index) => (
          <div
            key={m.id}
            className={`rounded-xl p-5 border transition-all duration-300 relative flex flex-col justify-between ${
              m.mastered
                ? 'bg-slate-950/80 border-indigo-500/30 shadow-md shadow-indigo-950/20'
                : m.current
                  ? 'bg-slate-950/40 border-amber-500/40'
                  : m.hasSteps && m.prereqOk
                    ? 'bg-slate-950/50 border-slate-700'
                    : 'bg-slate-950/20 border-slate-800 opacity-60'
            }`}
          >
            <div className="absolute top-4 right-4 flex items-center gap-1.5">
              {m.mastered ? (
                <span className="px-2 py-0.5 rounded-full bg-indigo-950 border border-indigo-500/40 text-[10px] text-indigo-300 font-bold">
                  MAÎTRISÉ
                </span>
              ) : m.current ? (
                <span className="px-2 py-0.5 rounded-full bg-amber-950 border border-amber-500/40 text-[10px] text-amber-300 font-bold animate-pulse">
                  EN COURS
                </span>
              ) : !m.hasSteps ? (
                <span className="px-2 py-0.5 rounded-full bg-slate-900 border border-slate-700 text-[10px] text-slate-500 font-bold">
                  BIENTÔT
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full bg-slate-900 border border-slate-700 text-[10px] text-slate-500 font-bold">
                  {m.prereqOk ? 'À FAIRE' : 'SUGGERE APRES PREREQUIS'}
                </span>
              )}
            </div>

            <div>
              <div className="flex items-center gap-1.5 text-slate-400 font-semibold text-[10px] uppercase tracking-wider">
                <span>Module {index + 1}</span>
                <span>•</span>
                <span>Poids {m.weight} %</span>
              </div>

              <h3 className="font-bold text-sm mt-1.5 text-white">{m.title}</h3>
              <p className="text-xs text-slate-400 leading-relaxed mt-2">{m.description}</p>

              <div className="mt-3">
                <span className="text-[10px] text-slate-500 font-bold uppercase block mb-1.5">
                  Notions couvertes
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {m.lessons.map((lesson) => (
                    <span
                      key={lesson}
                      className="text-[10px] px-2 py-1 rounded-md bg-slate-900 text-slate-300 border border-slate-800"
                    >
                      {lesson}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-3">
                <div className="flex justify-between text-[10px] text-slate-500 mb-1">
                  <span>Crédit obtenu</span>
                  <span>
                    {m.credited.toFixed(1)} / {m.max} %
                  </span>
                </div>
                <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                  <div
                    className="bg-indigo-500 h-full transition-all"
                    style={{ width: `${m.max > 0 ? (m.credited / m.max) * 100 : 0}%` }}
                  />
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-800">
                <span className="text-[10px] text-slate-500 font-bold uppercase block mb-1.5">
                  Étapes liées
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {m.stepIds.length > 0 ? (
                    m.stepIds.map((stepId) => {
                      const rec = stepProgress.find((r) => r.stepId === stepId);
                      const step = stepById.get(stepId);
                      const label = rec
                        ? `${step?.title ?? stepId} (${Math.round(HELP_CREDIT[rec.helpLevel] * 100)}%)`
                        : (step?.title ?? stepId);
                      return (
                        <span
                          key={stepId}
                          title={step?.instruction ?? stepId}
                          className={`text-[10px] px-2 py-1 rounded-md border ${
                            rec
                              ? 'bg-indigo-950/40 text-indigo-200 border-indigo-800'
                              : 'bg-slate-900 text-slate-400 border-slate-800'
                          }`}
                        >
                          {label}
                        </span>
                      );
                    })
                  ) : (
                    m.lessons.map((lesson) => (
                      <span
                        key={lesson}
                        className="text-[10px] px-2 py-1 rounded-md bg-slate-900 text-slate-500 border border-slate-800"
                      >
                        {lesson}
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-800/50 flex justify-between items-center text-xs">
              <span className="text-slate-500">{activeCount} modules valides</span>
              <button
                onClick={() => onToggleConcept(m.conceptIds[0] ?? m.id)}
                className="text-[10px] font-bold px-2 py-1 rounded text-indigo-400 hover:bg-indigo-950/25"
                title="Debug uniquement"
              >
                Debug
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-slate-950 border border-slate-800 rounded-xl p-5 mt-auto flex flex-col md:flex-row justify-between items-center gap-4 text-xs">
        <div>
          <div className="font-bold text-white">Parcours non bloquant</div>
          <div className="text-slate-400 mt-0.5">
            Les prérequis sont des suggestions — vous pouvez avancer dans l'ordre qui vous convient.
          </div>
        </div>
        <button
          onClick={onBackToCode}
          className="px-5 py-2.5 rounded-lg bg-[#0058bd] hover:bg-blue-700 text-white font-bold transition-all cursor-pointer"
        >
          Retourner à l'éditeur
        </button>
      </div>
    </div>
  );
}
