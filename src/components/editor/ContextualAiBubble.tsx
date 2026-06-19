import React, { useState } from 'react';

export interface ContextualAiBubbleMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  loading?: boolean;
}

export interface ContextualAiBubbleData {
  x: number;
  y: number;
  lineIndex: number;
  title: string;
  text: string;
  loading?: boolean;
  source?: 'local' | 'llm' | 'fallback';
  messages?: ContextualAiBubbleMessage[];
}

interface ContextualAiBubbleProps {
  bubble: ContextualAiBubbleData;
  containerWidth: number;
  onClose: () => void;
  onAsk: (question: string) => void;
}

export default function ContextualAiBubble({
  bubble,
  containerWidth,
  onClose,
  onAsk,
}: ContextualAiBubbleProps) {
  const [question, setQuestion] = useState('');
  const left = Math.max(8, Math.min(bubble.x, containerWidth - 330));

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || bubble.loading) return;
    setQuestion('');
    onAsk(trimmed);
  };

  return (
    <div
      className="context-ai-bubble animate-fade-in"
      style={{ left, top: bubble.y }}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <div className="context-ai-bubble__header">
        <div className="min-w-0">
          <div className="context-ai-bubble__kicker">
            <span className="material-symbols-outlined text-[13px]">auto_awesome</span>
            Indice local - ligne {bubble.lineIndex + 1}
          </div>
          <h4>{bubble.title}</h4>
        </div>
        <button type="button" onClick={onClose} aria-label="Fermer la bulle IA">
          <span className="material-symbols-outlined text-[15px]">close</span>
        </button>
      </div>

      <div className="context-ai-bubble__body">
        {bubble.loading ? (
          <p className="context-ai-bubble__loading">
            <span className="material-symbols-outlined text-[14px] animate-spin">autorenew</span>
            Je lis la ligne dans le fichier.
          </p>
        ) : (
          <p>{bubble.text}</p>
        )}

        {bubble.messages?.map((message) => (
          <div
            key={message.id}
            className={`context-ai-bubble__message ${
              message.sender === 'user'
                ? 'context-ai-bubble__message--user'
                : 'context-ai-bubble__message--assistant'
            }`}
          >
            {message.loading ? (
              <span className="inline-flex items-center gap-1">
                <span className="material-symbols-outlined text-[13px] animate-spin">autorenew</span>
                Analyse...
              </span>
            ) : (
              message.text
            )}
          </div>
        ))}
      </div>

      <form className="context-ai-bubble__form" onSubmit={submit}>
        <input
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          disabled={bubble.loading}
          placeholder="Demander au mentor..."
        />
        <button type="submit" disabled={bubble.loading || !question.trim()} aria-label="Envoyer">
          <span className="material-symbols-outlined text-[15px]">send</span>
        </button>
      </form>
    </div>
  );
}
