import React from 'react';
import { MasteryConcept, DidacticLevel } from '../types';
import { DIDACTIC_LEVELS, getLevelConfig } from '../lib/didacticLevels';
import { CurrentMission, getObjectiveProgress } from '../lib/curriculum/progression';
import { getQuestPassState } from '../lib/curriculum/questPass';
import { StepCompletionRecord } from '../lib/curriculum/skillTree';
import { MissionHelpController } from '../hooks/useMissionHelp';
import LearningMentor from './LearningMentor';
import LlmLogPanel from './LlmLogPanel';

interface RightSidebarProps {
  concepts: MasteryConcept[];
  didacticLevel: DidacticLevel;
  onDidacticLevelChange: (level: DidacticLevel) => void;
  onToggleConcept: (id: string) => void;
  onViewProgress: () => void;
  activeCode: string;
  activeFile: string;
  activeError: string | null;
  lastStdout: string;
  completedStepIds: string[];
  stepProgress?: StepCompletionRecord[];
  onCompleteStep: (stepId: string) => void;
  currentMission: CurrentMission | null;
  missionHelp: MissionHelpController;
  lineExchange?: { key: number; line: number; user: string; assistant: string } | null;
  microQuest?: { label: string; task: string; intent?: string } | null;
  onClearMicroQuest?: () => void;
  onAcceptQuest?: (label: string, task: string) => void;
  onApplySandbox?: (snippet: string) => void;
  errorHelpTrigger?: number;
  llmLogRefreshKey?: number;
  onLlmLogged?: () => void;
}

export default function RightSidebar({
  concepts,
  didacticLevel,
  onDidacticLevelChange,
  onViewProgress,
  activeCode,
  activeFile,
  activeError,
  lastStdout,
  completedStepIds,
  stepProgress = [],
  onCompleteStep,
  currentMission,
  missionHelp,
  lineExchange,
  microQuest,
  onClearMicroQuest,
  onAcceptQuest,
  onApplySandbox,
  errorHelpTrigger = 0,
  llmLogRefreshKey = 0,
  onLlmLogged,
}: RightSidebarProps) {
  const activeConfig = getLevelConfig(didacticLevel);
  const mission = currentMission;
  const questPass = getQuestPassState(completedStepIds, didacticLevel);

  const progress = getObjectiveProgress(completedStepIds, stepProgress);

  const tryValidateMission = () => {
    if (!mission?.step.verify) return;
    if (mission.step.verify(activeCode, lastStdout)) {
      onCompleteStep(mission.step.id);
    }
  };

  const missionPassed = mission?.step.verify?.(activeCode, lastStdout) ?? false;

  return (
    <aside className="w-[300px] bg-[#1a1b1e] border-l border-[#2d2d2d] flex flex-col overflow-hidden flex-shrink-0 select-none">
      <div className="bg-[#131415] border-b border-[#2d2d2d] px-4 py-3 flex justify-between items-center flex-shrink-0">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-[18px] text-[#007acc]">route</span>
          <span className="text-xs font-bold text-gray-200 uppercase tracking-wider font-sans">
            Parcours
          </span>
        </div>
        <span className="text-[10px] text-gray-500" title="Crédit partiel si aide utilisée (75 % guidé, 50 % révélation)">
          {progress}% maîtrise
        </span>
      </div>

      <div className="flex-1 overflow-y-auto bg-[#17181c] p-3 flex flex-col gap-3 ui-surface--dark">
        <section className="rounded-xl border border-purple-900/40 bg-[#131415] p-2.5">
          <div className="flex items-center justify-between mb-1.5">
            <h3 className="text-[10px] font-bold text-purple-300 uppercase tracking-wider font-sans">
              {questPass.seasonLabel}
            </h3>
            <span className="text-[9px] text-purple-400/80">{questPass.xp} XP</span>
          </div>
          <div className="flex items-center gap-1 mb-1">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className={`h-1.5 flex-1 rounded-full ${
                  i < questPass.currentTier.level ? 'bg-purple-500' : 'bg-[#2a2d35]'
                }`}
              />
            ))}
          </div>
          <p className="text-[9px] text-gray-500 font-sans leading-snug">
            {questPass.currentTier.badge} Palier {questPass.currentTier.level} · {questPass.currentTier.title}
            {questPass.nextTier && ` — ${questPass.progressInTier}% vers « ${questPass.nextTier.unlock} »`}
          </p>
        </section>

        <section className="rounded-xl border border-[#007acc]/30 bg-[#0f1419] p-3">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-[10px] font-bold text-[#007acc] uppercase tracking-wider">Étape en cours</h3>
            {mission && (
              <span className="text-[9px] text-gray-500">
                {mission.stepIndex}/{mission.totalSteps}
              </span>
            )}
          </div>

          {mission ? (
            <>
              {microQuest && (
                <div className="mb-2 rounded-lg border border-[#007acc]/50 bg-[#007acc]/10 px-2.5 py-2 animate-fade-in">
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <p className="text-[10px] font-bold text-[#7ec8ff] uppercase tracking-wide font-sans">
                      Quête choisie
                    </p>
                    <button
                      type="button"
                      onClick={onClearMicroQuest}
                      className="text-gray-500 hover:text-gray-300 bg-transparent border-none cursor-pointer p-0"
                      aria-label="Retirer la quête"
                    >
                      <span className="material-symbols-outlined text-[14px]">close</span>
                    </button>
                  </div>
                  <p className="text-xs font-semibold text-gray-100 mb-0.5 font-sans">{microQuest.label}</p>
                  <p className="text-[11px] text-gray-400 leading-relaxed font-sans">{microQuest.task}</p>
                  {microQuest.intent && (
                    <p className="text-[10px] text-amber-300/90 mt-1.5 font-sans">
                      Vérification auto après modification + Run Script
                    </p>
                  )}
                </div>
              )}

              <p className="text-xs font-semibold text-gray-100 mb-1 font-sans">{mission.step.title}</p>
              <p className="text-[11px] text-gray-400 leading-relaxed font-sans mb-2">{mission.step.instruction}</p>

              {didacticLevel === 3 && mission.step.challengeType === 'adapt' && (
                <p className="text-[10px] text-amber-400/90 mb-2 font-sans">
                  Mission pratique : modifiez le code vous-même, puis validez.
                </p>
              )}

              {missionHelp.isOpen ? (
                <div className="mt-2 rounded-lg border border-amber-700/40 bg-amber-950/25 px-2.5 py-2">
                  <p className="text-[10px] text-amber-200 font-sans flex items-center gap-1 mb-1.5">
                    <span className="material-symbols-outlined text-[13px]">pin_drop</span>
                    Aide ouverte à la ligne {missionHelp.anchorLine + 1}
                  </p>
                  <button
                    type="button"
                    onClick={missionHelp.closeHelp}
                    className="ui-skeuo-btn ui-skeuo-btn--block ui-skeuo-btn--sm ui-skeuo-btn--ghost w-full"
                  >
                    Fermer l'aide
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={missionHelp.startHelp}
                  className="ui-skeuo-btn ui-skeuo-btn--block ui-skeuo-btn--sm ui-skeuo-btn--warm w-full mt-2"
                >
                  <span className="material-symbols-outlined text-[14px]">help</span>
                  Demander de l'aide
                </button>
              )}

              {mission.step.verify && (
                <button
                  type="button"
                  data-coach-target="validate-mission"
                  onClick={tryValidateMission}
                  className={`ui-skeuo-btn ui-skeuo-btn--block ui-skeuo-btn--sm w-full mt-2 ${
                    missionPassed ? 'ui-skeuo-btn--success' : ''
                  }`}
                >
                  {missionPassed ? 'Valider et continuer ✓' : 'Vérifier ma mission'}
                </button>
              )}

              {!mission.step.verify && (
                <button
                  type="button"
                  onClick={() => onCompleteStep(mission.step.id)}
                  className="ui-skeuo-btn ui-skeuo-btn--block ui-skeuo-btn--sm ui-skeuo-btn--ghost w-full mt-2"
                >
                  J'ai terminé cette étape
                </button>
              )}
            </>
          ) : (
            <p className="text-[11px] text-green-400 font-sans">
              Parcours actuel terminé — explorez l'arbre de compétences ou passez au niveau suivant.
            </p>
          )}

          <button
            type="button"
            onClick={onViewProgress}
            className="mt-2 text-[10px] text-gray-500 hover:text-[#007acc] bg-transparent border-none cursor-pointer p-0 font-sans underline"
          >
            Voir l'arbre de compétences
          </button>
        </section>

        <LearningMentor
          activeCode={activeCode}
          activeFile={activeFile}
          activeError={activeError}
          didacticLevel={didacticLevel}
          missionHint={mission?.step.instruction}
          missionTitle={mission?.step.title}
          lineExchange={lineExchange}
          onAcceptQuest={onAcceptQuest}
          onApplySandbox={onApplySandbox}
          errorHelpTrigger={errorHelpTrigger}
          onLlmLogged={onLlmLogged}
        />

        <LlmLogPanel refreshKey={llmLogRefreshKey} />

        <section className="rounded-xl border border-[#2d2d2d] bg-[#131415] p-2.5">
          <h3 className="text-[10px] font-bold text-gray-400 tracking-wider uppercase mb-2 font-sans">
            Niveau d'aide
          </h3>
          <div className="flex gap-1">
            {DIDACTIC_LEVELS.map((cfg) => (
              <button
                key={cfg.level}
                type="button"
                onClick={() => onDidacticLevelChange(cfg.level)}
                className={`ui-skeuo-btn ui-skeuo-btn--sm flex-1 py-1.5 px-1 text-[10px] font-semibold font-sans ${
                  didacticLevel === cfg.level ? 'ui-skeuo-btn--pressed' : 'ui-skeuo-btn--ghost'
                }`}
              >
                {cfg.name}
              </button>
            ))}
          </div>
          <p className="text-[9px] text-gray-500 mt-2 font-sans leading-snug">{activeConfig.description}</p>
        </section>
      </div>
    </aside>
  );
}
