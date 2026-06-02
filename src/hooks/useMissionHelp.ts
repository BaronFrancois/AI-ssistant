import { useCallback, useEffect, useMemo, useState } from 'react';
import { DidacticLevel, FlowTraceResult } from '../types';
import { CurriculumStep } from '../lib/curriculum/objectives';
import {
  CoachMode,
  formatFlowForPrompt,
  getMissionEditTarget,
  getMissionFlowAnchor,
  localCoachFallback,
} from '../lib/curriculum/missionHelp';
import { offlineFlowFallback, traceFlow } from '../lib/codeAnalysis';
import { fetchGeminiStream } from '../lib/geminiStream';

export type MissionHelpPhase = 'idle' | 'asking' | 'guiding' | 'revealed';

export function useMissionHelp(
  activeCode: string,
  didacticLevel: DidacticLevel,
  step: CurriculumStep | null | undefined
) {
  const [phase, setPhase] = useState<MissionHelpPhase>('idle');
  const [userIntent, setUserIntent] = useState('');
  const [feedback, setFeedback] = useState('');
  const [flow, setFlow] = useState<FlowTraceResult | null>(null);
  const [hintIndex, setHintIndex] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setPhase('idle');
    setUserIntent('');
    setFeedback('');
    setFlow(null);
    setHintIndex(0);
  }, [step?.id]);

  const baseAnchor = step ? getMissionFlowAnchor(activeCode, step.id) : 0;

  const editTarget = useMemo(() => {
    if (!step) return null;
    const target = getMissionEditTarget(activeCode, step.id);
    if (!target) return null;
    if (phase === 'revealed') return target;
    if (
      phase === 'guiding' &&
      step.id === 'adapt-greeting' &&
      flow?.steps?.length &&
      hintIndex >= flow.steps.length - 1
    ) {
      return target;
    }
    return null;
  }, [phase, step, activeCode, flow, hintIndex]);

  const anchorLine = useMemo(() => {
    if (editTarget) return editTarget.lineIndex;
    if (flow?.steps?.length && (phase === 'guiding' || phase === 'revealed')) {
      return flow.steps[hintIndex]?.line ?? baseAnchor;
    }
    return baseAnchor;
  }, [flow, hintIndex, phase, baseAnchor, editTarget]);

  const loadFlow = useCallback(async (): Promise<FlowTraceResult | null> => {
    if (!step) return null;
    const anchor = getMissionFlowAnchor(activeCode, step.id);
    let result = await traceFlow(activeCode, didacticLevel, { lineIndex: anchor });
    if (!result?.steps?.length) {
      result = offlineFlowFallback(activeCode, anchor);
    }
    if (!result?.steps?.length && activeCode.trim()) {
      result = {
        global_flow: 'Le script s\'exécute de haut en bas, ligne par ligne.',
        steps: activeCode
          .split('\n')
          .map((line, i) => ({
            line: i,
            title: `Ligne ${i + 1}`,
            explanation: line.trim()
              ? `« ${line.trim().slice(0, 60)}${line.trim().length > 60 ? '…' : ''} »`
              : 'Ligne vide.',
          }))
          .filter((s) => activeCode.split('\n')[s.line]?.trim()),
      };
    }
    setFlow(result);
    return result;
  }, [activeCode, didacticLevel, step]);

  const askCoach = useCallback(
    async (mode: CoachMode, intent: string, flowData: FlowTraceResult | null, hint: number) => {
      if (!step) return;
      setLoading(true);
      setFeedback('');
      try {
        const full = await fetchGeminiStream(
          '/api/gemini/coach',
          {
            mode,
            level: didacticLevel,
            code: activeCode,
            missionTitle: step.title,
            missionInstruction: step.instruction,
            challengeType: step.challengeType,
            userIntent: intent,
            flowContext: formatFlowForPrompt(flowData),
            hintIndex: hint,
          },
          (text) => setFeedback(text)
        );
        if (!full || String(full).startsWith('[Mode hors-ligne]')) {
          setFeedback(localCoachFallback(mode, step, intent, flowData, hint));
        }
      } catch {
        setFeedback(localCoachFallback(mode, step, intent, flowData, hint));
      } finally {
        setLoading(false);
      }
    },
    [activeCode, didacticLevel, step]
  );

  const startHelp = useCallback(() => {
    if (!step) return;
    setPhase('asking');
    setFeedback('');
    setHintIndex(0);
    setUserIntent('');
  }, [step]);

  const submitIntent = useCallback(async () => {
    if (!userIntent.trim() || loading || !step) return;
    const flowData = await loadFlow();
    setPhase('guiding');
    setHintIndex(0);
    await askCoach('evaluate', userIntent, flowData, 0);
  }, [userIntent, loading, step, loadFlow, askCoach]);

  const nextHint = useCallback(async () => {
    if (!flow?.steps?.length || loading) return;
    const next = Math.min(hintIndex + 1, flow.steps.length - 1);
    setHintIndex(next);
    await askCoach('hint', userIntent, flow, next);
  }, [flow, hintIndex, loading, userIntent, askCoach]);

  const revealAnswer = useCallback(async () => {
    setPhase('revealed');
    await askCoach('reveal', userIntent, flow, hintIndex);
  }, [askCoach, userIntent, flow, hintIndex]);

  const closeHelp = useCallback(() => {
    setPhase('idle');
    setUserIntent('');
    setFeedback('');
    setHintIndex(0);
  }, []);

  return {
    phase,
    isOpen: phase !== 'idle',
    userIntent,
    setUserIntent,
    feedback,
    flow,
    hintIndex,
    loading,
    anchorLine,
    editTarget,
    startHelp,
    submitIntent,
    nextHint,
    revealAnswer,
    closeHelp,
  };
}

export type MissionHelpController = ReturnType<typeof useMissionHelp>;
