import React, { useEffect, useState } from 'react';
import { runSandboxSnippet, suggestSandboxSnippet } from '../lib/mentorSandbox';

interface MentorCodeSandboxProps {
  mainCode: string;
  /** Ligne cible 0-based (mentor ligne) */
  lineIndex?: number;
  surface?: 'light' | 'dark';
  suggestedSnippet?: string;
  onApply?: (snippet: string) => void;
  disabled?: boolean;
}

export default function MentorCodeSandbox({
  mainCode,
  lineIndex,
  surface = 'dark',
  suggestedSnippet,
  onApply,
  disabled = false,
}: MentorCodeSandboxProps) {
  const [open, setOpen] = useState(false);
  const [snippet, setSnippet] = useState('');
  const [testOut, setTestOut] = useState<string | null>(null);
  const [testErr, setTestErr] = useState<string | null>(null);
  const [applied, setApplied] = useState(false);

  useEffect(() => {
    if (!suggestedSnippet) return;
    setSnippet(suggestedSnippet);
    setOpen(true);
  }, [suggestedSnippet]);

  useEffect(() => {
    if (open && !snippet.trim() && !suggestedSnippet) {
      setSnippet(suggestSandboxSnippet(mainCode, lineIndex));
    }
  }, [open, mainCode, lineIndex, suggestedSnippet, snippet]);

  const [testing, setTesting] = useState(false);

  const runTest = async () => {
    if (!snippet.trim() || testing) return;
    setTesting(true);
    setApplied(false);
    try {
      const res = await runSandboxSnippet(mainCode, snippet);
      setTestOut(res.stdout.join('\n') || null);
      setTestErr(res.stderr.join('\n') || null);
    } finally {
      setTesting(false);
    }
  };

  const applyToEditor = () => {
    if (!snippet.trim() || !onApply) return;
    onApply(snippet);
    setApplied(true);
    setTestOut(null);
    setTestErr(null);
  };

  const isLight = surface === 'light';
  const panelClass = isLight
    ? 'mentor-sandbox mentor-sandbox--light'
    : 'mentor-sandbox mentor-sandbox--dark';

  return (
    <div className={`${panelClass} flex-shrink-0`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className="mentor-sandbox__toggle w-full text-left"
        aria-expanded={open}
      >
        <span className="material-symbols-outlined text-[15px]">edit_note</span>
        <span className="mentor-sandbox__toggle-text">
          {open ? 'Masquer le bac à sable' : 'Essayer du code ici (sans toucher l\'éditeur)'}
        </span>
        <span className="material-symbols-outlined text-[16px] ml-auto">
          {open ? 'expand_less' : 'expand_more'}
        </span>
      </button>

      {open && (
        <div className="mentor-sandbox__body">
          <p className="mentor-sandbox__hint">
            Tapez une ligne ou un petit bout de code, testez-le ici, puis copiez-le dans l'éditeur
            quand vous êtes prêt.
          </p>
          <textarea
            value={snippet}
            onChange={(e) => {
              setSnippet(e.target.value);
              setApplied(false);
            }}
            disabled={disabled}
            spellCheck={false}
            rows={3}
            placeholder={'dire_bonjour("Alice")'}
            className="mentor-sandbox__input font-mono"
          />
          <div className="mentor-sandbox__actions">
            <button
              type="button"
              disabled={disabled || testing || !snippet.trim()}
              onClick={runTest}
              className="ui-skeuo-btn ui-skeuo-btn--sm ui-skeuo-btn--ghost"
            >
              <span className="material-symbols-outlined text-[14px]">play_circle</span>
              {testing ? 'Exécution…' : 'Tester ici'}
            </button>
            {onApply && (
              <button
                type="button"
                disabled={disabled || !snippet.trim()}
                onClick={applyToEditor}
                className="ui-skeuo-btn ui-skeuo-btn--sm ui-skeuo-btn--success"
              >
                <span className="material-symbols-outlined text-[14px]">content_paste_go</span>
                Mettre dans l'éditeur
              </button>
            )}
          </div>
          {testOut && (
            <pre className="mentor-sandbox__output mentor-sandbox__output--ok">{testOut}</pre>
          )}
          {testErr && (
            <pre className="mentor-sandbox__output mentor-sandbox__output--err">{testErr}</pre>
          )}
          {applied && (
            <p className="mentor-sandbox__applied">
              Copié dans l'éditeur — vous pouvez encore ajuster ou lancer Run Script.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
