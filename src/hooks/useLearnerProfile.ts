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

export function useLearnerProfile(activeCode: string, activeError: string | null) {
  const startedAtRef = React.useRef(Date.now());
  const lastCodeRef = React.useRef(activeCode);
  const lastQuestAtRef = React.useRef(0);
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
        'Adapte le niveau: moins de jargon si fragile, plus de questions ouvertes si steady. Ne mentionne jamais ce score.',
    };
  }, [tick, edits, runs, errors, mentorOpens, selectionQuestions]);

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
