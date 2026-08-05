import React from 'react';
import Sidebar from './components/Sidebar';
import Editor from './components/Editor';
import Terminal from './components/Terminal';
import MentorDock from './components/MentorDock';
import LearningMentor, { MentorExternalControl } from './components/LearningMentor';
import QuestPopup from './components/QuestPopup';
import ProgressTree from './components/ProgressTree';
import { MasteryConcept, TerminalOutput, DidacticLevel } from './types';
import { runPython, isPyodideReady, preloadPython } from './lib/pythonRuntime';
import { getCurrentMission } from './lib/curriculum/progression';
import {
  loadStepProgress,
  saveStepProgress,
  upsertStepCompletion,
} from './lib/curriculum/stepProgress';
import { TaskVerificationResult, verifyMentorTask } from './lib/curriculum/taskVerification';
import { HelpLevel, isConceptMastered } from './lib/curriculum/skillTree';
import { useMissionHelp } from './hooks/useMissionHelp';
import ProjectOnboarding from './components/ProjectOnboarding';
import CoachOverlay from './components/CoachOverlay';
import RunScriptHighlight from './components/RunScriptHighlight';
import GhostDemo, { GhostStep } from './components/GhostDemo';
import { GLOBAL_OBJECTIVES, CurriculumStep } from './lib/curriculum/objectives';
import { stepToGuide } from './lib/guide/stepToGuide';
import { getDemoForStep, RecordedDemo } from './lib/guide/demoRecording';
import { useDemoRecorder } from './hooks/useDemoRecorder';
import { getModuleForStep } from './lib/curriculum/skillTree';
import { useSkillMastery } from './hooks/useSkillMastery';
import { useResizableLayout } from './hooks/useResizableLayout';
import { useLearnerProfile } from './hooks/useLearnerProfile';
import { ResizeHandle, CollapseButton, CollapsedRail, HResizeHandle, CollapseTabH, CollapsedBar } from './components/layout/PanelControls';
import ErrorCoachPopup from './components/ErrorCoachPopup';
import { PythonDiagnostic } from './lib/pythonDiagnostics';
import {
  resolveCoachAnnotations,
  getPrimaryAnnotation,
  CoachAnnotation,
} from './lib/coach/annotations';
import AlgorithmWorkshop from './components/AlgorithmWorkshop';
import { Celebration } from './components/Celebration';
import UxLab from './uxlab/UxLab';

type ThemeMode = 'light' | 'dark';

// La première ligne stderr d'un traceback Python est « Traceback (most recent
// call last): » — inutile pour le mentor et le panneau PROBLEMS. On remonte la
// vraie ligne d'exception (la dernière qui nomme l'erreur).
function extractPythonErrorLine(stderr: string[]): string {
  for (let i = stderr.length - 1; i >= 0; i--) {
    const line = stderr[i].trim();
    if (/^[\w.]+(Error|Exception|Warning)\b/.test(line) || /^(KeyboardInterrupt|SystemExit)\b/.test(line)) {
      return line;
    }
  }
  return [...stderr].reverse().find((l) => l.trim())?.trim() || 'Exécution failed';
}

export default function App() {
  const [theme, setTheme] = React.useState<ThemeMode>(() => {
    if (typeof window === 'undefined') return 'light';
    const saved = window.localStorage.getItem('aissistant-theme');
    if (saved === 'light' || saved === 'dark') return saved;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  // Current files in the virtual workspace.
  // Le code de l'élève est son travail : il survit au rechargement (F5).
  const DEFAULT_FILES: Record<string, string> = {
    'main.py': `# Premier script Python
def dire_bonjour(nom):
    """Affiche un message de salutation."""
    message = f"Bonjour, {nom} ! Bienvenue dans l'espace de travail AIssistant."
    print(message)
    return message

dire_bonjour("Développeur")
`
  };
  const [files, setFiles] = React.useState<Record<string, string>>(() => {
    try {
      const saved = window.localStorage.getItem('aissistant-files');
      if (saved) {
        const parsed = JSON.parse(saved) as Record<string, string>;
        if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) return parsed;
      }
    } catch {
      /* stockage indisponible : on continue sans persister */
    }
    return DEFAULT_FILES;
  });

  React.useEffect(() => {
    try {
      window.localStorage.setItem('aissistant-files', JSON.stringify(files));
    } catch {
      /* stockage indisponible : on continue sans persister */
    }
  }, [files]);

  const [activeFile, setActiveFile] = React.useState<string>(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem('aissistant-files') || 'null');
      if (saved && typeof saved === 'object' && !saved['main.py']) {
        return Object.keys(saved)[0] ?? 'main.py';
      }
    } catch {
      /* ignore */
    }
    return 'main.py';
  });
  const [openTabs, setOpenTabs] = React.useState<string[]>(['main.py']);
  
  // Sidebar states
  const [sidebarTab, setSidebarTab] = React.useState<'explorer' | 'debugger' | 'history' | 'settings' | 'help'>('explorer');
  const [terminalTab, setTerminalTab] = React.useState<string>('terminal');

  // Interactive help level (1=minimal, 3=full mentor for beginners)
  const [didacticLevel, setDidacticLevel] = React.useState<DidacticLevel>(() => {
    try {
      const saved = Number(window.localStorage.getItem('aissistant-didactic-level'));
      if (saved === 1 || saved === 2 || saved === 3) return saved as DidacticLevel;
    } catch {
      /* ignore */
    }
    return 3;
  });

  React.useEffect(() => {
    try {
      window.localStorage.setItem('aissistant-didactic-level', String(didacticLevel));
    } catch {
      /* stockage indisponible */
    }
  }, [didacticLevel]);

  // Python CPU & terminal logs
  const [outputs, setOutputs] = React.useState<TerminalOutput[]>([
    {
      id: 'cmd-init',
      type: 'command',
      text: 'python main.py'
    },
    {
      id: 'out-init',
      type: 'stdout',
      text: 'Bonjour, Développeur ! Bienvenue dans l\'espace de travail AIssistant.'
    }
  ]);

  const [currentPath, setCurrentPath] = React.useState('C:\\');
  const [activeError, setActiveError] = React.useState<string | null>(null);

  const [evaluatedVariables, setEvaluatedVariables] = React.useState<Record<string, any>>({});
  const [loadingAI, setLoadingAI] = React.useState(false);
  const [showProgressTree, setShowProgressTree] = React.useState(false);
  const [showAlgorithmWorkshop, setShowAlgorithmWorkshop] = React.useState(false);
  const [completedStepIds, setCompletedStepIds] = React.useState<string[]>([]);
  const [stepProgress, setStepProgress] = React.useState(() => loadStepProgress());
  const mentorHelpRef = React.useRef(false);
  const [lastStdout, setLastStdout] = React.useState(
    'Bonjour, Développeur ! Bienvenue dans l\'espace de travail AIssistant.'
  );

  // Curriculum tracking
  const [concepts, setConcepts] = React.useState<MasteryConcept[]>([
    { id: 'syntax-basics', name: 'Syntaxe', mastered: false, category: 'Syntax' },
    { id: 'variables', name: 'Variables', mastered: false, category: 'Variables' },
    { id: 'conditions', name: 'Conditions', mastered: false, category: 'Loops' },
    { id: 'loops', name: 'Loops', mastered: false, category: 'Loops' },
    { id: 'collections', name: 'Collections', mastered: false, category: 'Lists' },
    { id: 'functions', name: 'Functions', mastered: false, category: 'Functions' },
    { id: 'exceptions', name: 'Exceptions', mastered: false, category: 'Exceptions' },
    { id: 'files', name: 'Files', mastered: false, category: 'Exceptions' },
    { id: 'oop', name: 'OOP', mastered: false, category: 'Objects' },
    { id: 'modules', name: 'Modules', mastered: false, category: 'Modules' },
    { id: 'typing', name: 'Typing', mastered: false, category: 'Typing' },
    { id: 'tests', name: 'Tests', mastered: false, category: 'Tests' },
    { id: 'tdd', name: 'TDD', mastered: false, category: 'Tests' },
    { id: 'debugging', name: 'Debugging', mastered: false, category: 'Quality' },
    { id: 'quality', name: 'Qualité', mastered: false, category: 'Quality' },
    { id: 'pandas', name: 'Pandas', mastered: false, category: 'Pandas' },
    { id: 'data', name: 'Data', mastered: false, category: 'Pandas' },
    { id: 'web', name: 'Web', mastered: false, category: 'Web' },
    { id: 'api', name: 'API', mastered: false, category: 'Web' },
    { id: 'async', name: 'Async', mastered: false, category: 'Async' },
    { id: 'databases', name: 'Databases', mastered: false, category: 'Databases' },
    { id: 'frameworks', name: 'Frameworks', mastered: false, category: 'Deployment' },
    { id: 'deployment', name: 'Deployment', mastered: false, category: 'Deployment' },
  ]);

  // Warm up the Python (Pyodide) runtime in the background so the first Run
  // Script is fast instead of paying the WASM download on click.
  React.useEffect(() => {
    preloadPython();
  }, []);

  React.useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem('aissistant-theme', theme);
  }, [theme]);

  React.useEffect(() => {
    setConcepts((prev) =>
      prev.map((c) => ({
        ...c,
        mastered: isConceptMastered(c.id, stepProgress),
      }))
    );
    setCompletedStepIds((prev) => {
      const fromProgress = stepProgress.map((r) => r.stepId);
      const merged = [...prev];
      for (const id of fromProgress) {
        if (!merged.includes(id)) merged.push(id);
      }
      return merged;
    });
  }, [stepProgress]);

  const completeStepWithCredit = (
    stepId: string,
    helpLevel: HelpLevel = 'solo'
  ) => {
    setStepProgress((prev) => {
      const next = upsertStepCompletion(prev, stepId, helpLevel);
      saveStepProgress(next);
      return next;
    });
    setCompletedStepIds((prev) => (prev.includes(stepId) ? prev : [...prev, stepId]));

    // Modèle à 3 portes : réussir en solo ouvre la porte « Refaire seul » ;
    // réussir avec aide compte (au moins) comme « Vu ».
    const mod = getModuleForStep(stepId);
    if (mod) {
      skillMastery.markGate(mod.id, helpLevel === 'solo' ? 'refaitSolo' : 'vu');
    }
  };

  const handleTaskVerified = (check: TaskVerificationResult) => {
    if (!check.linkedStepId || !check.passed) return;
    completeStepWithCredit(check.linkedStepId, mentorHelpRef.current ? 'guided' : 'solo');
  };

  const activeCode = files[activeFile] || '';
  const learner = useLearnerProfile(activeCode, activeError);
  const currentMission = React.useMemo(
    () => getCurrentMission(didacticLevel, concepts, activeCode, lastStdout, completedStepIds),
    [didacticLevel, concepts, activeCode, lastStdout, completedStepIds]
  );

  // Compétence (nœud de l'arbre) associée à l'étape en cours.
  const missionHelp = useMissionHelp(activeCode, didacticLevel, currentMission?.step);

  const missionPassed =
    currentMission?.step.verify?.(activeCode, lastStdout) ?? false;

  const coachAnnotations = React.useMemo(
    () =>
      resolveCoachAnnotations({
        stepId: currentMission?.step.id ?? null,
        phase: missionHelp.phase,
        helpOpen: missionHelp.isOpen,
        editTarget: missionHelp.editTarget,
        code: activeCode,
        stdout: lastStdout,
        missionPassed,
      }),
    [
      currentMission?.step.id,
      missionHelp.phase,
      missionHelp.isOpen,
      missionHelp.editTarget,
      activeCode,
      lastStdout,
      missionPassed,
    ]
  );

  const primaryCoach = getPrimaryAnnotation(coachAnnotations);
  const activeCodeCoach =
    primaryCoach?.kind === 'code' ? primaryCoach : null;

  const [focusSpotKey, setFocusSpotKey] = React.useState(0);
  const [focusSpot, setFocusSpot] = React.useState<{
    lineIndex: number;
    highlightText: string;
  } | null>(null);

  const [rightMentorRequest, setRightMentorRequest] = React.useState<{
    id: number;
    text: string;
    systemContext?: string;
  } | null>(null);

  // ─── Fenêtre mentor (MentorDock) : déplaçable, redimensionnable, minimisable ───
  // openSignal la ré-ouvre depuis l'extérieur ; control pilote l'écoute/le focus
  // depuis la pastille minimisée ; mode/dockW servent à réserver l'espace à droite.
  const [mentorOpenSignal, setMentorOpenSignal] = React.useState(0);
  const [mentorControl, setMentorControl] = React.useState<MentorExternalControl | null>(null);
  const [mentorMode, setMentorMode] = React.useState<'float' | 'dock' | 'min'>('min');
  const [mentorDockW, setMentorDockW] = React.useState(380);
  const [microQuest, setMicroQuest] = React.useState<{
    label: string;
    task: string;
    intent?: string;
  } | null>(null);
  const [highlightRun, setHighlightRun] = React.useState(false);
  const [runHighlightHint, setRunHighlightHint] = React.useState(
    'Cliquez pour exécuter le script et valider votre modification'
  );
  const [llmLogRefreshKey, setLlmLogRefreshKey] = React.useState(0);
  const [errorCoach, setErrorCoach] = React.useState<PythonDiagnostic | null>(null);
  const [errorHelpTrigger, setErrorHelpTrigger] = React.useState(0);

  // Démonstration fantôme (« montre-moi ») : un tuto visuel façon jeu vidéo,
  // GÉNÉRÉ depuis une étape de curriculum (structure fixe, cf. objectives.ts).
  // Tranche de référence : le step « Adapter la salutation ».
  const [showTour, setShowTour] = React.useState(false);

  // Enregistrement d'une « démo experte » + démo à rejouer pour le guide courant.
  const demoRecorder = useDemoRecorder();
  const [recordedDemo, setRecordedDemo] = React.useState<RecordedDemo | null>(null);

  // Layout redimensionnable / repliable des panneaux (piloté souris OU programme).
  const layout = useResizableLayout();

  // Maîtrise par « portes » (vu / refait seul / expliqué / transféré) par compétence.
  const skillMastery = useSkillMastery();

  // Refs synchronisées : laissent le guide vérifier la réussite (step.verify)
  // avec le code et la sortie LES PLUS RÉCENTS, sans recréer la séquence.
  const activeCodeRef = React.useRef('');
  const lastStdoutRef = React.useRef('');

  // Le step que la démonstration courante explique. Figé au lancement pour que
  // la séquence reste stable même si la mission avance pendant le guide.
  const [guideStep, setGuideStep] = React.useState<CurriculumStep | null>(null);

  // La démonstration est générée DÉTERMINISTE-MENT depuis le step (structure fixe).
  const guideSteps = React.useMemo<GhostStep[]>(
    () =>
      guideStep
        ? stepToGuide(guideStep, {
            getState: () => ({ code: activeCodeRef.current, stdout: lastStdoutRef.current }),
          })
        : [],
    [guideStep]
  );

  // Tient les refs à jour pour que le guide lise toujours l'état courant.
  activeCodeRef.current = activeCode;
  lastStdoutRef.current = lastStdout;

  // Lance le guide sur l'ÉTAPE EN COURS (ou la première étape par défaut).
  // On fige le step au lancement pour que la séquence reste stable.
  const startGuide = React.useCallback(() => {
    const step = currentMission?.step ?? GLOBAL_OBJECTIVES[0]?.steps[0] ?? null;
    setGuideStep(step);
    // Si une démo a été enregistrée (ou existe par défaut) pour ce step, on la
    // rejouera ; sinon le guide retombera sur la version déterministe.
    setRecordedDemo(step ? getDemoForStep(step, activeCodeRef.current) : null);
    setShowTour(true);
    // Lancer la démonstration ouvre la porte « Vu » de la compétence.
    if (step) {
      const mod = getModuleForStep(step.id);
      if (mod) skillMastery.markGate(mod.id, 'vu');
    }
  }, [currentMission, skillMastery]);

  const finishGuide = React.useCallback(() => {
    if (
      guideStep &&
      (!guideStep.verify || guideStep.verify(activeCodeRef.current, lastStdoutRef.current))
    ) {
      completeStepWithCredit(guideStep.id, 'guided');
    }
    setShowTour(false);
    setGuideStep(null);
    setRecordedDemo(null);
  }, [guideStep]);

  const clearRunHighlight = () => setHighlightRun(false);

  const showRunHighlight = (hint?: string) => {
    if (hint) setRunHighlightHint(hint);
    setHighlightRun(true);
  };

  const bumpLlmLog = () => setLlmLogRefreshKey((k) => k + 1);

  const sendToRightMentor = React.useCallback(
    (request: { text: string; systemContext?: string }) => {
      mentorHelpRef.current = true;
      learner.recordMentorOpen();
      // Ré-ouvre la fenêtre mentor si elle était minimisée, puis pousse la requête.
      setMentorOpenSignal((s) => s + 1);
      setRightMentorRequest({
        id: Date.now(),
        text: request.text,
        systemContext: request.systemContext,
      });
    },
    [learner]
  );

  React.useEffect(() => {
    setMicroQuest(null);
  }, [currentMission?.step.id]);

  React.useEffect(() => {
    if (!microQuest?.intent) return;
    const check = verifyMentorTask(microQuest.intent, activeCode, lastStdout);
    if (check.passed) {
      handleTaskVerified(check);
      setMicroQuest(null);
      clearRunHighlight();
      return;
    }
    if (check.needsRun) {
      showRunHighlight('Le code est prêt — cliquez Run Script (encadré rouge)');
    } else if (check.editTarget) {
      clearRunHighlight();
      setFocusSpot({
        lineIndex: check.editTarget.lineIndex,
        highlightText: check.editTarget.highlightText,
      });
      setFocusSpotKey((k) => k + 1);
    }
  }, [activeCode, lastStdout, microQuest?.intent]);

  React.useEffect(() => {
    if (!showProgressTree) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowProgressTree(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showProgressTree]);

  const tryAdvanceMission = (code: string, stdout: string) => {
    const mission = getCurrentMission(didacticLevel, concepts, code, stdout, completedStepIds);
    if (mission?.step.verify?.(code, stdout)) {
      const baseHelp =
        mentorHelpRef.current || missionHelp.phase === 'revealed'
          ? missionHelp.phase === 'revealed'
            ? 'heavy'
            : 'guided'
          : 'solo';
      // Réussir PENDANT la démonstration guidée compte comme « guidé » (jamais
      // « solo ») : c'est la donnée qui alimentera l'estompage des aides (fade).
      const helpLevel = showTour && baseHelp === 'solo' ? 'guided' : baseHelp;
      completeStepWithCredit(mission.step.id, helpLevel);
    }
    if (microQuest?.intent) {
      const check = verifyMentorTask(microQuest.intent, code, stdout);
      if (check.passed) {
        handleTaskVerified(check);
        setMicroQuest(null);
        clearRunHighlight();
      } else if (check.editTarget) {
        setFocusSpot({
          lineIndex: check.editTarget.lineIndex,
          highlightText: check.editTarget.highlightText,
        });
        setFocusSpotKey((k) => k + 1);
      } else if (check.needsRun) {
        showRunHighlight('Le code est prêt — lancez Run Script pour voir le résultat');
      }
    }
  };

  const [showOnboarding, setShowOnboarding] = React.useState(false);
  const [, setProjectName] = React.useState('Premiers pas Python');

  // ─── Pop-up de quête : engagement immédiat à chaque nouvelle quête ───
  // S'ouvre UNE fois par étape (id mémorisé en localStorage), jamais pendant
  // l'onboarding. Miroir du mentor replié à droite.
  const [questSeen, setQuestSeen] = React.useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('aissistant-quests-seen') || '[]');
    } catch {
      return [];
    }
  });
  const [questPopupOpen, setQuestPopupOpen] = React.useState(false);
  const currentStepId = currentMission?.step.id ?? null;

  React.useEffect(() => {
    if (showOnboarding || !currentStepId) return;
    if (questSeen.includes(currentStepId)) return;
    // Laisse l'espace de travail s'afficher d'abord : une popup immediate
    // par-dessus tout le reste surcharge le premier contact.
    const timer = window.setTimeout(() => setQuestPopupOpen(true), 1200);
    return () => window.clearTimeout(timer);
  }, [currentStepId, showOnboarding, questSeen]);

  const dismissQuestPopup = React.useCallback(() => {
    setQuestPopupOpen(false);
    if (!currentStepId) return;
    setQuestSeen((prev) => {
      if (prev.includes(currentStepId)) return prev;
      const next = [...prev, currentStepId];
      try {
        localStorage.setItem('aissistant-quests-seen', JSON.stringify(next));
      } catch {
        /* stockage indisponible : on continue sans persister */
      }
      return next;
    });
  }, [currentStepId]);

  const onSelectFile = (name: string) => {
    if (!files[name]) return;
    setActiveFile(name);
    setOpenTabs((prev) => (prev.includes(name) ? prev : [...prev, name]));
  };

  const onCreateFile = (name: string, content: string) => {
    setFiles(prev => ({ ...prev, [name]: content }));
    setActiveFile(name);
    setOpenTabs((prev) => (prev.includes(name) ? prev : [...prev, name]));
  };

  const createScratchFile = () => {
    let index = 2;
    let name = `script_${index}.py`;
    while (files[name]) {
      index += 1;
      name = `script_${index}.py`;
    }
    onCreateFile(name, '# Nouveau fichier Python\n');
  };

  const closeEditorTab = (name: string) => {
    setOpenTabs((prev) => {
      if (prev.length <= 1) return prev;
      const next = prev.filter((tab) => tab !== name);
      if (activeFile === name) {
        const fallback = next[next.length - 1] ?? Object.keys(files).find((file) => file !== name) ?? name;
        setActiveFile(fallback);
      }
      return next;
    });
  };

  const onDeleteFile = (name: string) => {
    setFiles(prev => {
      const copy = { ...prev };
      delete copy[name];
      return copy;
    });
    setOpenTabs((prev) => {
      const next = prev.filter((tab) => tab !== name);
      const remaining = Object.keys(files).filter((file) => file !== name);
      return next.length ? next : remaining.slice(0, 1);
    });
    if (activeFile === name) {
      const remaining = Object.keys(files).filter(f => f !== name);
      setActiveFile(remaining.length > 0 ? remaining[0] : '');
    }
  };

  React.useEffect(() => {
    setOpenTabs((prev) => {
      const existing = prev.filter((tab) => files[tab]);
      if (activeFile && files[activeFile] && !existing.includes(activeFile)) {
        return [...existing, activeFile];
      }
      if (existing.length) return existing;
      return Object.keys(files).slice(0, 1);
    });
  }, [activeFile, files]);

  const onClearTerminal = () => {
    setOutputs([]);
    setActiveError(null);
    setErrorCoach(null);
  };

  // Run the script with the real CPython (Pyodide) runtime
  const onRunScript = async () => {
    learner.recordRun();
    clearRunHighlight();
    demoRecorder.recordRun();
    if (layout.terminal.collapsed) {
      layout.setTerminalHeight(156);
      layout.expand('terminal');
    } else if (layout.terminal.height > 220) {
      layout.setTerminalHeight(180);
    }
    setTerminalTab('terminal');
    const code = files[activeFile] || '';

    // Log executing prompt
    const execId = 'run-' + Date.now();
    const newCommandEntry: TerminalOutput = {
      id: execId,
      type: 'command',
      text: `python ${activeFile}`
    };

    // Show the command immediately; on a cold start also show a loading note
    // (first run pays the Pyodide download instead of silently hanging).
    setOutputs(prev => [
      ...prev,
      newCommandEntry,
      ...(isPyodideReady()
        ? []
        : [{ id: `${execId}-loading`, type: 'stdout' as const, text: '⏳ Chargement de l\'interpréteur Python (première exécution)…' }]),
    ]);

    const res = await runPython(code, files);

    // Save terminal responses (command line already shown above)
    const newLogs: TerminalOutput[] = [];
    
    if (res.stdout.length > 0) {
      res.stdout.forEach((text, i) => {
        newLogs.push({ id: `${execId}-out-${i}`, type: 'stdout', text });
      });
    }

    if (res.stderr.length > 0) {
      res.stderr.forEach((text, i) => {
        newLogs.push({ id: `${execId}-err-${i}`, type: 'stderr', text });
      });
    }

    if (res.hasError) {
      const msg = res.exceptionType === 'FileNotFoundError'
        ? 'Error: dataset.csv not found.'
        : extractPythonErrorLine(res.stderr);
      setActiveError(msg);
      if (res.diagnostic) {
        setErrorCoach(res.diagnostic);
        setTerminalTab('problems');
      }
      // If we got FileNotFoundError already, output that
      if (res.exceptionType === 'FileNotFoundError' && res.stdout.length === 0 && res.stderr.length === 0) {
        newLogs.push({ id: `${execId}-err-fnf`, type: 'stderr', text: 'Error: dataset.csv not found.' });
      }
    } else {
      setActiveError(null);
      setErrorCoach(null);
    }

    setOutputs(prev => [...prev, ...newLogs]);
    setEvaluatedVariables(res.variables);

    const stdoutText = res.stdout.join('\n');
    if (stdoutText) setLastStdout(stdoutText);
    if (!res.hasError) tryAdvanceMission(code, stdoutText);
  };

  // Clic sur un bouton de quête du mentor : on relie le texte à l'app (le « pont »).
  // Si la quête cible une ligne, on la surligne dans l'éditeur ; si elle demande
  // d'exécuter, on lance le script. Dans tous les cas on garde l'objectif courant.
  const acceptMentorQuest = (label: string, task: string) => {
    setMicroQuest({ label, task });
    const combined = `${label} ${task}`.toLowerCase();

    const lineMatch = combined.match(/ligne\s+(\d+)/);
    if (lineMatch) {
      const lineIndex = Math.max(0, Number(lineMatch[1]) - 1);
      const raw = activeCode.split('\n')[lineIndex] ?? '';
      const text = raw.trim().slice(0, 40);
      if (text) {
        setFocusSpot({ lineIndex, highlightText: text });
        setFocusSpotKey((k) => k + 1);
      }
    }

    if (/\b(ex[eé]cut\w*|lance\w*|run)\b/.test(combined)) {
      onRunScript();
    }
  };

  const handleCoachAction = (ann: CoachAnnotation) => {
    if (ann.action === 'focus-code' && ann.codeLine != null && ann.codeHighlight) {
      setFocusSpot({ lineIndex: ann.codeLine, highlightText: ann.codeHighlight });
      setFocusSpotKey((k) => k + 1);
    } else if (ann.action === 'run') {
      onRunScript();
    } else if (ann.action === 'validate' && currentMission) {
      if (currentMission.step.verify?.(activeCode, lastStdout)) {
        completeStepWithCredit(
          currentMission.step.id,
          missionHelp.phase === 'revealed' ? 'heavy' : missionHelp.isOpen ? 'guided' : 'solo'
        );
      }
    }
  };

  const onCommandSubmit = async (command: string) => {
    setTerminalTab('terminal');
    const trimmedCmd = command.trim();
    if (!trimmedCmd) return;

    const execId = 'cmd-' + Date.now();
    const newLogs: TerminalOutput[] = [
      { id: execId, type: 'command', text: trimmedCmd }
    ];

    if (trimmedCmd === 'clear' || trimmedCmd === 'cls') {
      setOutputs([]);
      return;
    } else if (trimmedCmd.startsWith('cd ')) {
      const target = trimmedCmd.substring(3).trim();
      let newPath = currentPath;
      if (target === '..') {
        const parts = currentPath.split('\\');
        if (parts.length > 1) {
          parts.pop();
          newPath = parts.join('\\');
          if (!newPath.endsWith('\\')) newPath += '\\';
        }
      } else if (target === '~') {
        newPath = 'C:\\';
      } else {
        newPath = currentPath.endsWith('\\') ? currentPath + target : currentPath + '\\' + target;
      }
      setCurrentPath(newPath);
    } else if (trimmedCmd === 'ls' || trimmedCmd === 'dir') {
      const fileList = Object.keys(files).join('  ');
      newLogs.push({ id: `${execId}-out`, type: 'stdout', text: fileList || 'Directory is empty' });
    } else if (trimmedCmd.startsWith('python ')) {
      const filename = trimmedCmd.split(' ')[1];
      if (filename && files[filename]) {
        const res = await runPython(files[filename], files);
        if (res.stdout.length > 0) {
          res.stdout.forEach((text, i) => newLogs.push({ id: `${execId}-out-${i}`, type: 'stdout', text }));
        }
        if (res.stderr.length > 0) {
          res.stderr.forEach((text, i) => newLogs.push({ id: `${execId}-err-${i}`, type: 'stderr', text }));
        }
        setEvaluatedVariables(res.variables);
        if (res.hasError) {
          setActiveError(extractPythonErrorLine(res.stderr));
        } else {
          setActiveError(null);
        }
      } else if (filename) {
        newLogs.push({ id: `${execId}-err`, type: 'stderr', text: `python: can't open file '${filename}': [Errno 2] No such file or directory` });
      } else {
        newLogs.push({ id: `${execId}-err`, type: 'stderr', text: `python: no file specified` });
      }
    } else if (trimmedCmd === 'python') {
      newLogs.push({ id: `${execId}-out`, type: 'stdout', text: `Python 3.10.0 (tags/v3.10.0:b494f59, Oct  4 2021, 19:00:18) [MSC v.1929 64 bit (AMD64)] on win32\nType "help", "copyright", "credits" or "license" for more information.\n>>> ` });
    } else {
      newLogs.push({ id: `${execId}-err`, type: 'stderr', text: `${trimmedCmd.split(' ')[0]} : The term '${trimmedCmd.split(' ')[0]}' is not recognized as the name of a cmdlet, function, script file, or operable program.` });
    }

    setOutputs(prev => [...prev, ...newLogs]);
  };

  // Auto path action (the "Fix Path Automatically" button)
  const onFixPath = () => {
    // 1. Create dataset.csv
    const csvContent = `Id,Name,Score,Status
1,Alice,95,Active
2,Bob,80,Pending
3,Charlie,,Active
`;
    setFiles(prev => ({
      ...prev,
      'dataset.csv': csvContent
    }));

    // Alert completion
    const fixId = 'sys-' + Date.now();
    setOutputs(prev => [
      ...prev,
      {
        id: `${fixId}-init`,
        type: 'command',
        text: 'sys_action: create dataset.csv with 3 rows (Id, Name, Score, Status)'
      }
    ]);

    // 2. Automatically refresh main.py with the active missing file
    setTimeout(() => {
      onRunScript();
    }, 400);
  };

  const applyAlgorithmSkeleton = (skeleton: string) => {
    setFiles((prev) => {
      const current = prev[activeFile] || '';
      const separator = current.trim() ? '\n\n' : '';
      return {
        ...prev,
        [activeFile]: `${skeleton}${separator}${current}`,
      };
    });
  };

  // Google Calendar alert sync trigger
  const onScheduleSession = (_day: string, _hour: string, _selectedConcepts: string[]) => {
    // Rappel local uniquement : pas d'integration calendrier pour l'instant.
  };

  return (
    <div data-theme={theme} className="app-shell h-screen w-screen overflow-hidden flex flex-col font-sans">
      
      {/* Top Application Navigation Bar */}
      <header className="app-header-minimal">
        <div className="app-header-minimal__brand">
          <span className="app-header-minimal__logo material-symbols-outlined">auto_awesome</span>
          <span>Python</span>
        </div>

        <button
          type="button"
          className="app-theme-toggle"
          onClick={() => setTheme((current) => (current === 'dark' ? 'light' : 'dark'))}
          aria-pressed={theme === 'dark'}
          aria-label={theme === 'dark' ? 'Passer en mode clair' : 'Passer en mode sombre'}
          title={theme === 'dark' ? 'Mode clair' : 'Mode sombre'}
        >
          <span className="material-symbols-outlined text-[15px]">
            {theme === 'dark' ? 'light_mode' : 'dark_mode'}
          </span>
          <span>{theme === 'dark' ? 'Clair' : 'Sombre'}</span>
        </button>

        {/* Global Toolbar buttons */}
        {false && (
          <>
          <nav className="hidden md:flex gap-4 h-full items-center text-xs font-semibold text-gray-600">
            <button 
              onClick={() => setShowProgressTree(true)} 
              className="text-[#0058bd] hover:underline pb-4 pt-4 px-1"
            >
              Curriculum (Skill Tree)
            </button>
          </nav>
          
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => {
                if (demoRecorder.recording) {
                  const id = currentMission?.step.id;
                  if (id) demoRecorder.stop(id);
                } else {
                  demoRecorder.start(activeCode);
                }
              }}
              className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all flex items-center gap-1 border-none cursor-pointer shadow-sm active:scale-95 ${
                demoRecorder.recording
                  ? 'bg-red-600 hover:bg-red-700 text-white animate-pulse'
                  : 'bg-white text-gray-600 hover:bg-gray-100 border border-[#c2c6d5]'
              }`}
              title="Enregistrer une démonstration experte de l'étape en cours" aria-label="Enregistrer une démonstration experte de l'étape en cours"
            >
              <span className="material-symbols-outlined text-[15px]">
                {demoRecorder.recording ? 'stop_circle' : 'fiber_manual_record'}
              </span>
              {demoRecorder.recording ? 'Arrêter' : 'Enregistrer'}
            </button>
            
            <div className="w-10 h-10 rounded-full flex items-center justify-center text-gray-500 hover:bg-[#edeeef] cursor-pointer transition-colors">
              <span className="material-symbols-outlined text-[22px]">account_circle</span>
            </div>
          </div>
          </>
        )}
      </header>

      {/* Main Workspace Frame */}
      <div
        className="flex flex-1 overflow-hidden relative"
        style={{
          // En mode « clipsé à droite », on réserve la largeur de la fenêtre
          // mentor pour qu'elle ne recouvre jamais l'éditeur.
          paddingRight: mentorMode === 'dock' ? mentorDockW : 0,
          transition: 'padding-right 0.16s ease',
        }}
      >
        
        {/* Left Drawer explorer — redimensionnable / repliable */}
        {layout.left.collapsed ? (
          <CollapsedRail side="left" label="Explorer" onExpand={() => layout.expand('left')} />
        ) : (
          <div className="relative flex-shrink-0 h-full" style={{ width: layout.left.width }}>
            <Sidebar
              files={files}
              activeFile={activeFile}
              onSelectFile={(name) => {
                onSelectFile(name);
                setShowProgressTree(false); // Auto toggle back to code on select!
              }}
              onCreateFile={onCreateFile}
              onDeleteFile={onDeleteFile}
              activeTab={sidebarTab}
              setActiveTab={setSidebarTab}
              variables={evaluatedVariables}
              lessonTitle={activeFile === 'main.py' ? 'Analyse Pandas (main.py)' : 'Concept (utils.py)'}
            />
            <CollapseButton side="left" onCollapse={() => layout.collapse('left')} />
            <ResizeHandle side="right" onDrag={(dx) => layout.setWidth('left', layout.left.width + dx)} />
          </div>
        )}

        <main data-tour="editor" className="workspace-main flex-1 flex flex-col min-w-0">
            {currentMission && (
              <div className="objective-banner">
                <span className="material-symbols-outlined text-[16px] objective-banner__icon">flag</span>
                <div className="objective-banner__body">
                  <span className="objective-banner__kicker">Objectif</span>
                  <span className="objective-banner__title">{currentMission.step.title}</span>
                  <span className="objective-banner__instr">{currentMission.step.instruction}</span>
                </div>
              </div>
            )}
            <Editor
              files={files}
              activeFile={activeFile}
              openTabs={openTabs}
              onSelectFile={onSelectFile}
              onCloseTab={closeEditorTab}
              onCreateFile={createScratchFile}
              onOpenAlgorithm={() => setShowAlgorithmWorkshop(true)}
              onOpenProgressTree={() => setShowProgressTree(true)}
              onCodeChange={(newCode) => {
                setFiles(prev => ({ ...prev, [activeFile]: newCode }));
                demoRecorder.recordCode(newCode);
              }}
              didacticLevel={didacticLevel}
              missionHelp={missionHelp.isOpen && currentMission ? {
                ...missionHelp,
                stepTitle: currentMission.step.title,
              } : null}
              coachAnnotations={coachAnnotations}
              primaryCoachId={primaryCoach?.id ?? null}
              onCoachAction={handleCoachAction}
              activeCodeCoach={activeCodeCoach}
              onCodeSpotClick={(lineIndex, highlightText) => {
                setFocusSpot({ lineIndex, highlightText });
                setFocusSpotKey((k) => k + 1);
              }}
              focusSpotRequest={
                focusSpot ? { ...focusSpot, key: focusSpotKey } : null
              }
              onAskMentor={sendToRightMentor}
            />

            {layout.terminal.collapsed ? (
              <CollapsedBar label="Run / Terminal" onExpand={() => layout.expand('terminal')} />
            ) : (
            <div
              data-tour="terminal"
              className="relative flex-shrink-0"
              style={{ height: layout.terminal.height, maxHeight: '60%', minHeight: 0 }}
            >
              <HResizeHandle onDrag={(dy) => layout.setTerminalHeight(layout.terminal.height - dy)} />
              <CollapseTabH onCollapse={() => layout.collapse('terminal')} />
              {errorCoach && (
                <ErrorCoachPopup
                  diagnostic={errorCoach}
                  onDismiss={() => setErrorCoach(null)}
                  onGoToLine={() => {
                    const line = errorCoach.lineIndex;
                    const lines = activeCode.split('\n');
                    const raw = lines[line] ?? '';
                    const text =
                      errorCoach.highlightText && raw.includes(errorCoach.highlightText)
                        ? errorCoach.highlightText
                        : raw.trim().slice(0, 40) || 'def';
                    setFocusSpot({ lineIndex: line, highlightText: text });
                    setFocusSpotKey((k) => k + 1);
                    setErrorCoach(null);
                  }}
                  onAskMentor={() => {
                    setErrorHelpTrigger((k) => k + 1);
                    setTerminalTab('terminal');
                    setErrorCoach(null);
                  }}
                />
              )}

              <Terminal
                outputs={outputs}
                onClear={onClearTerminal}
                onRunScript={onRunScript}
                isLoading={loadingAI}
                onFixPath={onFixPath}
                activeError={activeError}
                activeTab={terminalTab}
                setActiveTab={setTerminalTab}
                variables={evaluatedVariables}
                onCommandSubmit={onCommandSubmit}
                currentPath={currentPath}
                onCollapse={() => layout.collapse('terminal')}
                onAskMentor={sendToRightMentor}
              />
            </div>
            )}
        </main>

      </div>

      {/* Fenêtre mentor : déplaçable (flottante), clipsable à droite ou
          minimisée en pastille. Présence permanente, jamais bloquante. */}
      <MentorDock
        openSignal={mentorOpenSignal}
        onLayoutChange={(mode, dockW) => {
          setMentorMode(mode);
          setMentorDockW(dockW);
        }}
        quickActions={{
          onDialogue: () => setMentorControl({ id: Date.now(), action: 'focus-input' }),
          onListen: () => setMentorControl({ id: Date.now(), action: 'start-passive' }),
        }}
      >
        <LearningMentor
          activeCode={activeCode}
          activeFile={activeFile}
          activeError={activeError}
          didacticLevel={didacticLevel}
          missionHint={currentMission?.step.instruction}
          missionTitle={currentMission?.step.title}
          learnerContext={learner.profile.promptContext}
          comprehensionQuest={learner.quest}
          onAcceptComprehensionQuest={() => {
            if (!learner.quest) return;
            setMicroQuest({
              label: learner.quest.title,
              task: learner.quest.prompt,
            });
            learner.dismissQuest();
          }}
          onDismissComprehensionQuest={learner.dismissQuest}
          onAcceptQuest={(label, task) => setMicroQuest({ label, task })}
          onQuestAction={acceptMentorQuest}
          errorHelpTrigger={errorHelpTrigger}
          onLlmLogged={bumpLlmLog}
          externalRequest={rightMentorRequest}
          externalControl={mentorControl}
          className="h-full max-h-none min-h-0"
          showHeader={false}
        />
      </MentorDock>

      <AlgorithmWorkshop
        open={showAlgorithmWorkshop}
        activeFile={activeFile}
        code={activeCode}
        onClose={() => setShowAlgorithmWorkshop(false)}
        onApplySkeleton={applyAlgorithmSkeleton}
        onAskMentor={sendToRightMentor}
      />

      {showProgressTree && (
        <div
          className="progress-tree-modal fixed inset-0 z-[80] backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Arbre de compétences Python"
          onMouseDown={() => setShowProgressTree(false)}
        >
          <div
            className="progress-tree-shell relative w-[min(1180px,96vw)] h-[min(820px,92vh)] rounded-2xl overflow-hidden shadow-2xl border"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setShowProgressTree(false)}
              className="absolute right-4 top-4 z-10 h-9 w-9 rounded-full bg-slate-950/90 border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer flex items-center justify-center"
              aria-label="Fermer l'arbre de compétences"
            >
              <span className="material-symbols-outlined text-[18px]">close</span>
            </button>
            <ProgressTree
              concepts={concepts}
              stepProgress={stepProgress}
              onBackToCode={() => setShowProgressTree(false)}
              onToggleConcept={(id) => {
                setConcepts((prev) =>
                  prev.map((c) => (c.id === id ? { ...c, mastered: !c.mastered } : c))
                );
              }}
            />
          </div>
        </div>
      )}

      {showOnboarding && (
        <ProjectOnboarding
          onComplete={(newFiles, active, label) => {
            setFiles(newFiles);
            setActiveFile(active);
            setProjectName(label);
            setOutputs([]);
            setLastStdout('');
            setCompletedStepIds([]);
            setStepProgress([]);
            saveStepProgress([]);
            setShowOnboarding(false);
            sessionStorage.setItem('aissistant-onboarded', '1');
          }}
          onSkip={() => {
            setShowOnboarding(false);
            sessionStorage.setItem('aissistant-onboarded', '1');
          }}
        />
      )}

      {missionHelp.isOpen && (
        <CoachOverlay
          annotations={coachAnnotations}
          primaryId={primaryCoach?.id ?? null}
          onAction={handleCoachAction}
        />
      )}

      <RunScriptHighlight
        active={highlightRun && !questPopupOpen}
        hint={runHighlightHint}
        onRun={onRunScript}
      />

      <GhostDemo
        active={showTour}
        steps={guideSteps}
        recorded={recordedDemo}
        applyCode={(code) => setFiles((prev) => ({ ...prev, [activeFile]: code }))}
        onRun={onRunScript}
        onFinish={finishGuide}
        title={guideStep ? `Mission : ${guideStep.title}` : 'Découverte'}
      />

      {questPopupOpen && currentMission && (
        <QuestPopup
          objectiveTitle={currentMission.objective.title}
          stepTitle={currentMission.step.title}
          instruction={currentMission.step.instruction}
          stepIndex={currentMission.stepIndex}
          totalSteps={currentMission.totalSteps}
          onStart={dismissQuestPopup}
          onExplore={dismissQuestPopup}
          onClose={dismissQuestPopup}
        />
      )}

      {/* UX Lab — surcouche d'atelier UI/UX, dev-only (jamais en prod). */}
      {import.meta.env.DEV && <UxLab />}
    </div>
  );
}
