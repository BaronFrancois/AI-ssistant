import React, { useEffect, useRef, useState } from 'react';
import { DidacticLevel } from '../types';
import { LINE_HEIGHT, PADDING_TOP } from './FlowTracePanel';
import { fetchGeminiStream } from '../lib/geminiStream';
import {
  MentorChoice,
  MentorQuestAction,
  choiceReplyText,
  enrichAssistantMessage,
  parseMentorMessage,
  stripStreamingMentorText,
} from '../lib/mentorActions';
import MentorMessageExtras from './MentorMessageExtras';
import MentorCodeSandbox from './MentorCodeSandbox';
import { getMentorPresenceLine } from '../lib/mentorPresence';

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  choices?: MentorChoice[];
  actions?: MentorQuestAction[];
  allowShortGreeting?: boolean;
  parsed?: boolean;
}

import {
  buildLineMentorFallback,
  isStaleLineMentorFallback,
  resolveIntentFromReply,
} from '../lib/lineMentorFallback';
import { verifyMentorTask, TaskVerificationResult } from '../lib/curriculum/taskVerification';

const VERIFIABLE_INTENTS = new Set(['alice', 'au-revoir', 'variable', 'print']);

interface LineMentorPanelProps {
  lineIndex: number;
  scrollTop: number;
  activeCode: string;
  activeFile: string;
  selectionContext?: {
    text: string;
    startLine: number;
    endLine: number;
  } | null;
  lastStdout: string;
  didacticLevel: DidacticLevel;
  onClose: () => void;
  onExchange?: (userText: string, assistantText: string) => void;
  onAcceptQuest?: (label: string, task: string, intent?: string) => void;
  onHighlightCode?: (lineIndex: number, highlightText: string) => void;
  onHighlightRun?: () => void;
  onApplySandbox?: (snippet: string) => void;
  onTaskVerified?: (result: TaskVerificationResult) => void;
  onLlmLogged?: () => void;
  initialQuestion?: string;
}

interface PanelPosition {
  top: number;
  left: number;
}

function buildLineContext(
  code: string,
  lineIndex: number,
  activeFile: string,
  selectionContext?: LineMentorPanelProps['selectionContext']
): string {
  const lines = code.split('\n');
  const current = lines[lineIndex] ?? '';
  const isEmpty = !current.trim();
  const before = lines.slice(Math.max(0, lineIndex - 3), lineIndex).join('\n');
  const after = lines.slice(lineIndex + 1, lineIndex + 4).join('\n');
  const focus = isEmpty
    ? `>>> LIGNE VIDE ${lineIndex + 1} <<<`
    : `>>> LIGNE ${lineIndex + 1} : ${current.trim()} <<<`;
  const selectedBlock = selectionContext?.text?.trim()
    ? `
Passage selectionne par l'eleve (lignes ${selectionContext.startLine + 1}-${selectionContext.endLine + 1}) :
\`\`\`python
${selectionContext.text.trim()}
\`\`\`
Priorite : repondre a la question de l'eleve sur ce passage. Si sa demande est floue, demande une precision courte au lieu d'imposer une option.`
    : '';

  return `Mode mentor - ligne cliquee (ligne ${lineIndex + 1} de ${activeFile}).${selectedBlock}
Contexte AVANT :
${before || '(debut du fichier)'}
${focus}
Contexte APRES :
${after || '(fin du fichier)'}

Reponds de facon concise. Commence par la demande exacte de l'eleve.
Ne propose des pistes cliquables que si elles prolongent vraiment sa demande, jamais comme menu obligatoire.
Si tu proposes des pistes, limite a 2 et utilise le format :
1. **Titre (L'option "Nom")** : description.
Guide l'eleve sans ecrire le code a sa place (sauf un fragment d'une ligne si vraiment bloque).`;
}

export default function LineMentorPanel({
  lineIndex,
  scrollTop,
  activeCode,
  activeFile,
  selectionContext,
  lastStdout,
  didacticLevel,
  onClose,
  onExchange,
  onAcceptQuest,
  onHighlightCode,
  onHighlightRun,
  onApplySandbox,
  onTaskVerified,
  onLlmLogged,
  initialQuestion,
}: LineMentorPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [presenceLine, setPresenceLine] = useState('');
  const [pos, setPos] = useState<PanelPosition | null>(null);
  const [dragging, setDragging] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const openedRef = useRef(false);
  const dragRef = useRef<{ startX: number; startY: number; origLeft: number; origTop: number } | null>(
    null
  );
  const [sandboxSnippet, setSandboxSnippet] = useState<string | undefined>();

  const defaultTop = Math.max(PADDING_TOP, lineIndex * LINE_HEIGHT + PADDING_TOP - scrollTop);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const askMentor = async (userText: string, isOpening = false, conversationTurn?: number) => {
    const turn = conversationTurn ?? (isOpening ? 0 : 1);
    const allowShortGreeting = false;
    const msgId = `a-${Date.now()}`;

    const mergeTaskVerification = (reply: string, userReply?: string): string => {
      const intent = userReply ? resolveIntentFromReply(userReply) : null;
      if (!intent || !VERIFIABLE_INTENTS.has(intent)) return reply;
      const check = verifyMentorTask(intent, activeCode, lastStdout);
      if (!check.message) return reply;
      if (check.editTarget && !check.passed) {
        onHighlightCode?.(check.editTarget.lineIndex, check.editTarget.highlightText);
      }
      if (check.needsRun && !check.passed) {
        onHighlightRun?.();
      }
      onTaskVerified?.(check);
      return `${reply}\n\n---\n${check.message}`;
    };

    const applyReply = (raw: string, userReply?: string) => {
      const merged = mergeTaskVerification(raw, userReply);
      const parsed = parseMentorMessage(merged, { allowShortGreeting });
      setMessages((m) =>
        m.map((msg) =>
          msg.id === msgId
            ? {
                ...msg,
                text: parsed.body,
                choices: parsed.choices,
                actions: parsed.actions,
                allowShortGreeting,
                parsed: true,
              }
            : msg
        )
      );
      return parsed.body;
    };

    setLoading(true);
    setMessages((m) => [...m, { id: msgId, sender: 'assistant', text: '' }]);

    const userQuestion = isOpening
      ? buildLineContext(activeCode, lineIndex, activeFile, selectionContext)
      : `${buildLineContext(activeCode, lineIndex, activeFile, selectionContext)}\n\nRéponse de l'élève : ${userText}`;

    setPresenceLine(
      getMentorPresenceLine({
        code: activeCode,
        question: userText,
        concept: `Ligne ${lineIndex + 1}`,
        mode: 'line',
      })
    );

    const localFallback = buildLineMentorFallback(
      activeCode,
      lineIndex,
      isOpening ? undefined : userText
    );
    if (isOpening) {
      if (selectionContext?.text?.trim()) {
        applyReply(
          "J'ai attache ce passage a la discussion. Posez votre question librement : je peux expliquer le flux, un mot-cle, une erreur possible ou le role de ce morceau dans le fichier."
        );
        setLoading(false);
        return;
      }
      applyReply(localFallback);
    }

    try {
      const full = await fetchGeminiStream(
        '/api/gemini/explain',
        {
          code: activeCode,
          error: '',
          level: didacticLevel,
          userQuestion,
          concept: `Ligne ${lineIndex + 1}`,
          conversationTurn: turn,
        },
        (delta) => {
          if (delta) setPresenceLine('');
          setMessages((m) =>
            m.map((msg) =>
              msg.id === msgId ? { ...msg, text: stripStreamingMentorText(delta) } : msg
            )
          );
        }
      );
      const reply =
        full && !isStaleLineMentorFallback(full) ? full : localFallback;
      const body = applyReply(reply, userText);
      if (!isOpening) onExchange?.(userText, body);
    } catch {
      const body = applyReply(localFallback, userText);
      if (!isOpening) onExchange?.(userText, body);
    } finally {
      setLoading(false);
      setPresenceLine('');
      onLlmLogged?.();
    }
  };

  useEffect(() => {
    if (openedRef.current) return;
    openedRef.current = true;
    const firstQuestion = initialQuestion?.trim();
    if (firstQuestion) {
      setMessages([{ id: `u-${Date.now()}`, sender: 'user', text: firstQuestion }]);
      askMentor(firstQuestion, false, 1);
      return;
    }
    askMentor('', true);
  }, [lineIndex]);

  const resolvePanelLeft = (): number => {
    const panel = panelRef.current;
    const container = panel?.offsetParent as HTMLElement | null;
    if (!panel || !container) return 8;
    const containerW = container.clientWidth;
    return Math.max(8, containerW - panel.offsetWidth - 8);
  };

  const handleDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;

    const panel = panelRef.current;
    const container = panel?.offsetParent as HTMLElement | null;
    if (!panel || !container) return;

    const containerRect = container.getBoundingClientRect();
    const panelRect = panel.getBoundingClientRect();
    const currentTop = pos?.top ?? defaultTop;
    const currentLeft = pos?.left ?? panelRect.left - containerRect.left;

    if (!pos) setPos({ top: currentTop, left: currentLeft });

    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origLeft: currentLeft,
      origTop: currentTop,
    };
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current || !panelRef.current) return;
    const container = panelRef.current.offsetParent as HTMLElement;
    const maxLeft = container.clientWidth - panelRef.current.offsetWidth - 8;
    const maxTop = container.clientHeight - panelRef.current.offsetHeight - 8;

    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;

    setPos({
      left: Math.min(maxLeft, Math.max(8, dragRef.current.origLeft + dx)),
      top: Math.min(maxTop, Math.max(8, dragRef.current.origTop + dy)),
    });
  };

  const handleDragEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current = null;
    setDragging(false);
    e.currentTarget.releasePointerCapture(e.pointerId);
  };

  const pickChoice = async (choice: MentorChoice) => {
    if (loading) return;
    const reply = choiceReplyText(choice);
    const intent = resolveIntentFromReply(reply) ?? undefined;
    onAcceptQuest?.(choice.label, choice.description, intent);
    if (intent === 'alice') {
      setSandboxSnippet('dire_bonjour("Alice")');
    } else if (intent === 'au-revoir') {
      setSandboxSnippet('dire_au_revoir("Développeur")');
    } else if (intent === 'print') {
      setSandboxSnippet('print("Fin du script")');
    }
    setMessages((m) => [...m, { id: `u-${Date.now()}`, sender: 'user', text: reply }]);
    await askMentor(reply, false, messages.filter((m) => m.sender === 'user').length + 1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;
    const text = input.trim();
    setMessages((m) => [...m, { id: `u-${Date.now()}`, sender: 'user', text }]);
    setInput('');
    await askMentor(text, false, messages.filter((m) => m.sender === 'user').length + 1);
  };

  const panelTop = pos?.top ?? defaultTop;
  const panelLeft = pos?.left ?? resolvePanelLeft();

  return (
    <div
      ref={panelRef}
      className={`absolute z-[68] w-[min(380px,calc(100%-24px))] line-mentor-panel ui-surface--light animate-fade-in pointer-events-auto font-sans flex flex-col ${
        dragging ? 'line-mentor-panel--dragging' : ''
      }`}
      style={{
        top: panelTop,
        left: pos ? panelLeft : undefined,
        right: pos ? undefined : 8,
        maxHeight: `min(340px, calc(100% - ${panelTop}px - 12px))`,
        minHeight: 220,
      }}
    >
      <div
        className="line-mentor-panel__header flex items-center justify-between gap-2 mb-2 pb-2 border-b border-purple-200/70 flex-shrink-0"
        onPointerDown={handleDragStart}
        onPointerMove={handleDragMove}
        onPointerUp={handleDragEnd}
        onPointerCancel={handleDragEnd}
      >
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <span className="material-symbols-outlined text-purple-400 text-[16px] flex-shrink-0 cursor-grab">
            drag_indicator
          </span>
          <span className="material-symbols-outlined text-purple-600 text-[20px] flex-shrink-0">psychology</span>
          <div className="min-w-0">
            <span className="text-sm font-bold text-purple-900 block">
              {selectionContext?.text ? 'Mentor - selection' : `Mentor - ligne ${lineIndex + 1}`}
            </span>
            <span className="text-[10px] text-purple-600">
              {selectionContext?.text
                ? `Lignes ${selectionContext.startLine + 1}-${selectionContext.endLine + 1} attachees`
                : "Glissez l'en-tete pour deplacer"}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-gray-400 hover:text-gray-700 bg-transparent border-none cursor-pointer p-0 flex-shrink-0"
        >
          <span className="material-symbols-outlined text-[18px]">close</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto flex flex-col gap-2 min-h-[120px] max-h-[min(260px,38vh)] mb-3 px-0.5">
        {messages.map((msg, idx) => {
          const isLastAssistant =
            msg.sender === 'assistant' &&
            !messages.slice(idx + 1).some((m) => m.sender === 'assistant');
          const isStreaming = loading && isLastAssistant && !msg.parsed;
          const enriched =
            msg.sender === 'assistant' && !isStreaming ? enrichAssistantMessage(msg) : msg;
          const displayText =
            isStreaming && msg.sender === 'assistant'
              ? stripStreamingMentorText(msg.text)
              : enriched.text;
          const displayChoices = isStreaming ? undefined : enriched.choices;
          const displayActions = isStreaming ? undefined : enriched.actions;
          return (
            <div
              key={msg.id}
              className={`flex flex-col gap-1 ${enriched.sender === 'user' ? 'self-end items-end' : 'self-start items-start'}`}
            >
              <div
                className={`text-xs leading-relaxed px-2.5 py-2 rounded-lg whitespace-pre-wrap ${
                  enriched.sender === 'user'
                    ? 'bg-purple-100 text-purple-900 max-w-[92%]'
                    : 'bg-white/80 text-gray-800 border border-purple-100 max-w-[95%]'
                }`}
              >
                {displayText}
              </div>
              {enriched.sender === 'assistant' && (
                <MentorMessageExtras
                  choices={displayChoices}
                  actions={displayActions}
                  interactive={isLastAssistant && !loading && !isStreaming}
                  surface="light"
                  onChoice={pickChoice}
                  onQuest={(label, task) => {
                    onAcceptQuest?.(label, task);
                    if (!loading) {
                      setMessages((m) => [...m, { id: `u-${Date.now()}`, sender: 'user', text: label }]);
                      askMentor(label, false, messages.filter((m) => m.sender === 'user').length + 1);
                    }
                  }}
                />
              )}
            </div>
          );
        })}
        {loading && !messages.some((m) => m.sender === 'assistant' && m.text) && (
          <div className="text-[11px] text-purple-600 flex items-center gap-1">
            <span className="material-symbols-outlined text-sm animate-spin">autorenew</span>
            {presenceLine || 'Je regarde cette ligne dans son contexte.'}
          </div>
        )}
        <div ref={endRef} />
      </div>

      <MentorCodeSandbox
        mainCode={activeCode}
        lineIndex={lineIndex}
        surface="light"
        suggestedSnippet={sandboxSnippet}
        onApply={onApplySandbox}
        disabled={loading}
      />

      <form onSubmit={handleSubmit} className="flex gap-1.5 flex-shrink-0 mt-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={loading}
          autoFocus
          placeholder={selectionContext?.text ? 'Votre question sur ce passage...' : 'Votre idee pour cette ligne...'}
          className="flex-1 text-xs bg-white border border-purple-200 rounded-lg px-2.5 py-2 focus:outline-none focus:border-purple-500"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="ui-skeuo-btn px-2.5 py-2"
        >
          <span className="material-symbols-outlined text-[18px]">send</span>
        </button>
      </form>
    </div>
  );
}
