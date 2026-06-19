import React, { useRef, useState, useEffect, useCallback, useMemo } from 'react';
import { DidacticLevel, FlowStep } from '../types';
import { getLevelConfig } from '../lib/didacticLevels';
import { extractTokenAt, getLocalHint, isHintableLine } from '../lib/pythonHints';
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
import LineMentorPanel from './LineMentorPanel';
import BlankPageHelper from './editor/BlankPageHelper';
import CopilotMenu from './editor/CopilotMenu';
import DidacticGuidePopup from './editor/DidacticGuidePopup';
import HoverHintTooltip from './editor/HoverHintTooltip';
import IdleIntentBubble from './editor/IdleIntentBubble';
import ContextualAiBubble, {
  ContextualAiBubbleData,
  ContextualAiBubbleMessage,
} from './editor/ContextualAiBubble';
import { MissionHelpController } from '../hooks/useMissionHelp';
import { CoachAnnotation } from '../lib/coach/annotations';
import { computeLearningHint } from '../lib/editorLearningHint';
import { fetchGeminiStream } from '../lib/geminiStream';
import { stripStreamingMentorText } from '../lib/mentorActions';

function getContextBubbleTitle(line: string, lineIndex: number): string {
  const trimmed = line.trim();
  if (trimmed.startsWith('def ')) return 'Definition de fonction';
  if (trimmed.startsWith('return')) return 'Valeur renvoyee';
  if (trimmed.startsWith('print(')) return 'Affichage terminal';
  if (/^[A-Za-z_]\w*\s*=/.test(trimmed)) return 'Variable creee';
  if (trimmed.includes('(') && trimmed.includes(')')) return 'Appel ou action';
  return `Ligne ${lineIndex + 1}`;
}

function cleanContextBubbleText(raw: string, maxLength = 520): string {
  const cleaned = stripStreamingMentorText(raw)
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
  onCodeChange: (code: string) => void;
  didacticLevel: DidacticLevel;
  missionHelp?: (MissionHelpController & { stepTitle: string }) | null;
  coachAnnotations?: CoachAnnotation[];
  primaryCoachId?: string | null;
  onCoachAction?: (annotation: CoachAnnotation) => void;
  activeCodeCoach?: CoachAnnotation | null;
  onCodeSpotClick?: (lineIndex: number, highlightText: string) => void;
  focusSpotRequest?: { lineIndex: number; highlightText: string; key: number } | null;
  lineMentorLine?: number | null;
  onLineMentorOpen?: (lineIndex: number) => void;
  onLineMentorClose?: () => void;
  onLineMentorExchange?: (lineIndex: number, user: string, assistant: string) => void;
  onLineMentorQuest?: (label: string, task: string, intent?: string) => void;
  lastStdout?: string;
  onLineMentorHighlight?: (lineIndex: number, highlightText: string) => void;
  onLineMentorHighlightRun?: () => void;
  onLineMentorApplySandbox?: (snippet: string) => void;
  onLineMentorTaskVerified?: (result: import('../lib/curriculum/taskVerification').TaskVerificationResult) => void;
  onLlmLogged?: () => void;
  onSelectionQuestion?: () => void;
}

export default function Editor({
  files,
  activeFile,
  onCodeChange,
  didacticLevel,
  missionHelp,
  coachAnnotations = [],
  primaryCoachId = null,
  onCoachAction,
  activeCodeCoach,
  onCodeSpotClick,
  focusSpotRequest,
  lineMentorLine,
  onLineMentorOpen,
  onLineMentorClose,
  onLineMentorExchange,
  onLineMentorQuest,
  onLlmLogged,
  lastStdout = '',
  onLineMentorHighlight,
  onLineMentorHighlightRun,
  onLineMentorApplySandbox,
  onLineMentorTaskVerified,
  onSelectionQuestion,
}: EditorProps) {
  const code = files[activeFile] || '';
  const lines = code.split('\n');
  const codeScan = useMemo(() => (code.trim() ? localScanCode(code) : null), [code]);

  // Tracking cursor & scroll for learning autocomplete
  const [cursorPos, setCursorPos] = useState(0);
  const [scrollTop, setScrollTop] = useState(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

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
  const [activeSelection, setActiveSelection] = useState<{
    text: string;
    startLine: number;
    endLine: number;
  } | null>(null);
  const [lineMentorSelectionContext, setLineMentorSelectionContext] = useState<{
    text: string;
    startLine: number;
    endLine: number;
  } | null>(null);
  const [guidePopupOpen, setGuidePopupOpen] = useState(false);
  const [contextModeActive, setContextModeActive] = useState(false);
  const [contextBubble, setContextBubble] = useState<ContextualAiBubbleData | null>(null);
  const [idleIntentBubble, setIdleIntentBubble] = useState<{
    x: number;
    y: number;
    lineIndex: number;
  } | null>(null);
  const [lineMentorInitialQuestion, setLineMentorInitialQuestion] = useState<{
    key: number;
    lineIndex: number;
    question: string;
  } | null>(null);
  const contextHoverTimer = useRef<NodeJS.Timeout | null>(null);
  const idleIntentTimer = useRef<NodeJS.Timeout | null>(null);
  const contextAbortRef = useRef<AbortController | null>(null);
  const contextRequestKeyRef = useRef('');
  const lastContextHoverKey = useRef('');
  const contextCacheRef = useRef<
    Map<string, { title: string; text: string; source: 'llm' | 'fallback' }>
  >(new Map());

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
    contextAbortRef.current?.abort();
    contextAbortRef.current = null;
    contextRequestKeyRef.current = '';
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
        contextModeActive ||
        flowTraceRef.current ||
        wordBreakdown ||
        lineMentorLine != null
      ) {
        return;
      }

      idleIntentTimer.current = setTimeout(() => {
        setIdleIntentBubble({ lineIndex, x, y });
      }, 5000);
    },
    [clearIdleIntent, contextModeActive, didacticLevel, lineMentorLine, missionHelp?.isOpen, wordBreakdown]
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
      setLineMentorSelectionContext(null);
      onLineMentorClose?.();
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
    [code, didacticLevel, clearHoverHint, clearIdleIntent, closeContextBubble, onLineMentorClose]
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
        contextRequestKeyRef.current = cacheKey;
        clearHoverHint();
        clearIdleIntent();
        setGuidePopupOpen(false);
        setFlowTrace(null);
        setWordBreakdown(null);
        setLineMentorSelectionContext(null);
        onLineMentorClose?.();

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
        setContextBubble({
          x,
          y,
          lineIndex,
          title,
          text: localText,
          loading: true,
          source: 'local',
          messages: [],
        });

        contextAbortRef.current?.abort();
        const controller = new AbortController();
        contextAbortRef.current = controller;

        const prompt = `Mode bulle IDE contextuelle.
Fichier: ${activeFile}
Ligne cible ${lineIndex + 1}: ${normalizedLine}

Objectif: expliquer cette ligne a un debutant en tenant compte du fichier complet.
Contraintes:
- 2 phrases maximum.
- Pas de markdown.
- Pas de menu.
- Ne donne pas de correction complete.
- Termine par une question courte uniquement si elle aide vraiment.`;

        try {
          const full = await fetchGeminiStream(
            '/api/gemini/explain',
            {
              code,
              error: '',
              level: didacticLevel,
              userQuestion: prompt,
              concept: `Bulle ligne ${lineIndex + 1}`,
              conversationTurn: 2,
            },
            (delta) => {
              if (controller.signal.aborted || contextRequestKeyRef.current !== cacheKey) return;
              const text = cleanContextBubbleText(delta);
              if (!text) return;
              setContextBubble((bubble) =>
                bubble && bubble.lineIndex === lineIndex
                  ? { ...bubble, text, loading: false, source: 'llm' }
                  : bubble
              );
            },
            undefined,
            { signal: controller.signal }
          );
          if (controller.signal.aborted || contextRequestKeyRef.current !== cacheKey) return;
          const text = cleanContextBubbleText(full) || localText;
          contextCacheRef.current.set(cacheKey, { title, text, source: 'llm' });
          setContextBubble((bubble) =>
            bubble && bubble.lineIndex === lineIndex
              ? { ...bubble, title, text, loading: false, source: 'llm' }
              : bubble
          );
          onLlmLogged?.();
        } catch {
          if (controller.signal.aborted || contextRequestKeyRef.current !== cacheKey) return;
          contextCacheRef.current.set(cacheKey, { title, text: localText, source: 'fallback' });
          setContextBubble((bubble) =>
            bubble && bubble.lineIndex === lineIndex
              ? { ...bubble, title, text: localText, loading: false, source: 'fallback' }
              : bubble
          );
        }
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
      onLineMentorClose,
      onLlmLogged,
    ]
  );

  const askContextBubble = useCallback(
    async (question: string) => {
      const active = contextBubble;
      if (!active || active.loading) return;
      const line = lines[active.lineIndex] ?? '';
      const assistantId = `ctx-a-${Date.now()}`;
      const nextMessages: ContextualAiBubbleMessage[] = [
        ...(active.messages ?? []),
        { id: `ctx-u-${Date.now()}`, sender: 'user', text: question },
        { id: assistantId, sender: 'assistant', text: '', loading: true },
      ];

      setContextBubble({ ...active, messages: nextMessages });

      contextAbortRef.current?.abort();
      const controller = new AbortController();
      contextAbortRef.current = controller;

      const prompt = `Mode reponse dans une petite bulle IDE.
Fichier: ${activeFile}
Ligne cible ${active.lineIndex + 1}: ${line.trim()}
Explication deja donnee: ${active.text}
Question de l'eleve: ${question}

Reponds en francais, sans markdown, en 3 phrases maximum. Reste ancre dans le code complet.`;

      try {
        const full = await fetchGeminiStream(
          '/api/gemini/explain',
          {
            code,
            error: '',
            level: didacticLevel,
            userQuestion: prompt,
            concept: `Question bulle ligne ${active.lineIndex + 1}`,
            conversationTurn: 3,
          },
          (delta) => {
            if (controller.signal.aborted) return;
            const text = cleanContextBubbleText(delta, 760);
            setContextBubble((bubble) =>
              bubble && bubble.lineIndex === active.lineIndex
                ? {
                    ...bubble,
                    messages: (bubble.messages ?? []).map((message) =>
                      message.id === assistantId
                        ? { ...message, text, loading: !text }
                        : message
                    ),
                  }
                : bubble
            );
          },
          undefined,
          { signal: controller.signal }
        );
        if (controller.signal.aborted) return;
        const text = cleanContextBubbleText(full, 760) || "Je n'ai pas assez de contexte pour repondre ici.";
        setContextBubble((bubble) =>
          bubble && bubble.lineIndex === active.lineIndex
            ? {
                ...bubble,
                messages: (bubble.messages ?? []).map((message) =>
                  message.id === assistantId ? { ...message, text, loading: false } : message
                ),
              }
            : bubble
        );
        onLlmLogged?.();
      } catch {
        if (controller.signal.aborted) return;
        setContextBubble((bubble) =>
          bubble && bubble.lineIndex === active.lineIndex
            ? {
                ...bubble,
                messages: (bubble.messages ?? []).map((message) =>
                  message.id === assistantId
                    ? {
                        ...message,
                        text: "Je n'arrive pas a joindre l'IA. Gardez la ligne sous les yeux et reposez la question dans le mentor si besoin.",
                        loading: false,
                      }
                    : message
                ),
              }
            : bubble
        );
      }
    },
    [activeFile, code, contextBubble, didacticLevel, lines, onLlmLogged]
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
    setLineMentorInitialQuestion(null);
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

  const handleTextareaClick = (e: React.MouseEvent<HTMLTextAreaElement>) => {
    const pos = e.currentTarget.selectionStart;
    const lineIndex = code.substring(0, pos).split('\n').length - 1;
    const line = lines[lineIndex] ?? '';

    if (missionHelp?.editTarget) {
      maybeSelectEditSpot(pos);
    }

    const mentorClick = e.ctrlKey || e.metaKey;

    if (
      didacticLevel === 3 &&
      mentorClick &&
      !missionHelp?.isOpen &&
      !flowTrace &&
      !wordBreakdown
    ) {
      if (lineMentorLine === lineIndex) {
        onLineMentorClose?.();
        setLineMentorInitialQuestion(null);
      } else {
        setGuidePopupOpen(false);
        setLineMentorInitialQuestion(null);
        onLineMentorOpen?.(lineIndex);
      }
      clearIdleIntent();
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

    if (start !== end && end - start >= 1) {
      clearIdleIntent();
      const rawSelection = code.substring(start, end);
      const startLine = lineFromOffset(code, start);
      const endLine = lineFromOffset(code, end);
      const wordKey = `${start}:${end}:${code.length}`;
      setActiveSelection({
        text: rawSelection,
        startLine,
        endLine,
      });

      if (wordKey === lastSelectionWordKey.current) {
        return;
      }
      lastSelectionWordKey.current = wordKey;

      setGuidePopupOpen(false);
      setLineMentorSelectionContext(null);
      onLineMentorClose?.();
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
      setActiveSelection(null);
      lastSelectionWordKey.current = '';
      setWordBreakdown(null);
    }
  };

  const handleLineDoubleClick = () => {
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

  const handleScroll = (e: React.UIEvent<HTMLTextAreaElement>) => {
    clearIdleIntent();
    setScrollTop(e.currentTarget.scrollTop);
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
  }, [
    flowTrace?.currentStep,
    flowTrace?.loading,
    flowTrace?.steps,
    wordBreakdown?.currentStep,
    wordBreakdown?.steps,
  ]);

  useEffect(() => {
    if (lineMentorLine == null || !textareaRef.current) return;
    const lineTop = lineMentorLine * 22;
    textareaRef.current.scrollTop = Math.max(0, lineTop - 66);
    setScrollTop(textareaRef.current.scrollTop);
  }, [lineMentorLine]);

  useEffect(() => {
    if (lineMentorLine == null) {
      setLineMentorSelectionContext(null);
      setLineMentorInitialQuestion(null);
    }
  }, [lineMentorLine]);

  useEffect(() => {
    if (missionHelp?.isOpen) setGuidePopupOpen(false);
  }, [missionHelp?.isOpen]);

  useEffect(() => {
    if (!contextModeActive) {
      closeContextBubble();
      return;
    }
    clearHoverHint();
    setGuidePopupOpen(false);
    setFlowTrace(null);
    setWordBreakdown(null);
    setLineMentorSelectionContext(null);
    setLineMentorInitialQuestion(null);
    onLineMentorClose?.();
  }, [clearHoverHint, closeContextBubble, contextModeActive, onLineMentorClose]);

  useEffect(() => {
    if (!missionHelp?.isOpen) return;
    onLineMentorClose?.();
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
  }, [missionHelp?.isOpen, missionHelp?.anchorLine, clearHoverHint, closeContextBubble, onLineMentorClose]);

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
  const lineMentorHighlight = lineMentorLine != null ? lineMentorLine : undefined;
  const missionEditTarget = missionHelp?.editTarget ?? null;
  const cursorLineIndex = code.substring(0, cursorPos).split('\n').length - 1;
  const actionLineIndex =
    hoveredLineIndex != null && isHintableLine(lines[hoveredLineIndex] ?? '')
      ? hoveredLineIndex
      : isHintableLine(lines[cursorLineIndex] ?? '')
        ? cursorLineIndex
        : null;
  const actionLineLabel = actionLineIndex != null ? `ligne ${actionLineIndex + 1}` : undefined;
  const actionSelectionLabel = activeSelection
    ? activeSelection.startLine === activeSelection.endLine
      ? `selection ligne ${activeSelection.startLine + 1}`
      : `selection lignes ${activeSelection.startLine + 1}-${activeSelection.endLine + 1}`
    : null;

  const openLineMentorWithQuestion = (lineIndex: number, question: string) => {
    clearIdleIntent();
    setGuidePopupOpen(false);
    closeContextBubble();
    setFlowTrace(null);
    setWordBreakdown(null);
    setLineMentorSelectionContext(null);
    setLineMentorInitialQuestion({
      key: Date.now(),
      lineIndex,
      question,
    });
    onLineMentorOpen?.(lineIndex);
  };

  const openActionLineMentor = () => {
    if (actionLineIndex == null) return;
    clearIdleIntent();
    setLineMentorInitialQuestion(null);
    setGuidePopupOpen(false);
    closeContextBubble();
    setFlowTrace(null);
    setWordBreakdown(null);
    setLineMentorSelectionContext(null);
    onLineMentorOpen?.(actionLineIndex);
  };

  const openActionFlow = () => {
    if (actionLineIndex == null) return;
    clearIdleIntent();
    setGuidePopupOpen(false);
    closeContextBubble();
    onLineMentorClose?.();
    openFlowTrace(actionLineIndex, { title: `Flux ligne ${actionLineIndex + 1}` });
  };

  const openSelectionQuestion = () => {
    if (!activeSelection) return;
    clearIdleIntent();
    setLineMentorInitialQuestion(null);
    onSelectionQuestion?.();
    setGuidePopupOpen(false);
    closeContextBubble();
    setFlowTrace(null);
    setWordBreakdown(null);
    setLineMentorSelectionContext(activeSelection);
    onLineMentorOpen?.(activeSelection.startLine);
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
          : lineMentorHighlight === i
            ? 'bg-purple-400/15 border-l-2 border-purple-500 pl-1 -ml-1 rounded-sm border-dashed'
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
    <div className="flex-1 flex flex-col min-h-0 bg-[#ffffff] m-4 rounded-xl border border-[#c2c6d5] shadow-sm overflow-hidden">
      {/* Tab bar header */}
      <div className="h-10 bg-[#f3f4f5] border-b border-[#c2c6d5] flex items-center justify-between px-3 flex-shrink-0">
        <div className="flex items-center gap-1.5 h-full pt-1.5">
          {/* Simulated operating controls */}
          <div className="flex gap-1.5 px-1 mr-2">
            <div className="w-3 h-3 rounded-full bg-[#ba1a1a] opacity-70"></div>
            <div className="w-3 h-3 rounded-full bg-[#cea700] opacity-70"></div>
            <div className="w-3 h-3 rounded-full bg-[#0058bd] opacity-70"></div>
          </div>

          {/* Active File Tab with visual anchor */}
          <div className="px-4 py-1.5 bg-[#ffffff] rounded-t-md border-t border-x border-[#c2c6d5] text-xs text-[#191c1d] flex items-center gap-1.5 font-sans relative top-[1px] font-semibold select-none">
            <span className="material-symbols-outlined text-[15px] text-[#0058bd]">
              {activeFile.endsWith('.csv') ? 'table_chart' : 'description'}
            </span>
            {activeFile}
          </div>
        </div>

        {/* Dynamic documentation bubble */}
        <div className="flex items-center gap-3">
          {code.trim() && (
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-sans flex items-center gap-1 text-emerald-600" title="Analyse locale instantanée (règles Python)">
                <span className="material-symbols-outlined text-[13px]">check_circle</span>
                Code analysé
              </span>
              {didacticLevel === 3 && (
                <span className="text-[10px] font-sans text-gray-500 hidden sm:flex items-center gap-1" title="Mode Mentor : Ctrl+clic sur une ligne (ou clic sur ligne vide)">
                  <span className="material-symbols-outlined text-[13px] text-purple-600">psychology</span>
                  Ctrl+clic = mentor
                </span>
              )}
              <span className="text-[10px] font-sans text-gray-500 hidden sm:flex items-center gap-1" title="Double-cliquez une ligne pour le flux pas-a-pas par IA">
                <span className="material-symbols-outlined text-[13px] text-[#0058bd]">ads_click</span>
                Double-clic = flux
              </span>
            </div>
          )}
        <DidacticGuidePopup
          open={guidePopupOpen}
          onOpenChange={(nextOpen) => {
            if (nextOpen) {
              setFlowTrace(null);
              setWordBreakdown(null);
              closeContextBubble();
              setLineMentorSelectionContext(null);
              onLineMentorClose?.();
              clearHoverHint();
            }
            setGuidePopupOpen(nextOpen);
          }}
        />
        </div>
      </div>

      <div className="flex flex-1 min-h-0 relative">
        {/* Interactive Textarea & Syntax Overlaid Visual Pane */}
        <div className="flex-1 flex overflow-auto relative font-mono text-sm leading-[22px] min-h-0 focus-within:ring-1 focus-within:ring-[#0058bd]/50">
          
          {/* Static Line numbering pane */}
          <div className="w-12 bg-[#ffffff] border-r border-[#e1e3e4] text-right py-4 pr-3 text-[#727785] font-mono select-none opacity-60 text-xs">
            {lines.map((_, i) => (
              <div key={i} className="min-h-[22px]">{i + 1}</div>
            ))}
          </div>

          {/* Code Typing Container */}
          <div
            ref={codeContainerRef}
            className="flex-1 relative min-h-full"
            onMouseMove={handleCodeMouseMove}
            onMouseLeave={handleCodeMouseLeave}
          >
            
            {/* Syntax background overlay */}
            <pre className="absolute inset-0 p-4 pl-6 text-[#191c1d] pointer-events-none select-none font-mono text-sm leading-[22px] overflow-auto whitespace-pre-wrap word-break break-all min-h-full">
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
              className="absolute inset-0 p-4 pl-6 bg-transparent text-transparent caret-gray-900 font-mono text-sm leading-[22px] resize-none focus:outline-none focus:ring-0 overflow-auto whitespace-pre rounded-none w-full min-h-full outline-none border-none select-text"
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
              lineMentorLine == null &&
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
                    openLineMentorWithQuestion(idleIntentBubble.lineIndex, question)
                  }
                  onTraceFlow={() => {
                    const line = idleIntentBubble.lineIndex;
                    clearIdleIntent();
                    openFlowTrace(line, { title: `Flux ligne ${line + 1}` });
                  }}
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

            {lineMentorLine != null && !missionHelp?.isOpen && (
              <LineMentorPanel
                key={`${lineMentorLine}:${lineMentorSelectionContext ? 'selection' : 'line'}:${lineMentorInitialQuestion?.key ?? 'manual'}`}
                lineIndex={lineMentorLine}
                scrollTop={scrollTop}
                activeCode={code}
                activeFile={activeFile}
                selectionContext={lineMentorSelectionContext}
                lastStdout={lastStdout}
                didacticLevel={didacticLevel}
                onClose={() => {
                  setLineMentorSelectionContext(null);
                  onLineMentorClose?.();
                }}
                onExchange={(user, assistant) =>
                  onLineMentorExchange?.(lineMentorLine, user, assistant)
                }
                onAcceptQuest={onLineMentorQuest}
                onHighlightCode={onLineMentorHighlight}
                onHighlightRun={onLineMentorHighlightRun}
                onApplySandbox={onLineMentorApplySandbox}
                onTaskVerified={onLineMentorTaskVerified}
                onLlmLogged={onLlmLogged}
                initialQuestion={
                  lineMentorInitialQuestion?.lineIndex === lineMentorLine
                    ? lineMentorInitialQuestion.question
                    : undefined
                }
              />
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
          activeFile={activeFile}
          levelLabel={getLevelLabel(didacticLevel)}
          lineLabel={actionLineLabel}
          selectionLabel={actionSelectionLabel}
          canUseLine={actionLineIndex != null}
          canUseSelection={Boolean(activeSelection)}
          contextModeActive={contextModeActive}
          onToggleContextMode={() => setContextModeActive((active) => !active)}
          onExplainLine={openActionLineMentor}
          onTraceFlow={openActionFlow}
          onAskSelection={openSelectionQuestion}
        />

      </div>
    </div>
  );
}
