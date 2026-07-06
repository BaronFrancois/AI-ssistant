import React, { useRef, useState, useEffect, useCallback, useMemo } from 'react';
import { DidacticLevel, FlowStep } from '../types';
import { getLevelConfig } from '../lib/didacticLevels';
import { extractTokenAt, getLocalHint, isHintableLine } from '../lib/pythonHints';
import { diagnosePythonCode, PythonDiagnostic } from '../lib/pythonDiagnostics';
import {
  traceFlow,
  localScanCode,
  getLineSummary,
  lineFromOffset,
  selectionLabel,
  buildWordBreakdownSteps,
  offlineFlowFallback,
} from '../lib/codeAnalysis';
import FlowTracePanel from './FlowTracePanel';
import MissionHelpPanel from './MissionHelpPanel';
import BlankPageHelper from './editor/BlankPageHelper';
import CopilotMenu from './editor/CopilotMenu';
import DidacticGuidePopup from './editor/DidacticGuidePopup';
import HoverHintTooltip from './editor/HoverHintTooltip';
import IdleIntentBubble from './editor/IdleIntentBubble';
import ContextualAiBubble, {
  ContextualAiBubbleData,
} from './editor/ContextualAiBubble';
import { MissionHelpController } from '../hooks/useMissionHelp';
import { CoachAnnotation } from '../lib/coach/annotations';
import { computeLearningHint } from '../lib/editorLearningHint';

function getContextBubbleTitle(line: string, lineIndex: number): string {
  const trimmed = line.trim();
  if (trimmed.startsWith('def ')) return 'Définition de fonction';
  if (trimmed.startsWith('return')) return 'Valeur renvoyee';
  if (trimmed.startsWith('print(')) return 'Affichage terminal';
  if (/^[A-Za-z_]\w*\s*=/.test(trimmed)) return 'Variable créée';
  if (trimmed.includes('(') && trimmed.includes(')')) return 'Appel ou action';
  return `Ligne ${lineIndex + 1}`;
}

function cleanContextBubbleText(raw: string, maxLength = 520): string {
  const cleaned = raw
    .replace(/\n---\nQU[EÊ]TES?:[\s\S]*$/i, '')
    .replace(/\nQU[EÊ]TES?:[\s\S]*$/i, '')
    .replace(/```[\s\S]*?```/g, 'exemple de code')
    .replace(/[*`>#]/g, '')
    .replace(/\n{2,}/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .trim();
  if (cleaned.length <= maxLength) return cleaned;
  return `${cleaned.slice(0, maxLength - 1).trim()}…`;
}

interface EditorProps {
  files: Record<string, string>;
  activeFile: string;
  openTabs?: string[];
  onSelectFile?: (name: string) => void;
  onCloseTab?: (name: string) => void;
  onCreateFile?: () => void;
  onOpenAlgorithm?: () => void;
  onOpenProgressTree?: () => void;
  onCodeChange: (code: string) => void;
  didacticLevel: DidacticLevel;
  missionHelp?: (MissionHelpController & { stepTitle: string }) | null;
  coachAnnotations?: CoachAnnotation[];
  primaryCoachId?: string | null;
  onCoachAction?: (annotation: CoachAnnotation) => void;
  activeCodeCoach?: CoachAnnotation | null;
  onCodeSpotClick?: (lineIndex: number, highlightText: string) => void;
  focusSpotRequest?: { lineIndex: number; highlightText: string; key: number } | null;
  onAskMentor?: (request: { text: string; systemContext?: string }) => void;
}

export default function Editor({
  files,
  activeFile,
  openTabs,
  onSelectFile,
  onCloseTab,
  onCreateFile,
  onOpenAlgorithm,
  onOpenProgressTree,
  onCodeChange,
  didacticLevel,
  missionHelp,
  coachAnnotations = [],
  primaryCoachId = null,
  onCoachAction,
  activeCodeCoach,
  onCodeSpotClick,
  focusSpotRequest,
  onAskMentor,
}: EditorProps) {
  const code = files[activeFile] || '';
  const lines = code.split('\n');
  const codeScan = useMemo(() => (code.trim() ? localScanCode(code) : null), [code]);
  const visibleTabs = (openTabs?.length ? openTabs : [activeFile]).filter((name) => files[name] != null);
  const canCloseTab = visibleTabs.length > 1;

  // Tracking cursor & scroll for learning autocomplete
  const [cursorPos, setCursorPos] = useState(0);
  const [scrollTop, setScrollTop] = useState(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  // Couche d'affichage (coloration) : doit suivre exactement le scroll du textarea.
  const preRef = useRef<HTMLPreElement>(null);

  // Visualizer replaced by inline FlowTracePanel
  const codeContainerRef = useRef<HTMLDivElement>(null);
  const hoverLlmTimer = useRef<NodeJS.Timeout | null>(null);
  const lastHoverKey = useRef<string>('');

  const [hoverHint, setHoverHint] = useState<{
    x: number;
    y: number;
    token: string;
    text: string;
    lineIndex: number;
  } | null>(null);
  const [hoveredLineIndex, setHoveredLineIndex] = useState<number | null>(null);
  const [guidePopupOpen, setGuidePopupOpen] = useState(false);
  const [contextModeActive, setContextModeActive] = useState(true);
  const [liveDiagnostic, setLiveDiagnostic] = useState<PythonDiagnostic | null>(null);
  const [contextBubble, setContextBubble] = useState<ContextualAiBubbleData | null>(null);
  const [idleIntentBubble, setIdleIntentBubble] = useState<{
    x: number;
    y: number;
    lineIndex: number;
  } | null>(null);
  const contextHoverTimer = useRef<NodeJS.Timeout | null>(null);
  const idleIntentTimer = useRef<NodeJS.Timeout | null>(null);
  const lastContextHoverKey = useRef('');
  const contextCacheRef = useRef<
    Map<string, { title: string; text: string; source: 'llm' | 'fallback' }>
  >(new Map());

  // Lint « live » : on réutilise le diagnostic statique existant, en continu et
  // AVANT le run, pour signaler une erreur évidente pendant la frappe (debounce).
  useEffect(() => {
    const timer = setTimeout(() => setLiveDiagnostic(diagnosePythonCode(code)), 500);
    return () => clearTimeout(timer);
  }, [code]);

  const wrapFlowToken = (
    rawL: string,
    lineIndex: number,
    step: FlowStep | undefined,
    variant: 'flow' | 'words',
    baseContent: React.ReactNode
  ): React.ReactNode => {
    if (!step || step.line !== lineIndex || !step.token) return baseContent;
    const token = step.token;
    const spotIndex = rawL.indexOf(token);
    if (spotIndex < 0) return baseContent;

    const before = rawL.slice(0, spotIndex);
    const after = rawL.slice(spotIndex + token.length);
    const spotClass = variant === 'words' ? 'flow-step-spot flow-step-spot--words' : 'flow-step-spot';

    return (
      <>
        {before}
        <span className={spotClass}>{token}</span>
        {after}
      </>
    );
  };

  const getFlowLineClass = (
    lineIndex: number,
    panel: { steps: FlowStep[]; currentStep: number } | null,
    variant: 'flow' | 'words'
  ): string => {
    if (!panel) return '';
    const step = panel.steps[panel.currentStep];
    const pathSuffix = variant === 'words' ? ' flow-line-path--words' : '';

    if (step?.line === lineIndex) {
      return variant === 'words' ? 'flow-line-active flow-line-active--words' : 'flow-line-active';
    }

    const inPath = panel.steps.some((s, idx) => s.line === lineIndex && idx <= panel.currentStep);
    if (inPath) {
      return `flow-line-path${pathSuffix}`;
    }

    return '';
  };

  const [flowTrace, setFlowTrace] = useState<{
    anchorLine: number;
    steps: FlowStep[];
    currentStep: number;
    globalFlow?: string;
    loading?: boolean;
    title?: string;
  } | null>(null);
  const [wordBreakdown, setWordBreakdown] = useState<{
    anchorLine: number;
    steps: FlowStep[];
    currentStep: number;
    snippet: string;
    globalFlow?: string;
  } | null>(null);
  const flowAbortRef = useRef<AbortController | null>(null);
  const lastSelectionWordKey = useRef<string>('');
  const lastFlowOpenKey = useRef<string>('');
  const flowTraceRef = useRef(flowTrace);
  flowTraceRef.current = flowTrace;

  const clearHoverHint = useCallback(() => {
    if (hoverLlmTimer.current) clearTimeout(hoverLlmTimer.current);
    setHoverHint(null);
    setHoveredLineIndex(null);
    lastHoverKey.current = '';
  }, []);

  const clearContextHoverTimer = useCallback(() => {
    if (contextHoverTimer.current) clearTimeout(contextHoverTimer.current);
    contextHoverTimer.current = null;
  }, []);

  const clearIdleIntent = useCallback(() => {
    if (idleIntentTimer.current) clearTimeout(idleIntentTimer.current);
    idleIntentTimer.current = null;
    setIdleIntentBubble(null);
  }, []);

  const closeContextBubble = useCallback(() => {
    clearContextHoverTimer();
    lastContextHoverKey.current = '';
    setContextBubble(null);
  }, [clearContextHoverTimer]);

  useEffect(() => {
    return () => {
      if (idleIntentTimer.current) clearTimeout(idleIntentTimer.current);
    };
  }, []);

  const scheduleIdleIntent = useCallback(
    (lineIndex: number, x: number, y: number) => {
      clearIdleIntent();
      if (
        didacticLevel !== 3 ||
        missionHelp?.isOpen ||
        !contextModeActive ||
        flowTraceRef.current ||
        wordBreakdown
      ) {
        return;
      }

      idleIntentTimer.current = setTimeout(() => {
        setIdleIntentBubble({ lineIndex, x, y });
      }, 5000);
    },
    [clearIdleIntent, contextModeActive, didacticLevel, missionHelp?.isOpen, wordBreakdown]
  );

  const openFlowTrace = useCallback(
    async (anchorLine: number, opts?: { selection?: string; startLine?: number; endLine?: number; title?: string }) => {
      const flowKey = opts?.selection
        ? `sel:${opts.startLine}:${opts.endLine}:${opts.selection}`
        : `line:${anchorLine}`;

      if (lastFlowOpenKey.current === flowKey && flowTraceRef.current && !flowTraceRef.current.loading) {
        return;
      }
      lastFlowOpenKey.current = flowKey;

      setWordBreakdown(null);
      closeContextBubble();
      clearIdleIntent();
      setGuidePopupOpen(false);
      lastSelectionWordKey.current = '';

      flowAbortRef.current?.abort();
      const controller = new AbortController();
      flowAbortRef.current = controller;

      setFlowTrace({
        anchorLine,
        steps: [],
        currentStep: 0,
        loading: true,
        title: opts?.title ?? `Ligne ${anchorLine + 1}`,
      });
      clearHoverHint();

      try {
        let result = await traceFlow(
          code,
          didacticLevel,
          {
            lineIndex: opts?.selection ? undefined : anchorLine,
            selection: opts?.selection,
            selectionStartLine: opts?.startLine ?? anchorLine,
            selectionEndLine: opts?.endLine ?? anchorLine,
          },
          controller.signal
        );
        if (controller.signal.aborted) return;
        if (!result?.steps?.length) {
          result = offlineFlowFallback(code, anchorLine);
        }
        if (result?.steps?.length) {
          setFlowTrace({
            anchorLine,
            steps: result.steps,
            currentStep: 0,
            globalFlow: result.global_flow,
            loading: false,
            title: opts?.title ?? `Ligne ${anchorLine + 1}`,
          });
        } else {
          setFlowTrace(null);
          lastFlowOpenKey.current = '';
        }
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        const fallback = offlineFlowFallback(code, anchorLine);
        if (fallback?.steps?.length) {
          setFlowTrace({
            anchorLine,
            steps: fallback.steps,
            currentStep: 0,
            globalFlow: fallback.global_flow,
            loading: false,
            title: opts?.title ?? `Ligne ${anchorLine + 1}`,
          });
        } else {
          setFlowTrace(null);
          lastFlowOpenKey.current = '';
        }
      }
    },
    [code, didacticLevel, clearHoverHint, clearIdleIntent, closeContextBubble]
  );

  const getContextLocalText = useCallback(
    (lineIndex: number): string => {
      const line = lines[lineIndex] ?? '';
      const lineSummary = getLineSummary(codeScan, lineIndex);
      const token = line.match(/[A-Za-z_]\w*/)?.[0] ?? '';
      const localHint = token ? getLocalHint(token, didacticLevel, line) : null;
      return (
        lineSummary ??
        localHint ??
        "Cette ligne a un role dans le script. L'IA regarde le fichier pour le preciser."
      );
    },
    [codeScan, didacticLevel, lines]
  );

  const openContextBubbleForLine = useCallback(
    (lineIndex: number, x: number, y: number) => {
      if (!contextModeActive || missionHelp?.isOpen) return;
      const line = lines[lineIndex] ?? '';
      if (!line.trim() || !isHintableLine(line)) return;

      const normalizedLine = line.trim();
      const cacheKey = `${activeFile}:${didacticLevel}:${lineIndex}:${normalizedLine}:${code.length}`;
      if (lastContextHoverKey.current === cacheKey) return;
      lastContextHoverKey.current = cacheKey;
      clearContextHoverTimer();

      contextHoverTimer.current = setTimeout(async () => {
        clearHoverHint();
        clearIdleIntent();
        setGuidePopupOpen(false);
        setFlowTrace(null);
        setWordBreakdown(null);

        const cached = contextCacheRef.current.get(cacheKey);
        if (cached) {
          setContextBubble({
            x,
            y,
            lineIndex,
            title: cached.title,
            text: cached.text,
            source: cached.source,
            messages: [],
          });
          return;
        }

        const title = getContextBubbleTitle(line, lineIndex);
        const localText = getContextLocalText(lineIndex);
        contextCacheRef.current.set(cacheKey, { title, text: localText, source: 'fallback' });
        setContextBubble({
          x,
          y,
          lineIndex,
          title,
          text: localText,
          loading: false,
          source: 'local',
          messages: [],
        });
      }, 780);
    },
    [
      activeFile,
      clearContextHoverTimer,
      clearHoverHint,
      clearIdleIntent,
      code,
      contextModeActive,
      didacticLevel,
      getContextLocalText,
      lines,
      missionHelp?.isOpen,
    ]
  );

  const askContextBubble = useCallback(
    (question: string) => {
      const active = contextBubble;
      if (!active || active.loading) return;
      const line = lines[active.lineIndex] ?? '';
      onAskMentor?.({
        text: question,
        systemContext: `Question depuis une bulle contextuelle de l'éditeur.
Fichier: ${activeFile}
Ligne ${active.lineIndex + 1}: ${line.trim() || '(ligne vide)'}
Indice local affiche: ${active.text}

Reponds dans le mentor de droite. Reste ancre dans le code complet.
Quand c'est pertinent, terminé par une seule action UI concrete: ligne a sélectionner, flux a ouvrir, mini-exercice a lancer, valeur a modifier ou test a exécuter.`,
      });
      closeContextBubble();
    },
    [activeFile, closeContextBubble, contextBubble, lines, onAskMentor]
  );

  const handleCodeMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const textarea = textareaRef.current;
      const container = codeContainerRef.current;
      if (!textarea || !container) return;

      const rect = textarea.getBoundingClientRect();
      const y = e.clientY - rect.top + textarea.scrollTop - 16;
      const x = e.clientX - rect.left + textarea.scrollLeft - 24;
      const lineIndex = Math.floor(y / 22);
      const charIndex = Math.max(0, Math.floor(x / 8.4));

      if (lineIndex < 0 || lineIndex >= lines.length || !isHintableLine(lines[lineIndex])) {
        if (contextModeActive) {
          clearContextHoverTimer();
          lastContextHoverKey.current = '';
          setHoveredLineIndex(null);
        } else {
          clearHoverHint();
        }
        return;
      }
      setHoveredLineIndex(lineIndex);

      if (contextModeActive) {
        clearHoverHint();
        const containerRect = container.getBoundingClientRect();
        openContextBubbleForLine(
          lineIndex,
          e.clientX - containerRect.left + 12,
          e.clientY - containerRect.top + 12
        );
        return;
      }

      const line = lines[lineIndex];
      const token = extractTokenAt(line, charIndex);
      const lineSummary = getLineSummary(codeScan, lineIndex);
      const localHint = token ? getLocalHint(token, didacticLevel, line) : null;
      const hintText = lineSummary ?? localHint;

      if (!hintText) {
        clearHoverHint();
        return;
      }

      const displayToken = lineSummary ? `L.${lineIndex + 1}` : (token ?? '…');
      const containerRect = container.getBoundingClientRect();
      const cacheKey = `line:${lineIndex}:${line.trim()}`;
      const posX = e.clientX - containerRect.left + 12;
      const posY = e.clientY - containerRect.top + 12;

      if (lastHoverKey.current === cacheKey) {
        setHoverHint((h) => (h ? { ...h, x: posX, y: posY } : h));
        return;
      }

      lastHoverKey.current = cacheKey;
      if (hoverLlmTimer.current) clearTimeout(hoverLlmTimer.current);

      setHoverHint({
        x: posX,
        y: posY,
        token: displayToken,
        text: hintText,
        lineIndex,
      });
    },
    [
      lines,
      didacticLevel,
      codeScan,
      clearHoverHint,
      clearContextHoverTimer,
      contextModeActive,
      openContextBubbleForLine,
    ]
  );

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    clearIdleIntent();
    onCodeChange(e.target.value);
    setCursorPos(e.target.selectionStart);
    if (textareaRef.current) setScrollTop(textareaRef.current.scrollTop);
  };

  const handleCodeMouseLeave = () => {
    clearHoverHint();
    clearContextHoverTimer();
    lastContextHoverKey.current = '';
    setHoveredLineIndex(null);
  };

  const maybeSelectEditSpot = (pos: number) => {
    const target = missionHelp?.editTarget;
    if (!target || !textareaRef.current) return;
    const codeLines = code.split('\n');
    const line = codeLines[target.lineIndex] ?? '';
    const col = line.indexOf(target.highlightText);
    if (col < 0) return;
    let lineStart = 0;
    for (let i = 0; i < target.lineIndex; i++) lineStart += codeLines[i].length + 1;
    const lineEnd = lineStart + line.length;
    if (pos < lineStart || pos > lineEnd) return;
    const start = lineStart + col;
    const end = start + target.highlightText.length;
    textareaRef.current.setSelectionRange(start, end);
    setCursorPos(start);
  };

  const sendLineQuestionToRightMentor = useCallback(
    (
      lineIndex: number,
      question: string,
      selection?: { text: string; startLine: number; endLine: number } | null
    ) => {
      const line = lines[lineIndex] ?? '';
      clearIdleIntent();
      setGuidePopupOpen(false);
      closeContextBubble();
      setFlowTrace(null);
      setWordBreakdown(null);

      const selectedText = selection?.text.trim();
      const selectionContext = selectedText
        ? `Selection lignes ${selection.startLine + 1}-${selection.endLine + 1}:
\`\`\`python
${selectedText}
\`\`\``
        : '';

      onAskMentor?.({
        text: question,
        systemContext: `Demande depuis l'éditeur.
Fichier: ${activeFile}
Ligne cible ${lineIndex + 1}: ${line.trim() || '(ligne vide)'}
${selectionContext}

Reponds uniquement dans le mentor de droite. Reste ancre dans le code complet.
Quand c'est pertinent, terminé par une seule action UI concrete: ligne a sélectionner, flux a ouvrir, mini-exercice a lancer, valeur a modifier ou test a exécuter.`,
      });
    },
    [activeFile, clearIdleIntent, closeContextBubble, lines, onAskMentor]
  );

  const handleTextareaClick = (e: React.MouseEvent<HTMLTextAreaElement>) => {
    const pos = e.currentTarget.selectionStart;
    const lineIndex = code.substring(0, pos).split('\n').length - 1;

    if (missionHelp?.editTarget) {
      maybeSelectEditSpot(pos);
    }

    // Ctrl/Cmd + clic = explication du flux de la ligne (a la demande, non
    // intrusif). Alt + clic = envoyer la question au mentor de droite.
    const flowClick = e.ctrlKey || e.metaKey;
    const mentorClick = e.altKey;

    if (
      didacticLevel === 3 &&
      contextModeActive &&
      flowClick &&
      !missionHelp?.isOpen &&
      isHintableLine(lines[lineIndex] ?? '')
    ) {
      e.preventDefault();
      clearIdleIntent();
      closeContextBubble();
      openFlowTrace(lineIndex);
      return;
    }

    if (
      didacticLevel === 3 &&
      contextModeActive &&
      mentorClick &&
      !missionHelp?.isOpen &&
      !flowTrace &&
      !wordBreakdown
    ) {
      sendLineQuestionToRightMentor(
        lineIndex,
        'Explique cette ligne et aide-moi a choisir quoi faire ensuite.'
      );
      return;
    }

    if (!e.shiftKey && !e.altKey && !missionHelp?.isOpen) {
      const container = codeContainerRef.current;
      if (container) {
        const containerRect = container.getBoundingClientRect();
        scheduleIdleIntent(
          lineIndex,
          e.clientX - containerRect.left + 12,
          Math.max(18, lineIndex * 22 + 18 - scrollTop)
        );
      }
    }
  };

  const handleSelect = (e: React.SyntheticEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    setCursorPos(start);
    maybeSelectEditSpot(start);

    if (!contextModeActive) {
      lastSelectionWordKey.current = '';
      setWordBreakdown(null);
      return;
    }

    if (start !== end && end - start >= 1) {
      clearIdleIntent();
      const rawSelection = code.substring(start, end);
      const startLine = lineFromOffset(code, start);
      const endLine = lineFromOffset(code, end);
      const wordKey = `${start}:${end}:${code.length}`;

      if (wordKey === lastSelectionWordKey.current) {
        return;
      }
      lastSelectionWordKey.current = wordKey;

      setGuidePopupOpen(false);
      closeContextBubble();
      setFlowTrace(null);
      lastFlowOpenKey.current = '';
      flowAbortRef.current?.abort();
      const controller = new AbortController();
      flowAbortRef.current = controller;

      const steps = buildWordBreakdownSteps(rawSelection, didacticLevel, {
        surroundingLine: lines[startLine],
        lineIndex: startLine,
      });
      if (steps.length > 0) {
        setWordBreakdown({
          anchorLine: startLine,
          steps,
          currentStep: 0,
          snippet: selectionLabel(code, start, end),
        });
      }

      traceFlow(
        code,
        didacticLevel,
        {
          selection: rawSelection,
          selectionStartLine: startLine,
          selectionEndLine: endLine,
        },
        controller.signal
      )
        .then((result) => {
          if (controller.signal.aborted || !result?.steps?.length) return;
          setWordBreakdown({
            anchorLine: startLine,
            steps: result.steps,
            currentStep: 0,
            snippet: selectionLabel(code, start, end),
            globalFlow: result.global_flow,
          });
        })
        .catch((err: unknown) => {
          if (err instanceof DOMException && err.name === 'AbortError') return;
      });
    } else {
      lastSelectionWordKey.current = '';
      setWordBreakdown(null);
    }
  };

  const handleLineDoubleClick = () => {
    if (!contextModeActive) return;
    const lineIndex = code.substring(0, cursorPos).split('\n').length - 1;
    if (isHintableLine(lines[lineIndex] ?? '')) {
      clearIdleIntent();
      setGuidePopupOpen(false);
      closeContextBubble();
      setWordBreakdown(null);
      lastSelectionWordKey.current = '';
      openFlowTrace(lineIndex);
    }
  };

  const syncPreScroll = () => {
    if (!preRef.current || !textareaRef.current) return;
    preRef.current.scrollTop = textareaRef.current.scrollTop;
    preRef.current.scrollLeft = textareaRef.current.scrollLeft;
  };

  const handleScroll = (e: React.UIEvent<HTMLTextAreaElement>) => {
    clearIdleIntent();
    setScrollTop(e.currentTarget.scrollTop);
    syncPreScroll();
  };

  // Compute Learning Suggestion
  const textUpToCursor = code.substring(0, cursorPos);
  const currentLine = textUpToCursor.split('\n').pop() || '';
  const learningHint = computeLearningHint(currentLine);

  // Try to grab tab if we have a hint, otherwise standard indent
  const INDENT = '    ';

  const applyEditorChange = (newCode: string, selStart: number, selEnd: number) => {
    onCodeChange(newCode);
    requestAnimationFrame(() => {
      if (!textareaRef.current) return;
      textareaRef.current.selectionStart = selStart;
      textareaRef.current.selectionEnd = selEnd;
      setCursorPos(selStart);
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    clearIdleIntent();
    if (e.key !== 'Tab') return;
    const ta = textareaRef.current;
    if (!ta) return;

    if (learningHint && !e.shiftKey) {
      e.preventDefault();
      const newCode = code.substring(0, cursorPos) + learningHint.hint + code.substring(cursorPos);
      const nextPos = cursorPos + learningHint.hint.length;
      applyEditorChange(newCode, nextPos, nextPos);
      return;
    }

    e.preventDefault();
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const lineStart = code.lastIndexOf('\n', start - 1) + 1;
    const lineEndRaw = code.indexOf('\n', end);
    const lineEnd = lineEndRaw === -1 ? code.length : lineEndRaw;
    const block = code.slice(lineStart, lineEnd);
    const blockLines = block.split('\n');

    if (e.shiftKey) {
      const unindented = blockLines.map((line) => {
        if (line.startsWith(INDENT)) return line.slice(INDENT.length);
        if (line.startsWith('\t')) return line.slice(1);
        if (line.startsWith('  ')) return line.slice(2);
        if (line.startsWith(' ')) return line.slice(1);
        return line;
      });
      const newBlock = unindented.join('\n');
      const newCode = code.slice(0, lineStart) + newBlock + code.slice(lineEnd);
      const removed = block.length - newBlock.length;
      applyEditorChange(newCode, Math.max(lineStart, start - Math.min(INDENT.length, start - lineStart)), end - removed);
      return;
    }

    if (start === end) {
      const newCode = code.slice(0, start) + INDENT + code.slice(end);
      applyEditorChange(newCode, start + INDENT.length, start + INDENT.length);
      return;
    }

    const indented = blockLines.map((line) => INDENT + line).join('\n');
    const newCode = code.slice(0, lineStart) + indented + code.slice(lineEnd);
    applyEditorChange(newCode, start + INDENT.length, end + INDENT.length * blockLines.length);
  };

  useEffect(() => {
    const panel = flowTrace ?? wordBreakdown;
    if (!panel || ('loading' in panel && panel.loading)) return;
    const step = panel.steps[panel.currentStep];
    if (!step || !textareaRef.current) return;

    const lineTop = step.line * 22;
    const nextScroll = Math.max(0, lineTop - 80);
    textareaRef.current.scrollTop = nextScroll;
    setScrollTop(nextScroll);
    syncPreScroll();
  }, [
    flowTrace?.currentStep,
    flowTrace?.loading,
    flowTrace?.steps,
    wordBreakdown?.currentStep,
    wordBreakdown?.steps,
  ]);

  useEffect(() => {
    if (missionHelp?.isOpen) setGuidePopupOpen(false);
  }, [missionHelp?.isOpen]);

  useEffect(() => {
    if (!contextModeActive) {
      closeContextBubble();
      clearIdleIntent();
      return;
    }
    clearHoverHint();
    setGuidePopupOpen(false);
    setFlowTrace(null);
    setWordBreakdown(null);
  }, [clearHoverHint, clearIdleIntent, closeContextBubble, contextModeActive]);

  useEffect(() => {
    if (!missionHelp?.isOpen) return;
    setFlowTrace(null);
    setWordBreakdown(null);
    closeContextBubble();
    lastFlowOpenKey.current = '';
    lastSelectionWordKey.current = '';
    flowAbortRef.current?.abort();
    clearHoverHint();

    if (!textareaRef.current) return;
    const lineTop = missionHelp.anchorLine * 22;
    const nextScroll = Math.max(0, lineTop - 66);
    textareaRef.current.scrollTop = nextScroll;
    setScrollTop(nextScroll);
    syncPreScroll();
  }, [missionHelp?.isOpen, missionHelp?.anchorLine, clearHoverHint, closeContextBubble]);

  useEffect(() => {
    if (!focusSpotRequest || !textareaRef.current) return;
    const lines = code.split('\n');
    const line = lines[focusSpotRequest.lineIndex] ?? '';
    const col = line.indexOf(focusSpotRequest.highlightText);
    if (col < 0) return;

    let offset = 0;
    for (let i = 0; i < focusSpotRequest.lineIndex; i++) offset += lines[i].length + 1;
    const start = offset + col;
    const end = start + focusSpotRequest.highlightText.length;

    textareaRef.current.focus();
    textareaRef.current.setSelectionRange(start, end);
    setCursorPos(start);

    const lineTop = focusSpotRequest.lineIndex * 22;
    textareaRef.current.scrollTop = Math.max(0, lineTop - 66);
    setScrollTop(textareaRef.current.scrollTop);
    syncPreScroll();
  }, [focusSpotRequest, code]);

  const getLevelLabel = (lvl: DidacticLevel) => getLevelConfig(lvl).name;
  const activeFlowPanel =
    flowTrace && !flowTrace.loading && !missionHelp?.isOpen ? flowTrace : null;
  const activeWordPanel =
    wordBreakdown && !missionHelp?.isOpen ? wordBreakdown : null;
  const activeFlowStep = activeFlowPanel?.steps[activeFlowPanel.currentStep];
  const activeWordStep = activeWordPanel?.steps[activeWordPanel.currentStep];
  const flowPanelAnchorLine = activeFlowStep?.line ?? flowTrace?.anchorLine ?? 0;
  const wordPanelAnchorLine = activeWordStep?.line ?? wordBreakdown?.anchorLine ?? 0;
  const missionHelpLine = missionHelp?.isOpen ? missionHelp.anchorLine : undefined;
  const missionEditTarget = missionHelp?.editTarget ?? null;
  const sendIdleQuestionToMentor = (lineIndex: number, question: string) => {
    sendLineQuestionToRightMentor(lineIndex, question);
  };

  const getEditSpotRange = () => {
    if (!missionEditTarget) return null;
    const codeLines = code.split('\n');
    const line = codeLines[missionEditTarget.lineIndex] ?? '';
    const col = line.indexOf(missionEditTarget.highlightText);
    if (col < 0) return null;
    let offset = 0;
    for (let i = 0; i < missionEditTarget.lineIndex; i++) offset += codeLines[i].length + 1;
    return {
      start: offset + col,
      end: offset + col + missionEditTarget.highlightText.length,
    };
  };

  const focusCodeSpot = (lineIndex: number, highlightText: string) => {
    onCodeSpotClick?.(lineIndex, highlightText);
  };

  const renderLineWithEditTarget = (rawL: string, lineIndex: number) => {
    if (!missionEditTarget || missionEditTarget.lineIndex !== lineIndex) return null;
    if (!rawL.includes(missionEditTarget.highlightText)) return null;

    const spotIndex = rawL.indexOf(missionEditTarget.highlightText);
    const before = rawL.slice(0, spotIndex);
    const after = rawL.slice(spotIndex + missionEditTarget.highlightText.length);

    return (
      <>
        {before}
        <span className="mission-edit-spot">
          {missionEditTarget.highlightText}
          <span className="mission-edit-arrow"> → {missionEditTarget.replacementHint}</span>
        </span>
        {after}
      </>
    );
  };

  const renderHighlightedCode = (text: string) => {
    const rawLines = text.split('\n');
    return rawLines.map((rawL, i) => {
      if (!rawL.trim()) {
        return <div key={i} className="min-h-[22px]">&nbsp;</div>;
      }
      
      // Handle comments
      if (rawL.trim().startsWith('#')) {
        return <div key={i} className="code-comment min-h-[22px]">{rawL}</div>;
      }

      const editSpot = renderLineWithEditTarget(rawL, i);

      // Simple regex word highlighting
      const words = rawL.split(/(\s+|\(|\)|\:|=|'[^']*'|"[^"]*")/g);
      const highlightedLine = words.map((word, idx) => {
        const trimmed = word.trim();
        if (/^['"].*?['"]$/.test(trimmed)) {
          return <span key={idx} className="code-string">{word}</span>;
        }
        if (['def', 'import', 'as', 'try', 'except', 'return', 'if', 'else', 'for', 'in'].includes(trimmed)) {
          return <span key={idx} className="code-keyword">{word}</span>;
        }
        if (['print', 'read_csv', 'dropna', 'range', 'len', 'dire_bonjour'].includes(trimmed)) {
          return <span key={idx} className="code-function">{word}</span>;
        }
        if (/^\d+$/.test(trimmed)) {
          return <span key={idx} className="code-number">{word}</span>;
        }
        if (['pd', 'FileNotFoundError', 'None'].includes(trimmed)) {
          return <span key={idx} className="code-builtin">{word}</span>;
        }
        return word;
      });

      let lineContent: React.ReactNode = editSpot ?? highlightedLine;
      if (!editSpot && activeFlowPanel) {
        lineContent = wrapFlowToken(rawL, i, activeFlowStep, 'flow', lineContent);
      }
      if (!editSpot && activeWordPanel) {
        lineContent = wrapFlowToken(rawL, i, activeWordStep, 'words', lineContent);
      }

      const flowLineClass = getFlowLineClass(i, activeFlowPanel, 'flow');
      const wordLineClass = getFlowLineClass(i, activeWordPanel, 'words');
      const contextLineActive =
        contextModeActive &&
        !missionHelp?.isOpen &&
        (contextBubble?.lineIndex === i || hoveredLineIndex === i);
      const lineClass =
        missionHelpLine === i
          ? 'bg-amber-400/20 border-l-2 border-amber-500 pl-1 -ml-1 rounded-sm'
          : contextLineActive
            ? 'context-ai-line-active'
          : flowLineClass || wordLineClass || '';

      return (
        <div key={i} className={`min-h-[22px] ${lineClass}`}>
          {lineContent}
        </div>
      );
    });
  };

  return (
    <div className="editor-shell flex-1 flex flex-col min-h-0 m-4 rounded-xl overflow-hidden">
      {/* Tab bar header */}
      <div className="editor-chrome h-10 flex items-center justify-between px-3 flex-shrink-0">
        <div className="editor-tabs h-full">
          {/* Simulated operating controls */}
          <div className="editor-window-dots">
            <span className="bg-[#ba1a1a]"></span>
            <span className="bg-[#cea700]"></span>
            <span className="bg-[#0058bd]"></span>
          </div>

          {visibleTabs.map((fileName) => {
            const active = fileName === activeFile;
            return (
              <div
                key={fileName}
                className={`editor-file-tab ${active ? 'editor-file-tab--active' : ''}`}
                title={fileName}
              >
                <button
                  type="button"
                  className="editor-file-tab__select"
                  onClick={() => onSelectFile?.(fileName)}
                >
                  <span className="material-symbols-outlined text-[15px]">
                    {fileName.endsWith('.csv') ? 'table_chart' : 'description'}
                  </span>
                  <span className="truncate">{fileName}</span>
                </button>
                {canCloseTab && (
                  <button
                    type="button"
                    className="editor-file-tab__close material-symbols-outlined"
                    aria-label={`Fermer ${fileName}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      onCloseTab?.(fileName);
                    }}
                  >
                    close
                  </button>
                )}
              </div>
            );
          })}
          <button
            type="button"
            className="editor-add-tab"
            onClick={onCreateFile}
            title="Ajouter un fichier"
            aria-label="Ajouter un fichier"
          >
            <span className="material-symbols-outlined text-[16px]">add</span>
          </button>
        </div>

        <div className="editor-top-actions">
          <button type="button" className="editor-top-action" onClick={onOpenAlgorithm}>
            <span className="material-symbols-outlined text-[15px]">account_tree</span>
            Algo
          </button>
          <button type="button" className="editor-top-action" onClick={onOpenProgressTree}>
            <span className="material-symbols-outlined text-[15px]">school</span>
            Compétences
          </button>
        </div>

        {/* Dynamic documentation bubble */}
        <div className="hidden" aria-hidden="true">
          {code.trim() && (
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-sans flex items-center gap-1 text-emerald-600" title="Analyse locale instantanée (règles Python)">
                <span className="material-symbols-outlined text-[13px]">check_circle</span>
                Code analysé
              </span>
              {didacticLevel === 3 && contextModeActive && (
                <span className="text-[10px] font-sans text-gray-500 hidden sm:flex items-center gap-1" title="Mode Mentor : Ctrl+clic envoie la question au panneau de droite">
                  <span className="material-symbols-outlined text-[13px] text-purple-600">psychology</span>
                  Ctrl+clic = mentor droite
                </span>
              )}
              {contextModeActive && (
                <span className="text-[10px] font-sans text-gray-500 hidden sm:flex items-center gap-1" title="Double-cliquez une ligne pour voir son exécution pas à pas (IA)">
                  <span className="material-symbols-outlined text-[13px] text-[#0058bd]">ads_click</span>
                  Double-clic = pas à pas
                </span>
              )}
            </div>
          )}
        <DidacticGuidePopup
          open={guidePopupOpen}
          onOpenChange={(nextOpen) => {
            if (nextOpen) {
              setFlowTrace(null);
              setWordBreakdown(null);
              closeContextBubble();
              clearHoverHint();
            }
            setGuidePopupOpen(nextOpen);
          }}
        />
        </div>
      </div>

      <div className="flex flex-1 min-h-0 relative">
        {/* Lint live : signale une erreur évidente AVANT le run, sans bloquer. */}
        {liveDiagnostic && (
          <div className="editor-lint-banner" role="status">
            <span className="material-symbols-outlined text-[16px] editor-lint-banner__icon">error</span>
            <span className="editor-lint-banner__text">
              <strong>Ligne {liveDiagnostic.lineIndex + 1}</strong> — {liveDiagnostic.hint}
            </span>
            <button
              type="button"
              className="editor-lint-banner__btn"
              onClick={() => focusCodeSpot(liveDiagnostic.lineIndex, liveDiagnostic.highlightText ?? '')}
            >
              Voir
            </button>
          </div>
        )}

        {/* Interactive Textarea & Syntax Overlaid Visual Pane */}
        <div className="editor-canvas flex-1 flex overflow-auto relative font-mono text-sm leading-[22px] min-h-0 focus-within:ring-1">
          
          {/* Static Line numbering pane */}
          <div className="editor-line-gutter w-12 text-right py-4 pr-3 font-mono select-none text-xs">
            {lines.map((_, i) => {
              const hasError = liveDiagnostic?.lineIndex === i;
              return (
                <div
                  key={i}
                  className={`min-h-[22px] ${hasError ? 'editor-gutter-line--error' : ''}`}
                  title={hasError ? liveDiagnostic?.hint : undefined}
                >
                  {hasError ? `⚠ ${i + 1}` : i + 1}
                </div>
              );
            })}
          </div>

          {/* Code Typing Container */}
          <div
            ref={codeContainerRef}
            className="flex-1 relative min-h-full"
            onMouseMove={handleCodeMouseMove}
            onMouseLeave={handleCodeMouseLeave}
          >
            
            {/* Syntax background overlay */}
            <pre ref={preRef} className="editor-code-pre absolute inset-0 p-4 pl-6 pointer-events-none select-none font-mono text-sm leading-[22px] overflow-hidden whitespace-pre min-h-full">
              <code>{renderHighlightedCode(code)}</code>
            </pre>

            {/* True Interactive element: Textarea */}
            <textarea
              ref={textareaRef}
              value={code}
              onChange={handleTextChange}
              onSelect={handleSelect}
              onKeyUp={handleSelect}
              onMouseUp={handleSelect}
              onClick={handleTextareaClick}
              onDoubleClick={handleLineDoubleClick}
              onScroll={handleScroll}
              onKeyDown={handleKeyDown}
              spellCheck={false}
              placeholder="# Tapez votre code Python ici..."
              className="editor-code-input absolute inset-0 p-4 pl-6 bg-transparent text-transparent font-mono text-sm leading-[22px] resize-none focus:outline-none focus:ring-0 overflow-auto whitespace-pre rounded-none w-full min-h-full outline-none border-none select-text"
              style={{
                fontFamily: '"JetBrains Mono", Courier, monospace',
                fontSize: '14px',
                lineHeight: '22px'
              }}
            />

            {/* Tutoriel jeu vidéo — bulle au survol */}
            {hoverHint && !flowTrace && !wordBreakdown && !missionHelp?.isOpen && (
              <HoverHintTooltip
                hint={hoverHint}
                levelLabel={getLevelLabel(didacticLevel)}
                containerWidth={codeContainerRef.current?.clientWidth ?? 400}
              />
            )}

            {contextBubble && contextModeActive && !missionHelp?.isOpen && (
              <ContextualAiBubble
                bubble={contextBubble}
                containerWidth={codeContainerRef.current?.clientWidth ?? 400}
                onClose={closeContextBubble}
                onAsk={askContextBubble}
              />
            )}

            {idleIntentBubble &&
              !missionHelp?.isOpen &&
              !flowTrace &&
              !wordBreakdown &&
              !contextBubble && (
                <IdleIntentBubble
                  x={idleIntentBubble.x}
                  y={idleIntentBubble.y}
                  lineIndex={idleIntentBubble.lineIndex}
                  lineText={lines[idleIntentBubble.lineIndex] ?? ''}
                  containerWidth={codeContainerRef.current?.clientWidth ?? 400}
                  onClose={clearIdleIntent}
                  onAsk={(question) =>
                    sendIdleQuestionToMentor(idleIntentBubble.lineIndex, question)
                  }
                />
              )}

            {wordBreakdown && !missionHelp?.isOpen && (
              <FlowTracePanel
                variant="words"
                anchorLine={wordPanelAnchorLine}
                scrollTop={scrollTop}
                steps={wordBreakdown.steps}
                currentStep={wordBreakdown.currentStep}
                onStepChange={(step) => setWordBreakdown((w) => (w ? { ...w, currentStep: step } : null))}
                onClose={() => {
                  lastSelectionWordKey.current = '';
                  setWordBreakdown(null);
                }}
                globalFlow={wordBreakdown.globalFlow ?? wordBreakdown.snippet}
                title="Mot à mot"
              />
            )}

            {flowTrace && !missionHelp?.isOpen && (
              <FlowTracePanel
                anchorLine={flowPanelAnchorLine}
                scrollTop={scrollTop}
                steps={flowTrace.steps}
                currentStep={flowTrace.currentStep}
                onStepChange={(step) => setFlowTrace((f) => (f ? { ...f, currentStep: step } : null))}
                onClose={() => {
                  lastFlowOpenKey.current = '';
                  flowAbortRef.current?.abort();
                  setFlowTrace(null);
                }}
                globalFlow={flowTrace.globalFlow}
                loading={flowTrace.loading}
                title={flowTrace.title}
              />
            )}

            {missionHelp?.isOpen && (
              <>
                {activeCodeCoach?.kind === 'code' &&
                  activeCodeCoach.codeLine != null &&
                  activeCodeCoach.action === 'focus-code' && (
                    <button
                      type="button"
                      className="absolute z-[70] coach-code-callout pointer-events-auto"
                      style={{
                        top: Math.max(16, activeCodeCoach.codeLine * 22 + 16 - scrollTop - 4),
                        left: 8,
                      }}
                      onClick={() =>
                        activeCodeCoach.codeHighlight &&
                        focusCodeSpot(activeCodeCoach.codeLine!, activeCodeCoach.codeHighlight)
                      }
                    >
                      <span className="material-symbols-outlined text-[13px]">touch_app</span>
                      {activeCodeCoach.label}
                    </button>
                  )}
                <MissionHelpPanel
                  anchorLine={missionHelp.anchorLine}
                  scrollTop={scrollTop}
                  phase={missionHelp.phase}
                  stepTitle={missionHelp.stepTitle}
                  userIntent={missionHelp.userIntent}
                  onUserIntentChange={missionHelp.setUserIntent}
                  feedback={missionHelp.feedback}
                  flow={missionHelp.flow}
                  hintIndex={missionHelp.hintIndex}
                  loading={missionHelp.loading}
                  editTarget={missionHelp.editTarget ?? null}
                  coachAnnotations={coachAnnotations}
                  primaryCoachId={primaryCoachId}
                  onCoachAction={onCoachAction ?? (() => {})}
                  onSubmitIntent={missionHelp.submitIntent}
                  onNextHint={missionHelp.nextHint}
                  onReveal={missionHelp.revealAnswer}
                  onClose={missionHelp.closeHelp}
                />
              </>
            )}

            {/* Smart Learning Autocomplete Popover */}
            {learningHint && (
              <div 
                className="absolute z-30 pointer-events-none flex items-start gap-1"
                style={{
                  top: `${Math.max(16, (code.substring(0, cursorPos).split('\n').length - 1) * 22 + 16 - scrollTop)}px`,
                  left: `${currentLine.length * 8.4 + 24}px`, // Appx 8.4px per char + left padding
                }}
              >
                {/* Ghost text directly appended inline */}
                <span className="text-[#a0aab2] font-mono text-sm leading-[22px] italic opacity-60">
                  {learningHint.hint}
                </span>

                {/* Info popup below cursor */}
                <div className="absolute top-6 left-0 bg-white border border-[#0058bd] shadow-lg rounded-md p-2 w-[240px] text-xs font-sans text-gray-800 pointer-events-auto">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold text-[#0058bd] flex items-center gap-1">
                      <span className="material-symbols-outlined text-[14px]">school</span>
                      Astuce d'apprentissage
                    </span>
                    <span className="text-[9px] bg-[#f0f0f0] px-1 py-0.5 rounded text-gray-500 font-mono border border-gray-200">Tab</span>
                  </div>
                  <p className="text-[#424753] leading-relaxed whitespace-pre-wrap font-sans">
                    {learningHint.desc}
                  </p>
                </div>
              </div>
            )}

            {/* Blank Page Helper */}
            {code.trim() === '' && (
              <BlankPageHelper didacticLevel={didacticLevel} onCodeChange={onCodeChange} />
            )}
          </div>
        </div>

        {/* Floating Copilot Interaction Menu */}
        <CopilotMenu
          contextModeActive={contextModeActive}
          onToggleContextMode={() => setContextModeActive((active) => !active)}
          didacticLevel={didacticLevel}
        />

      </div>
    </div>
  );
}
