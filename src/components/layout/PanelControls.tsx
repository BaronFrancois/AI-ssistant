import React from 'react';

/**
 * Contrôles de layout réutilisables : poignée de redimensionnement, bouton de
 * repli, et rail de réouverture rapide. Volontairement autonomes (pas de
 * dépendance) pour pouvoir habiller n'importe quel panneau.
 */

/* ───────────────────────── Poignée de redimensionnement ───────────────────────── */

interface ResizeHandleProps {
  /** Bord du panneau sur lequel la poignée est posée. */
  side: 'left' | 'right';
  /** Appelé pendant le glissement, avec le déplacement horizontal en pixels. */
  onDrag: (deltaX: number) => void;
  /** Libellé d'accessibilité. */
  label?: string;
}

export function ResizeHandle({ side, onDrag, label = 'Redimensionner le panneau' }: ResizeHandleProps) {
  const lastXRef = React.useRef<number | null>(null);

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    lastXRef.current = event.clientX;
    // On capture le pointeur pour continuer à recevoir les mouvements même si le
    // curseur sort de la fine poignée.
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (lastXRef.current === null) return;
    const delta = event.clientX - lastXRef.current;
    lastXRef.current = event.clientX;
    if (delta !== 0) onDrag(delta);
  };

  const endDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    lastXRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      className={`group absolute top-0 ${side === 'right' ? 'right-0' : 'left-0'} h-full w-1.5 z-30 cursor-col-resize`}
      style={{ touchAction: 'none' }}
    >
      {/* Trait visible, qui s'illumine au survol / pendant le drag. */}
      <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-px bg-transparent group-hover:bg-[#5e42cc] transition-colors" />
    </div>
  );
}

/* ──────────────────────────── Bouton de repli ──────────────────────────── */

interface CollapseButtonProps {
  /** Côté du panneau (détermine le sens du chevron). */
  side: 'left' | 'right';
  /** Appelé pour replier le panneau. */
  onCollapse: () => void;
}

export function CollapseButton({ side, onCollapse }: CollapseButtonProps) {
  // Petit onglet centré verticalement sur le bord INTÉRIEUR du panneau, pour ne
  // pas recouvrir l'en-tête du panneau.
  return (
    <button
      type="button"
      onClick={onCollapse}
      title="Replier le panneau"
      aria-label="Replier le panneau"
      className={`absolute top-1/2 -translate-y-1/2 ${side === 'left' ? 'right-0 rounded-l-md' : 'left-0 rounded-r-md'} z-40 w-4 h-12 flex items-center justify-center bg-[#2d2d2d] text-gray-400 hover:bg-[#5e42cc] hover:text-white transition-colors`}
    >
      <span className="material-symbols-outlined text-[16px]">
        {side === 'left' ? 'chevron_left' : 'chevron_right'}
      </span>
    </button>
  );
}

/* ─────────────────────── Rail de réouverture (replié) ─────────────────────── */

interface CollapsedRailProps {
  /** Côté du panneau replié. */
  side: 'left' | 'right';
  /** Libellé affiché verticalement. */
  label: string;
  /** Rouvre le panneau. */
  onExpand: () => void;
}

export function CollapsedRail({ side, label, onExpand }: CollapsedRailProps) {
  return (
    <button
      type="button"
      onClick={onExpand}
      title={`Rouvrir « ${label} »`}
      aria-label={`Rouvrir le panneau ${label}`}
      className={`relative flex-shrink-0 w-8 h-full bg-[#181818] hover:bg-[#232323] text-gray-400 hover:text-white transition-colors flex flex-col items-center gap-2 pt-3 cursor-pointer ${
        side === 'right' ? 'border-l' : 'border-r'
      } border-[#2d2d2d]`}
    >
      <span className="material-symbols-outlined text-[18px]">
        {side === 'left' ? 'left_panel_open' : 'right_panel_open'}
      </span>
      {/* Libellé vertical (écriture verticale). */}
      <span
        className="text-[11px] font-semibold tracking-wide uppercase"
        style={{ writingMode: 'vertical-rl', textOrientation: 'mixed' }}
      >
        {label}
      </span>
    </button>
  );
}

/* ───────────── Poignée de redimensionnement HORIZONTALE (terminal) ───────────── */

interface HResizeHandleProps {
  /** Appelé pendant le glissement, avec le déplacement vertical en pixels. */
  onDrag: (deltaY: number) => void;
  label?: string;
}

export function HResizeHandle({ onDrag, label = 'Redimensionner le terminal' }: HResizeHandleProps) {
  const lastYRef = React.useRef<number | null>(null);

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    lastYRef.current = event.clientY;
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (lastYRef.current === null) return;
    const delta = event.clientY - lastYRef.current;
    lastYRef.current = event.clientY;
    if (delta !== 0) onDrag(delta);
  };

  const endDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    lastYRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  return (
    <div
      role="separator"
      aria-orientation="horizontal"
      aria-label={label}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      className="group absolute top-0 left-0 right-0 h-1.5 z-30 cursor-row-resize"
      style={{ touchAction: 'none' }}
    >
      <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-transparent group-hover:bg-[#5e42cc] transition-colors" />
    </div>
  );
}

/* ───────────── Onglet de repli HORIZONTAL (terminal) ───────────── */

export function CollapseTabH({ onCollapse }: { onCollapse: () => void }) {
  return (
    <button
      type="button"
      onClick={onCollapse}
      title="Replier le terminal"
      aria-label="Replier le terminal"
      className="absolute top-0 left-1/2 -translate-x-1/2 z-40 w-12 h-4 rounded-b-md bg-[#2d2d2d] text-gray-400 hover:bg-[#5e42cc] hover:text-white transition-colors flex items-center justify-center"
    >
      <span className="material-symbols-outlined text-[16px]">keyboard_arrow_down</span>
    </button>
  );
}

/* ───────────── Barre de réouverture HORIZONTALE (terminal replié) ───────────── */

export function CollapsedBar({ label, onExpand }: { label: string; onExpand: () => void }) {
  return (
    <button
      type="button"
      onClick={onExpand}
      title={`Rouvrir « ${label} »`}
      aria-label={`Rouvrir le panneau ${label}`}
      className="flex-shrink-0 w-full h-8 bg-[#181818] hover:bg-[#232323] border-t border-[#2d2d2d] flex items-center gap-2 px-4 text-gray-400 hover:text-white transition-colors cursor-pointer"
    >
      <span className="material-symbols-outlined text-[16px]">keyboard_arrow_up</span>
      <span className="text-[11px] font-semibold tracking-wide uppercase">{label}</span>
    </button>
  );
}
