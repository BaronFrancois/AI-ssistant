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
import { MissionHelpController } from '../hooks/useMissionHelp';
import { CoachAnnotation } from '../lib/coach/annotations';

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
}: EditorProps) {
  const code = files[activeFile] || '';
  const lines = code.split('\n');
  const codeScan = useMemo(() => (code.trim() ? localScanCode(code) : null), [code]);

  // Simple custom local state for helper popup instructions
  const [showDocsPopup, setShowDocsPopup] = useState(false);
  const [showCopilotMenu, setShowCopilotMenu] = useState(false);
  
  // Blank page state
  const [showBlankHelper, setShowBlankHelper] = useState(false);
  const [brainstormInput, setBrainstormInput] = useState('');
  const [isBrainstorming, setIsBrainstorming] = useState(false);

  const handleBrainstormSubmit = async () => {
    if (!brainstormInput.trim() || isBrainstorming) return;
    setIsBrainstorming(true);
    
    try {
      const res = await fetch('/api/gemini/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: "",
          error: "",
          level: didacticLevel,
          userQuestion: "Requête : " + brainstormInput + "\n\nRenvoie UNIQUEMENT un squelette en Python avec des commentaires (#) expliquant les grandes étapes de l'algorithme. Ne donne PAS le code fonctionnel. Garde ça très simple pour un débutant. Enleve les backticks du markdown de la reponse, réponds directement en python pur.",
          concept: "Architecture & Algorithmie"
        })
      });
      const data = await res.json();
      if (data.text) {
          const cleanText = data.text.replace(/```python/g, '').replace(/```/g, '');
          const formatted = cleanText.split('\n').map((l: string) => l.trim() !== '' && !l.startsWith('#') && !l.startsWith('"""') && !l.startsWith("'''") ? `# ${l}` : l).join('\n').trim();
          onCodeChange(`"""\nObjectif : ${brainstormInput}\n"""\n\n${formatted}\n\n# À vous de jouer ci-dessous !\n`);
          setShowBlankHelper(false);
          setBrainstormInput('');
      }
    } catch (e) {
      onCodeChange(`"""\nObjectif : ${brainstormInput}\n"""\n# Erreur de connexion avec l'AI mentor. Veuillez réessayer en local.\n`);
    } finally {
      setIsBrainstorming(false);
    }
  };
  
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
  } | null>(null);
  const flowAbortRef = useRef<AbortController | null>(null);
  const lastSelectionWordKey = useRef<string>('');
  const lastFlowOpenKey = useRef<string>('');
  const flowTraceRef = useRef(flowTrace);
  flowTraceRef.current = flowTrace;

  const clearHoverHint = useCallback(() => {
    if (hoverLlmTimer.current) clearTimeout(hoverLlmTimer.current);
    setHoverHint(null);
    lastHoverKey.current = '';
  }, []);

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
    [code, didacticLevel, clearHoverHint]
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
        clearHoverHint();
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
    [lines, didacticLevel, codeScan, clearHoverHint]
  );

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    onCodeChange(e.target.value);
    setCursorPos(e.target.selectionStart);
    if (textareaRef.current) setScrollTop(textareaRef.current.scrollTop);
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

    const mentorClick = e.ctrlKey || e.metaKey || line.trim() === '';

    if (
      didacticLevel === 3 &&
      mentorClick &&
      !missionHelp?.isOpen &&
      !flowTrace &&
      !wordBreakdown
    ) {
      if (lineMentorLine === lineIndex) {
        onLineMentorClose?.();
      } else {
        onLineMentorOpen?.(lineIndex);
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
      const rawSelection = code.substring(start, end);
      const startLine = lineFromOffset(code, start);
      const wordKey = `${start}:${end}:${code.length}`;

      if (wordKey === lastSelectionWordKey.current) {
        return;
      }
      lastSelectionWordKey.current = wordKey;

      setFlowTrace(null);
      lastFlowOpenKey.current = '';
      flowAbortRef.current?.abort();

      const steps = buildWordBreakdownSteps(rawSelection, didacticLevel, {
        surroundingLine: lines[startLine],
      });
      if (steps.length > 0) {
        setWordBreakdown({
          anchorLine: startLine,
          steps,
          currentStep: 0,
          snippet: selectionLabel(code, start, end),
        });
      }
    } else {
      lastSelectionWordKey.current = '';
      setWordBreakdown(null);
    }
  };

  const handleLineDoubleClick = () => {
    const lineIndex = code.substring(0, cursorPos).split('\n').length - 1;
    if (isHintableLine(lines[lineIndex] ?? '')) {
      setWordBreakdown(null);
      lastSelectionWordKey.current = '';
      openFlowTrace(lineIndex);
    }
  };

  const handleScroll = (e: React.UIEvent<HTMLTextAreaElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  };

  // Compute Learning Suggestion
  let learningHint = null;
  const textUpToCursor = code.substring(0, cursorPos);
  const currentLine = textUpToCursor.split('\n').pop() || '';
  
  if (currentLine.match(/^\s*def\s+$/)) {
    learningHint = {
       type: "declaration",
       hint: "nom_fonction(arguments):",
       desc: "Créez une fonction avec 'def'. N'oubliez pas les paramètres et les deux-points :"
    };
  } else if (currentLine.match(/^\s*for\s+$/)) {
    learningHint = {
       type: "loop",
       hint: "element in liste:",
       desc: "Boucle 'for' : itère sur chaque élément d'une collection."
    };
  } else if (currentLine.trim().endsWith('print(')) {
    learningHint = {
       type: "function",
       hint: "\"message\")",
       desc: "Affiche un message ou une variable. Fermez bien la parenthèse !"
    };
  } else if (currentLine.match(/^\s*if\s+$/)) {
    learningHint = {
       type: "condition",
       hint: "condition:",
       desc: "Structure conditionnelle. Terminez la condition par des deux-points :"
    };
  } else if (currentLine.match(/^\s*import\s+$/)) {
    learningHint = {
       type: "import",
       hint: "nom_module",
       desc: "Importe une bibliothèque. Ex: import pandas as pd"
    };
  } else if (currentLine.trim().endsWith('=')) {
    learningHint = {
       type: "assignment",
       hint: " valeur",
       desc: "Assignation : affecte une valeur ou le résultat d'une expression à une variable."
    };
  } else if (currentLine.match(/^\s*return\s+$/)) {
    learningHint = {
       type: "return",
       hint: "resultat",
       desc: "Stoppe la fonction et renvoie une valeur à l'appelant."
    };
  }
  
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
    if (!missionHelp?.isOpen) return;
    onLineMentorClose?.();
    setFlowTrace(null);
    setWordBreakdown(null);
    lastFlowOpenKey.current = '';
    lastSelectionWordKey.current = '';
    flowAbortRef.current?.abort();
    clearHoverHint();

    if (!textareaRef.current) return;
    const lineTop = missionHelp.anchorLine * 22;
    const nextScroll = Math.max(0, lineTop - 66);
    textareaRef.current.scrollTop = nextScroll;
    setScrollTop(nextScroll);
  }, [missionHelp?.isOpen, missionHelp?.anchorLine, clearHoverHint]);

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
      const lineClass =
        missionHelpLine === i
          ? 'bg-amber-400/20 border-l-2 border-amber-500 pl-1 -ml-1 rounded-sm'
          : lineMentorHighlight === i
            ? 'bg-purple-400/15 border-l-2 border-purple-500 pl-1 -ml-1 rounded-sm border-dashed'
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
              <span className="text-[10px] font-sans text-gray-500 hidden sm:flex items-center gap-1" title="Double-cliquez une ligne pour le flux pas-à-pas (Gemini)">
                <span className="material-symbols-outlined text-[13px] text-[#0058bd]">ads_click</span>
                Double-clic = flux
              </span>
            </div>
          )}
        <div className="relative">
          <button
            onClick={() => setShowDocsPopup(!showDocsPopup)}
            className="text-xs text-[#0058bd] flex items-center gap-1 hover:underline cursor-pointer py-1"
          >
            <span className="material-symbols-outlined text-[15px]">school</span>
            <span>Didactique guide</span>
          </button>
          
          {showDocsPopup && (
            <div className="absolute right-0 top-7 w-[260px] p-3 bg-white border border-[#c2c6d5] rounded-xl shadow-lg z-50 text-xs text-gray-700 font-sans">
              <h4 className="font-semibold text-gray-900 border-b pb-1 mb-1.5 flex items-center gap-1">
                <span className="material-symbols-outlined text-purple-700 text-sm">auto_awesome</span>
                Niveaux Didactiques IA
              </h4>
              <p className="leading-relaxed mb-1.5">
                Le tuteur adapte instantanément son niveau de flemme et ses réponses pour maximiser la rétention pédagogique.
              </p>
              <ul className="list-disc pl-4 space-y-1">
                <li><strong>Survol</strong> : résumé de la ligne (instantané).</li>
                <li><strong>Double-clic</strong> : flux d'exécution (IA Gemini).</li>
                <li><strong>Sélection</strong> : décryptage mot à mot (local).</li>
              </ul>
              <p className="mt-2 text-[10px] text-gray-500">Réglez le niveau dans le panneau « Apprentissage » à droite.</p>
            </div>
          )}
        </div>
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
            onMouseLeave={clearHoverHint}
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
              <div
                className="absolute z-50 max-w-[280px] tutorial-tooltip animate-fade-in"
                style={{
                  left: Math.min(hoverHint.x, (codeContainerRef.current?.clientWidth ?? 400) - 290),
                  top: hoverHint.y,
                }}
              >
                <div className="flex items-center gap-1.5 mb-1">
                  <span className="material-symbols-outlined text-[14px] text-purple-500">lightbulb</span>
                  <span className="text-[10px] font-bold text-purple-700 uppercase tracking-wide font-sans">
                    {getLevelLabel(didacticLevel)} · {hoverHint.token}
                  </span>
                </div>
                <p className="text-xs text-gray-700 leading-relaxed font-sans">{hoverHint.text}</p>
                <p className="text-[10px] text-[#0058bd] mt-2 pt-2 border-t border-purple-100 flex items-center gap-1 font-sans">
                  <span className="material-symbols-outlined text-[13px]">ads_click</span>
                  Double-cliquez pour le flux d'exécution
                </p>
                <p className="text-[10px] text-gray-500 mt-1 flex items-center gap-1 font-sans">
                  <span className="material-symbols-outlined text-[12px]">text_select_start</span>
                  Sélectionnez du texte pour le décrypter mot à mot
                </p>
              </div>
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
                globalFlow={wordBreakdown.snippet}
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
                key={lineMentorLine}
                lineIndex={lineMentorLine}
                scrollTop={scrollTop}
                activeCode={code}
                activeFile={activeFile}
                lastStdout={lastStdout}
                didacticLevel={didacticLevel}
                onClose={() => onLineMentorClose?.()}
                onExchange={(user, assistant) =>
                  onLineMentorExchange?.(lineMentorLine, user, assistant)
                }
                onAcceptQuest={onLineMentorQuest}
                onHighlightCode={onLineMentorHighlight}
                onHighlightRun={onLineMentorHighlightRun}
                onApplySandbox={onLineMentorApplySandbox}
                onTaskVerified={onLineMentorTaskVerified}
                onLlmLogged={onLlmLogged}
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
              <div className="absolute top-10 right-10 z-40">
                {!showBlankHelper ? (
                  <button 
                    onClick={() => setShowBlankHelper(true)}
                    className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 border border-indigo-500 text-white rounded-full shadow-lg hover:shadow-indigo-500/30 transition-all hover:-translate-y-0.5 group animate-fade-in cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-lg animate-pulse group-hover:animate-none">psychology</span>
                    <span className="text-sm font-semibold whitespace-nowrap">Besoin d'aide pour démarrer ?</span>
                  </button>
                ) : (
                  <div className="bg-white border border-[#c2c6d5] shadow-2xl rounded-xl p-5 w-96 animate-fade-in origin-top-right">
                    <div className="flex justify-between items-center mb-3">
                      <h3 className="font-bold text-[#191c1d] flex items-center gap-2">
                        <span className="material-symbols-outlined text-[#0058bd]">psychology</span>
                        Syndrome page blanche ?
                      </h3>
                      <button onClick={() => setShowBlankHelper(false)} className="text-gray-400 hover:text-gray-700 cursor-pointer border-none bg-transparent flex items-center p-0">
                        <span className="material-symbols-outlined text-sm">close</span>
                      </button>
                    </div>
                    <p className="text-[11px] text-[#424753] mb-4 leading-relaxed font-sans whitespace-normal break-words">
                      Décrivez ce que vous souhaitez accomplir. Votre AIssistant générera un <strong>squelette architectural en commentaires</strong> pour vous guider pas à pas, sans écrire le code à votre place !
                    </p>
                    <div className="flex flex-col gap-2 relative">
                      <textarea
                        value={brainstormInput}
                        onChange={(e) => setBrainstormInput(e.target.value)}
                        disabled={isBrainstorming}
                        placeholder="Ex: Je veux lire un fichier CSV, filtrer les colonnes et afficher une moyenne..."
                        className="w-full text-sm p-3 bg-[#f3f4f5] border border-[#c2c6d5] rounded-lg focus:outline-[#0058bd] focus:bg-white resize-none h-24 text-[#191c1d] font-sans"
                      />
                      <button
                        onClick={handleBrainstormSubmit}
                        disabled={isBrainstorming || !brainstormInput.trim()}
                        className="w-full bg-[#0058bd] hover:bg-blue-700 disabled:bg-gray-400 text-white font-semibold text-sm py-2.5 rounded-lg flex items-center justify-center gap-2 transition cursor-pointer border-none"
                      >
                        {isBrainstorming ? (
                          <>
                            <span className="material-symbols-outlined animate-spin text-sm">autorenew</span>
                            Réflexion en cours...
                          </>
                        ) : (
                          <>
                            <span className="material-symbols-outlined text-sm">account_tree</span>
                            Générer l'architecture
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Floating Copilot Interaction Menu */}
        <div className="absolute right-6 bottom-6 flex flex-col gap-2 z-20">
          
          {showCopilotMenu && (
            <div className="bg-[#1e1e1e] border border-[#3e3e42] shadow-2xl rounded-xl p-3 flex flex-col gap-2 w-72 mb-2 animate-fade-in origin-bottom-right">
              <div className="flex justify-between items-center border-b border-[#3e3e42] pb-2 mb-1">
                <span className="font-semibold text-gray-200 text-xs flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[14px] text-indigo-400">auto_awesome</span>
                  AIssistant Actions
                </span>
                <button onClick={() => setShowCopilotMenu(false)} className="text-gray-500 hover:text-white cursor-pointer p-0.5 rounded transition-colors bg-transparent border-none">
                  <span className="material-symbols-outlined text-[14px]">close</span>
                </button>
              </div>
              <p className="text-[11px] text-gray-400 mb-2 leading-relaxed">
                Appliquez un refactoring ou demandez une explication sur <strong>{activeFile}</strong> (niveau {getLevelLabel(didacticLevel)}).
              </p>
              <div className="flex flex-col gap-1.5">
                <button className="flex items-start gap-2 p-2 hover:bg-[#2d2d30] rounded-lg text-left transition-colors cursor-pointer border border-transparent hover:border-[#4d4d50] bg-transparent text-gray-200">
                  <span className="material-symbols-outlined text-[16px] text-emerald-400 mt-0.5">help_center</span>
                  <div>
                    <div className="text-xs font-semibold">Expliquer le code</div>
                    <div className="text-[10px] text-gray-500">Ajoute des commentaires didactiques</div>
                  </div>
                </button>
                <button className="flex items-start gap-2 p-2 hover:bg-[#2d2d30] rounded-lg text-left transition-colors cursor-pointer border border-transparent hover:border-[#4d4d50] bg-transparent text-gray-200">
                  <span className="material-symbols-outlined text-[16px] text-blue-400 mt-0.5">build</span>
                  <div>
                    <div className="text-xs font-semibold">Trouver les bugs potentiels</div>
                    <div className="text-[10px] text-gray-500">Audit et suggestions de corrections</div>
                  </div>
                </button>
                <button className="flex items-start gap-2 p-2 hover:bg-[#2d2d30] rounded-lg text-left transition-colors cursor-pointer border border-transparent hover:border-[#4d4d50] bg-transparent text-gray-200">
                  <span className="material-symbols-outlined text-[16px] text-purple-400 mt-0.5">code_blocks</span>
                  <div>
                    <div className="text-xs font-semibold">Optimiser l'architecture</div>
                    <div className="text-[10px] text-gray-500">Améliore la lisibilité et la performance</div>
                  </div>
                </button>
              </div>
            </div>
          )}

          <div className="group flex justify-end relative">
            {!showCopilotMenu && (
              <div className="bg-[#1e1e1e] border border-[#3e3e42] shadow-xl rounded-lg p-2.5 flex invisible opacity-0 group-hover:visible group-hover:opacity-100 transition-all absolute bottom-3 right-14 w-48 text-[11px] text-gray-300 pointer-events-none whitespace-normal text-center">
                Interagir avec le fichier
              </div>
            )}
            <button
              title="Copilot Actions"
              onClick={() => setShowCopilotMenu(!showCopilotMenu)}
              className={`w-11 h-11 rounded-full shadow-lg flex items-center justify-center text-white cursor-pointer transition-transform hover:scale-105 active:scale-95 ml-auto relative border ${showCopilotMenu ? 'bg-indigo-700 border-indigo-400' : 'bg-indigo-600 hover:bg-indigo-500 border-indigo-400/50'}`}
            >
              <span className="material-symbols-outlined text-[20px]">
                {showCopilotMenu ? 'close' : 'auto_awesome'}
              </span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
