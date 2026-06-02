import React, { useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';

interface RunScriptHighlightProps {
  active: boolean;
  hint?: string;
  onRun?: () => void;
}

/** Encadre tous les boutons Run (barre + terminal) quand l'élève doit exécuter le script. */
export default function RunScriptHighlight({
  active,
  hint = 'Cliquez ici pour lancer le script',
  onRun,
}: RunScriptHighlightProps) {
  const [rects, setRects] = useState<DOMRect[]>([]);
  const [primaryRect, setPrimaryRect] = useState<DOMRect | null>(null);

  useLayoutEffect(() => {
    if (!active) {
      setRects([]);
      setPrimaryRect(null);
      return;
    }

    const update = () => {
      const nodes = document.querySelectorAll('[data-coach-target="run-script"]');
      const next: DOMRect[] = [];
      nodes.forEach((el) => next.push(el.getBoundingClientRect()));
      setRects(next);
      setPrimaryRect(next[0] ?? null);
    };

    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    const timer = window.setInterval(update, 400);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
      window.clearInterval(timer);
    };
  }, [active]);

  if (!active || rects.length === 0) return null;

  const pad = 5;

  return createPortal(
    <div className="coach-overlay-root" aria-live="polite">
      {rects.map((rect, i) => (
        <div
          key={i}
          className="coach-ui-ring coach-ui-ring--run"
          style={{
            top: rect.top - pad,
            left: rect.left - pad,
            width: rect.width + pad * 2,
            height: rect.height + pad * 2,
          }}
        />
      ))}
      {primaryRect && (
        <button
          type="button"
          className="coach-ui-callout coach-ui-callout--run"
          style={{
            top: primaryRect.bottom + 8,
            left: Math.max(8, Math.min(primaryRect.left, window.innerWidth - 280)),
          }}
          onClick={() => onRun?.()}
        >
          <span className="material-symbols-outlined text-[14px]">play_arrow</span>
          <span>
            <strong>Run Script</strong>
            <span className="coach-ui-callout-hint">{hint}</span>
          </span>
        </button>
      )}
    </div>,
    document.body
  );
}
