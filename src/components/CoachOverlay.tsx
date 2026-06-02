import React, { useEffect, useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CoachAnnotation } from '../lib/coach/annotations';

interface RectMap {
  [id: string]: DOMRect;
}

interface CoachOverlayProps {
  annotations: CoachAnnotation[];
  primaryId: string | null;
  onAction: (annotation: CoachAnnotation) => void;
}

function collectUiRects(annotations: CoachAnnotation[]): RectMap {
  const rects: RectMap = {};
  for (const ann of annotations) {
    if (ann.kind !== 'ui' || !ann.uiTarget) continue;
    const elements = document.querySelectorAll(`[data-coach-target="${ann.uiTarget}"]`);
    if (elements.length === 0) continue;
    const el = elements[0] as HTMLElement;
    rects[ann.id] = el.getBoundingClientRect();
  }
  return rects;
}

export default function CoachOverlay({ annotations, primaryId, onAction }: CoachOverlayProps) {
  const uiAnnotations = annotations.filter((a) => a.kind === 'ui');
  const [rects, setRects] = useState<RectMap>({});

  useLayoutEffect(() => {
    const update = () => setRects(collectUiRects(uiAnnotations));
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    const timer = window.setInterval(update, 400);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
      window.clearInterval(timer);
    };
  }, [annotations]);

  if (uiAnnotations.length === 0) return null;

  return createPortal(
    <div className="coach-overlay-root" aria-hidden={false}>
      {uiAnnotations.map((ann) => {
        const rect = rects[ann.id];
        if (!rect) return null;
        const isPrimary = ann.id === primaryId;
        const pad = 6;

        return (
          <div key={ann.id} className="coach-ui-target" style={{ pointerEvents: 'none' }}>
            <div
              className={`coach-ui-ring ${isPrimary ? 'coach-ui-ring--active' : ''}`}
              style={{
                top: rect.top - pad,
                left: rect.left - pad,
                width: rect.width + pad * 2,
                height: rect.height + pad * 2,
              }}
            />
            <button
              type="button"
              className={`coach-ui-callout ${isPrimary ? 'coach-ui-callout--active' : ''}`}
              style={{
                top: rect.bottom + 8,
                left: Math.max(8, Math.min(rect.left, window.innerWidth - 260)),
              }}
              onClick={() => onAction(ann)}
            >
              <span className="material-symbols-outlined text-[14px]">touch_app</span>
              <span>
                <strong>{ann.label}</strong>
                <span className="coach-ui-callout-hint">{ann.hint}</span>
              </span>
            </button>
          </div>
        );
      })}
    </div>,
    document.body
  );
}
