import React, { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Fenêtre unique du mentor LLM : modale flottante déplaçable + redimensionnable,
 * ou clipsée au bord droit. Remplace l'ancien mentor figé dans la sidebar.
 * Position / taille / mode persistés dans localStorage.
 */

type DockMode = 'float' | 'dock' | 'min';

interface DockState {
  mode: DockMode;
  /** position+taille en mode float */
  x: number;
  y: number;
  w: number;
  h: number;
  /** largeur en mode dock-right */
  dockW: number;
}

const STORAGE_KEY = 'aissistant-mentor-dock';
const MIN_W = 320;
const MIN_H = 280;
const HEADER_OFFSET = 56; // hauteur de la barre d'app

function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
}

function loadState(): DockState {
  const fallback: DockState = {
    mode: 'dock',
    x: 120,
    y: 96,
    w: 460,
    h: 560,
    dockW: 380,
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const s: DockState = raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
    // Borne à la fenêtre courante : une taille persistée sur un grand écran ne
    // doit pas déborder (champ de saisie hors écran) sur un petit.
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    s.w = clamp(s.w, MIN_W, Math.max(MIN_W, vw - 16));
    s.h = clamp(s.h, MIN_H, Math.max(MIN_H, vh - HEADER_OFFSET - 8));
    s.x = clamp(s.x, 0, Math.max(0, vw - s.w));
    s.y = clamp(s.y, HEADER_OFFSET, Math.max(HEADER_OFFSET, vh - s.h));
    s.dockW = clamp(s.dockW, MIN_W, Math.max(MIN_W, vw - 80));
    return s;
  } catch {
    return fallback;
  }
}

export default function MentorDock({
  children,
  onLayoutChange,
}: {
  children: React.ReactNode;
  /** Permet à l'app de pousser le layout (padding droit) en mode dock. */
  onLayoutChange?: (mode: DockMode, dockW: number) => void;
}) {
  const [state, setState] = useState<DockState>(loadState);
  const dragRef = useRef<{ kind: 'move' | 'resize' | 'dock-resize'; sx: number; sy: number; o: DockState } | null>(null);

  // Persistance (à chaque changement stabilisé)
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* quota / mode privé — ignore */
    }
  }, [state]);

  useEffect(() => {
    onLayoutChange?.(state.mode, state.dockW);
  }, [state.mode, state.dockW, onLayoutChange]);

  const onPointerMove = useCallback((e: PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = e.clientX - d.sx;
    const dy = e.clientY - d.sy;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    setState((s) => {
      if (d.kind === 'move') {
        return {
          ...s,
          x: clamp(d.o.x + dx, 0, vw - 120),
          y: clamp(d.o.y + dy, HEADER_OFFSET, vh - 60),
        };
      }
      if (d.kind === 'resize') {
        return {
          ...s,
          w: clamp(d.o.w + dx, MIN_W, vw - d.o.x - 8),
          h: clamp(d.o.h + dy, MIN_H, vh - d.o.y - 8),
        };
      }
      // dock-resize : poignée à gauche, largeur croît vers la gauche
      return { ...s, dockW: clamp(d.o.dockW - dx, MIN_W, vw - 80) };
    });
  }, []);

  const endDrag = useCallback(() => {
    dragRef.current = null;
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', endDrag);
    document.body.style.userSelect = '';
  }, [onPointerMove]);

  const startDrag = (kind: 'move' | 'resize' | 'dock-resize') => (e: React.PointerEvent) => {
    e.preventDefault();
    dragRef.current = { kind, sx: e.clientX, sy: e.clientY, o: state };
    document.body.style.userSelect = 'none';
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', endDrag);
  };

  useEffect(() => () => endDrag(), [endDrag]);

  // Esc → minimiser
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && state.mode !== 'min') {
        setState((s) => ({ ...s, mode: 'min' }));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state.mode]);

  const setMode = (mode: DockMode) => setState((s) => ({ ...s, mode }));

  // ── Pastille minimisée ──────────────────────────────────────────────
  if (state.mode === 'min') {
    return (
      <button
        type="button"
        onClick={() => setMode('dock')}
        className="fixed bottom-4 right-4 z-[60] flex items-center gap-2 rounded-full bg-purple-700 hover:bg-purple-600 text-white text-xs font-bold px-4 py-2.5 shadow-lg border-none cursor-pointer active:scale-95 transition-all"
        title="Ouvrir le mentor"
      >
        <span className="material-symbols-outlined text-[18px]">forum</span>
        Mentor
      </button>
    );
  }

  const isDock = state.mode === 'dock';

  const frameStyle: React.CSSProperties = isDock
    ? {
        position: 'fixed',
        top: HEADER_OFFSET,
        right: 0,
        bottom: 0,
        width: state.dockW,
        zIndex: 55,
      }
    : {
        position: 'fixed',
        top: state.y,
        left: state.x,
        width: state.w,
        height: state.h,
        zIndex: 55,
      };

  return (
    <div
      style={frameStyle}
      className="flex flex-col bg-[#1a1b1e] border border-[#2d2d2d] shadow-2xl overflow-hidden rounded-xl"
    >
      {/* Barre de titre (drag en mode float) */}
      <div
        onPointerDown={isDock ? undefined : startDrag('move')}
        className={`flex items-center justify-between px-3 py-2 bg-[#131415] border-b border-[#2d2d2d] flex-shrink-0 ${
          isDock ? '' : 'cursor-move'
        }`}
      >
        <div className="flex items-center gap-1.5">
          <span className="material-symbols-outlined text-purple-400 text-[16px]">smart_toy</span>
          <span className="text-[10px] font-bold text-gray-300 uppercase tracking-wider">Mentor IA</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setMode(isDock ? 'float' : 'dock')}
            title={isDock ? 'Détacher en fenêtre flottante' : 'Clipser à droite'}
            className="w-6 h-6 flex items-center justify-center rounded text-gray-400 hover:text-white hover:bg-[#2a2d35] border-none bg-transparent cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px]">
              {isDock ? 'open_in_full' : 'dock_to_right'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setMode('min')}
            title="Minimiser (Échap)"
            className="w-6 h-6 flex items-center justify-center rounded text-gray-400 hover:text-white hover:bg-[#2a2d35] border-none bg-transparent cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px]">remove</span>
          </button>
        </div>
      </div>

      {/* Contenu mentor */}
      <div className="flex-1 min-h-0 overflow-y-auto p-2">{children}</div>

      {/* Poignée de resize droite→gauche en mode dock */}
      {isDock && (
        <div
          onPointerDown={startDrag('dock-resize')}
          className="absolute left-0 top-0 bottom-0 w-1.5 cursor-ew-resize hover:bg-purple-500/40"
          title="Redimensionner"
        />
      )}

      {/* Poignée de resize coin bas-droit en mode float */}
      {!isDock && (
        <div
          onPointerDown={startDrag('resize')}
          className="absolute right-0 bottom-0 w-4 h-4 cursor-nwse-resize text-gray-600 hover:text-purple-400 flex items-end justify-end"
          title="Redimensionner"
        >
          <span className="material-symbols-outlined text-[14px] leading-none">resize</span>
        </div>
      )}
    </div>
  );
}
