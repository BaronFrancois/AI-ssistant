import React, { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

interface RunScriptHighlightProps {
  active: boolean;
  hint?: string;
  onRun?: () => void;
}

/**
 * Encadre les boutons Run (barre + terminal) d'une animation legere quand
 * l'eleve doit executer le script. Des que le pointeur survole le bouton, le
 * halo et la bulle s'effacent en douceur : presence non intrusive.
 */
export default function RunScriptHighlight({
  active,
  hint = 'Cliquez ici pour lancer le script',
  onRun,
}: RunScriptHighlightProps) {
  const [rects, setRects] = useState<DOMRect[]>([]);
  const [primaryRect, setPrimaryRect] = useState<DOMRect | null>(null);
  const [hovered, setHovered] = useState(false);
  const nodesRef = useRef<Element[]>([]);

  useLayoutEffect(() => {
    if (!active) {
      setRects([]);
      setPrimaryRect(null);
      setHovered(false);
      return;
    }

    const onEnter = () => setHovered(true);
    const onLeave = () => setHovered(false);

    const bind = (nodes: Element[]) =>
      nodes.forEach((el) => {
        el.addEventListener('pointerenter', onEnter);
        el.addEventListener('pointerleave', onLeave);
      });
    const unbind = (nodes: Element[]) =>
      nodes.forEach((el) => {
        el.removeEventListener('pointerenter', onEnter);
        el.removeEventListener('pointerleave', onLeave);
      });

    const update = () => {
      const nodes = Array.from(document.querySelectorAll('[data-coach-target="run-script"]'));
      const changed =
        nodes.length !== nodesRef.current.length ||
        nodes.some((n, i) => n !== nodesRef.current[i]);
      if (changed) {
        unbind(nodesRef.current);
        nodesRef.current = nodes;
        bind(nodes);
      }
      const next: DOMRect[] = nodes.map((el) => el.getBoundingClientRect());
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
      unbind(nodesRef.current);
      nodesRef.current = [];
    };
  }, [active]);

  if (!active || rects.length === 0) return null;

  const pad = 5;

  return createPortal(
    <div className="coach-overlay-root" aria-live="polite">
      {rects.map((rect, i) => (
        <div
          key={i}
          className={`coach-ui-ring coach-ui-ring--run${hovered ? ' coach-ui-ring--dismissed' : ''}`}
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
          className={`coach-ui-callout coach-ui-callout--run${hovered ? ' coach-ui-callout--dismissed' : ''}`}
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
