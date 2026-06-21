import React from 'react';

/**
 * useResizableLayout — état central du layout des panneaux.
 *
 * Gère la largeur (panneaux latéraux) ou la hauteur (terminal) et le repli des
 * panneaux, persistés en localStorage. Expose un CONTRÔLEUR : non seulement
 * l'utilisateur peut redimensionner/replier à la souris, mais n'importe quel
 * code (un guide, le mentor LLM…) peut piloter le layout par programme — par
 * exemple replier le panneau de droite pour concentrer l'attention sur
 * l'éditeur pendant une démonstration.
 */

export type PanelId = 'left' | 'right' | 'terminal';
export type WidthPanelId = 'left' | 'right';

/** Panneau dont on contrôle la LARGEUR (latéraux). */
export interface WidthPanel {
  width: number;
  collapsed: boolean;
}

/** Panneau dont on contrôle la HAUTEUR (terminal). */
export interface HeightPanel {
  height: number;
  collapsed: boolean;
}

export interface LayoutState {
  left: WidthPanel;
  right: WidthPanel;
  terminal: HeightPanel;
}

export interface LayoutController extends LayoutState {
  /** Fixe la largeur d'un panneau latéral (bornée). */
  setWidth: (id: WidthPanelId, width: number) => void;
  /** Fixe la hauteur du terminal (bornée). */
  setTerminalHeight: (height: number) => void;
  /** Replie un panneau (réduit à un rail / une barre). */
  collapse: (id: PanelId) => void;
  /** Rouvre un panneau replié. */
  expand: (id: PanelId) => void;
  /** Bascule l'état replié/ouvert. */
  toggle: (id: PanelId) => void;
  /** Réinitialise tailles et replis aux valeurs par défaut. */
  reset: () => void;
}

const MIN_WIDTH = 180;
const MAX_WIDTH = 560;
const MIN_TERMINAL = 96;
const MAX_TERMINAL = 280;
const STORAGE_KEY = 'aissistant-layout-v4';

/** Largeur de viewport courante (défensif côté SSR). */
function currentViewport(): number {
  return typeof window === 'undefined' ? 1280 : window.innerWidth;
}

/* ───────────────────────────── Breakpoints responsives ─────────────────────────────
 * Les largeurs de panneaux sont en pixels (pilotées en JS), donc une media query CSS
 * ne peut pas les ajuster : c'est ici qu'on rend le layout conscient du viewport.
 *  - < NARROW            : les deux panneaux se replient en rail (priorité à l'éditeur).
 *  - [NARROW, MEDIUM[    : seul le Mentor (droite) se replie ; l'Explorer reste ouvert.
 *  - >= MEDIUM           : les deux panneaux ouverts.
 * En plus, aucun panneau ne peut dépasser WIDTH_RATIO du viewport, pour qu'un panneau
 * redimensionné à la main n'étouffe jamais la zone centrale. */
const BREAKPOINT_NARROW = 768;
const BREAKPOINT_MEDIUM = 1100;
const WIDTH_RATIO = 0.42;

type Bucket = 'narrow' | 'medium' | 'wide';

function bucketOf(viewport: number): Bucket {
  if (viewport < BREAKPOINT_NARROW) return 'narrow';
  if (viewport < BREAKPOINT_MEDIUM) return 'medium';
  return 'wide';
}

/**
 * Le palier IMPOSE-t-il le repli d'un panneau latéral ?
 *  - Explorer (gauche) : forcé replié seulement en « narrow ».
 *  - Mentor (droite)   : forcé replié dès qu'on quitte « wide » (medium + narrow).
 * Un panneau forcé peut être rouvert ponctuellement par l'utilisateur (overlay),
 * mais ce repli forcé n'écrase JAMAIS sa préférence « bureau » persistée.
 */
function isForcedCollapsed(id: WidthPanelId, bucket: Bucket): boolean {
  return id === 'left' ? bucket === 'narrow' : bucket !== 'wide';
}

/** Largeur max autorisée pour un panneau à une largeur de viewport donnée. */
function widthCap(viewport: number): number {
  return Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, Math.round(viewport * WIDTH_RATIO)));
}

const DEFAULT_STATE: LayoutState = {
  left: { width: 320, collapsed: false },
  right: { width: 300, collapsed: false },
  terminal: { height: 156, collapsed: true },
};

/** Borne une largeur dans l'intervalle autorisé. */
function clampWidth(width: number): number {
  return Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, Math.round(width)));
}

/** Borne une hauteur de terminal dans l'intervalle autorisé. */
function clampTerminal(height: number): number {
  return Math.max(MIN_TERMINAL, Math.min(MAX_TERMINAL, Math.round(height)));
}

/** Charge l'état depuis localStorage, en repliant sur les valeurs par défaut. */
function loadState(): LayoutState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<LayoutState>;
    return {
      left: {
        ...DEFAULT_STATE.left,
        ...parsed.left,
        width: clampWidth(parsed.left?.width ?? DEFAULT_STATE.left.width),
      },
      right: {
        ...DEFAULT_STATE.right,
        ...parsed.right,
        width: clampWidth(parsed.right?.width ?? DEFAULT_STATE.right.width),
      },
      terminal: {
        ...DEFAULT_STATE.terminal,
        ...parsed.terminal,
        height: clampTerminal(parsed.terminal?.height ?? DEFAULT_STATE.terminal.height),
      },
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export function useResizableLayout(): LayoutController {
  // `base` = préférence « bureau » de l'utilisateur (persistée). Le repli
  // responsive n'est PAS stocké ici : il est dérivé du viewport à chaque rendu,
  // ce qui le rend insensible aux reloads / remounts.
  const [base, setBase] = React.useState<LayoutState>(loadState);

  // Palier courant, recalculé sur resize.
  const [bucket, setBucket] = React.useState<Bucket>(() => bucketOf(currentViewport()));

  // Révélation ponctuelle : l'utilisateur a rouvert, via le rail, un panneau que
  // le palier force à se replier (overlay temporaire). Runtime-only, jamais
  // persisté — on repart « replié » au prochain chargement en petit écran.
  const [revealed, setRevealed] = React.useState<{ left: boolean; right: boolean }>({
    left: false,
    right: false,
  });

  // Persistance de la préférence bureau uniquement.
  React.useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(base));
    } catch {
      // Stockage indisponible : on continue sans persister.
    }
  }, [base]);

  // Suivi du viewport : seul le PALIER est mémorisé (re-rendu uniquement quand on
  // franchit un breakpoint, pas à chaque pixel). Le plafonnement de largeur est
  // appliqué au rendu (largeur effective), sans altérer la préférence persistée.
  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => setBucket(bucketOf(window.innerWidth));
    onResize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Quand un palier cesse de forcer le repli d'un panneau, on oublie sa
  // révélation temporaire (il repasse sous le contrôle de la préférence bureau).
  React.useEffect(() => {
    setRevealed((prev) => {
      const left = isForcedCollapsed('left', bucket) ? prev.left : false;
      const right = isForcedCollapsed('right', bucket) ? prev.right : false;
      return left === prev.left && right === prev.right ? prev : { left, right };
    });
  }, [bucket]);

  // Repli EFFECTIF (ce que l'UI affiche) : si le palier force, le panneau est
  // replié sauf révélation ; sinon, c'est la préférence bureau qui décide.
  const effectiveCollapsed = (id: WidthPanelId): boolean =>
    isForcedCollapsed(id, bucket) ? !revealed[id] : base[id].collapsed;

  // Largeur EFFECTIVE : la préférence bureau, plafonnée au viewport courant pour
  // ne jamais étouffer la zone centrale. La préférence elle-même reste intacte.
  const effectiveWidth = (id: WidthPanelId): number =>
    Math.min(base[id].width, widthCap(currentViewport()));

  const setWidth = React.useCallback((id: WidthPanelId, width: number) => {
    // On enregistre la préférence brute (bornée) ; le plafonnement au viewport
    // est appliqué au rendu via effectiveWidth, pour ne pas détruire la préférence.
    setBase((prev) => ({ ...prev, [id]: { ...prev[id], width: clampWidth(width) } }));
  }, []);

  const setTerminalHeight = React.useCallback((height: number) => {
    setBase((prev) => ({ ...prev, terminal: { ...prev.terminal, height: clampTerminal(height) } }));
  }, []);

  const collapse = React.useCallback((id: PanelId) => {
    if (id === 'terminal') {
      setBase((prev) => ({ ...prev, terminal: { ...prev.terminal, collapsed: true } }));
      return;
    }
    // Sur un panneau forcé, « replier » revient à retirer la révélation ;
    // sinon on enregistre la préférence bureau « replié ».
    if (isForcedCollapsed(id, bucketOf(currentViewport()))) {
      setRevealed((prev) => ({ ...prev, [id]: false }));
    } else {
      setBase((prev) => ({ ...prev, [id]: { ...prev[id], collapsed: true } }));
    }
  }, [bucket]);

  const expand = React.useCallback((id: PanelId) => {
    if (id === 'terminal') {
      setBase((prev) => ({ ...prev, terminal: { ...prev.terminal, collapsed: false } }));
      return;
    }
    // Panneau forcé : on révèle l'overlay sans toucher la préférence bureau ;
    // sinon on ouvre la préférence bureau.
    if (isForcedCollapsed(id, bucketOf(currentViewport()))) {
      setRevealed((prev) => ({ ...prev, [id]: true }));
    } else {
      setBase((prev) => ({ ...prev, [id]: { ...prev[id], collapsed: false } }));
    }
  }, [bucket]);

  const toggle = React.useCallback(
    (id: PanelId) => {
      const isCollapsed =
        id === 'terminal' ? base.terminal.collapsed : effectiveCollapsed(id);
      if (isCollapsed) expand(id);
      else collapse(id);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [base, bucket, revealed, expand, collapse]
  );

  const reset = React.useCallback(() => {
    setBase(DEFAULT_STATE);
    setRevealed({ left: false, right: false });
  }, []);

  return {
    left: { width: effectiveWidth('left'), collapsed: effectiveCollapsed('left') },
    right: { width: effectiveWidth('right'), collapsed: effectiveCollapsed('right') },
    terminal: base.terminal,
    setWidth,
    setTerminalHeight,
    collapse,
    expand,
    toggle,
    reset,
  };
}

/**
 * Contexte de layout : permet à n'importe quel composant (guide, mentor…)
 * d'accéder au contrôleur sans le faire transiter par les props.
 */
export const LayoutContext = React.createContext<LayoutController | null>(null);

/** Accès au contrôleur de layout depuis un composant descendant. */
export function useLayout(): LayoutController {
  const ctx = React.useContext(LayoutContext);
  if (!ctx) {
    throw new Error('useLayout doit être utilisé dans un LayoutContext.Provider');
  }
  return ctx;
}
