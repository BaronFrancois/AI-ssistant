import React from 'react';

export interface LearnerProfile {
  sessionMinutes: number;
  edits: number;
  runs: number;
  errors: number;
  mentorOpens: number;
  selectionQuestions: number;
  autonomyScore: number;
  confidence: 'fragile' | 'building' | 'steady';
  promptContext: string;
}

export interface ComprehensionQuest {
  id: string;
  title: string;
  prompt: string;
  acceptText: string;
}

interface PersistedLearnerMemory {
  sessions: number;
  edits: number;
  runs: number;
  errors: number;
  mentorOpens: number;
  selectionQuestions: number;
  lastConfidence: LearnerProfile['confidence'];
  updatedAt: number;
}

const MEMORY_KEY = 'aissistant-learner-memory-v1';

function emptyMemory(): PersistedLearnerMemory {
  return {
    sessions: 0,
    edits: 0,
    runs: 0,
    errors: 0,
    mentorOpens: 0,
    selectionQuestions: 0,
    lastConfidence: 'building',
    updatedAt: 0,
  };
}

function loadMemory(): PersistedLearnerMemory {
  if (typeof window === 'undefined') return emptyMemory();
  try {
    const raw = localStorage.getItem(MEMORY_KEY);
    if (!raw) return emptyMemory();
    return { ...emptyMemory(), ...JSON.parse(raw) };
  } catch {
    return emptyMemory();
  }
}

function saveMemory(memory: PersistedLearnerMemory) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(MEMORY_KEY, JSON.stringify(memory));
}

export function useLearnerProfile(activeCode: string, activeError: string | null) {
  const startedAtRef = React.useRef(Date.now());
  const lastCodeRef = React.useRef(activeCode);
  const lastQuestAtRef = React.useRef(0);
  const [memoryBase] = React.useState(() => {
    const loaded = loadMemory();
    const next = {
      ...loaded,
      sessions: loaded.sessions + 1,
      updatedAt: Date.now(),
    };
    saveMemory(next);
    return next;
  });
  const [edits, setEdits] = React.useState(0);
  const [runs, setRuns] = React.useState(0);
  const [errors, setErrors] = React.useState(0);
  const [mentorOpens, setMentorOpens] = React.useState(0);
  const [selectionQuestions, setSelectionQuestions] = React.useState(0);
  const [tick, setTick] = React.useState(0);
  const [quest, setQuest] = React.useState<ComprehensionQuest | null>(null);

  React.useEffect(() => {
    const id = window.setInterval(() => setTick((n) => n + 1), 30_000);
    return () => window.clearInterval(id);
  }, []);

  React.useEffect(() => {
    if (lastCodeRef.current !== activeCode) {
      lastCodeRef.current = activeCode;
      setEdits((n) => n + 1);
    }
  }, [activeCode]);

  React.useEffect(() => {
    if (activeError) setErrors((n) => n + 1);
  }, [activeError]);

  const recordRun = React.useCallback(() => setRuns((n) => n + 1), []);
  const recordMentorOpen = React.useCallback(() => setMentorOpens((n) => n + 1), []);
  const recordSelectionQuestion = React.useCallback(() => setSelectionQuestions((n) => n + 1), []);
  const dismissQuest = React.useCallback(() => setQuest(null), []);

  const profile = React.useMemo<LearnerProfile>(() => {
    void tick;
    const sessionMinutes = Math.floor((Date.now() - startedAtRef.current) / 60_000);
    const productiveRuns = Math.min(runs * 9, 27);
    const editSignal = Math.min(edits * 2, 24);
    const helpPenalty = Math.min(mentorOpens * 4 + selectionQuestions * 2, 24);
    const errorPenalty = Math.min(errors * 5, 25);
    const autonomyScore = Math.max(0, Math.min(100, 48 + productiveRuns + editSignal - helpPenalty - errorPenalty));
    const confidence =
      autonomyScore < 42 ? 'fragile' : autonomyScore < 70 ? 'building' : 'steady';
    const totalEdits = memoryBase.edits + edits;
    const totalRuns = memoryBase.runs + runs;
    const totalErrors = memoryBase.errors + errors;
    const totalMentorOpens = memoryBase.mentorOpens + mentorOpens;
    const totalSelectionQuestions = memoryBase.selectionQuestions + selectionQuestions;

    return {
      sessionMinutes,
      edits,
      runs,
      errors,
      mentorOpens,
      selectionQuestions,
      autonomyScore,
      confidence,
      promptContext:
        `Profil apprenant invisible: autonomie=${autonomyScore}/100, confiance=${confidence}, ` +
        `editions=${edits}, executions=${runs}, erreurs=${errors}, aides=${mentorOpens}, questions_selection=${selectionQuestions}. ` +
        `Memoire persistante locale: sessions=${memoryBase.sessions}, editions_total=${totalEdits}, executions_total=${totalRuns}, erreurs_total=${totalErrors}, aides_total=${totalMentorOpens}, questions_selection_total=${totalSelectionQuestions}, confiance_precedente=${memoryBase.lastConfidence}. ` +
        'Adapte le niveau: moins de jargon si fragile, plus de questions ouvertes si steady. Ne mentionne jamais ce score ni cette memoire.',
    };
  }, [tick, edits, runs, errors, mentorOpens, selectionQuestions, memoryBase]);

  React.useEffect(() => {
    saveMemory({
      ...memoryBase,
      edits: memoryBase.edits + edits,
      runs: memoryBase.runs + runs,
      errors: memoryBase.errors + errors,
      mentorOpens: memoryBase.mentorOpens + mentorOpens,
      selectionQuestions: memoryBase.selectionQuestions + selectionQuestions,
      lastConfidence: profile.confidence,
      updatedAt: Date.now(),
    });
  }, [memoryBase, edits, runs, errors, mentorOpens, selectionQuestions, profile.confidence]);

  React.useEffect(() => {
    if (quest) return;
    if (profile.sessionMinutes < 8) return;
    if (Date.now() - lastQuestAtRef.current < 8 * 60_000) return;

    const title =
      profile.confidence === 'steady'
        ? 'Explique le flux avec tes mots'
        : 'Petit point de compréhension';
    const prompt =
      profile.confidence === 'steady'
        ? 'Peux-tu expliquer en 2 phrases ce qui se passe entre l’appel de la fonction et le return ?'
        : 'Quelle ligne te semble la plus importante dans ce script, et pourquoi ?';

    lastQuestAtRef.current = Date.now();
    setQuest({
      id: `checkpoint-${lastQuestAtRef.current}`,
      title,
      prompt,
      acceptText: 'Oui, je tente',
    });
  }, [profile, quest]);

  return {
    profile,
    quest,
    recordRun,
    recordMentorOpen,
    recordSelectionQuestion,
    dismissQuest,
  };
}
