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
const STORAGE_KEY = 'aissistant-layout-v3';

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
  const [state, setState] = React.useState<LayoutState>(loadState);

  // Persistance à chaque changement.
  React.useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Stockage indisponible : on continue sans persister.
    }
  }, [state]);

  const setWidth = React.useCallback((id: WidthPanelId, width: number) => {
    setState((prev) => ({ ...prev, [id]: { ...prev[id], width: clampWidth(width) } }));
  }, []);

  const setTerminalHeight = React.useCallback((height: number) => {
    setState((prev) => ({ ...prev, terminal: { ...prev.terminal, height: clampTerminal(height) } }));
  }, []);

  const collapse = React.useCallback((id: PanelId) => {
    setState((prev) => ({ ...prev, [id]: { ...prev[id], collapsed: true } }));
  }, []);

  const expand = React.useCallback((id: PanelId) => {
    setState((prev) => ({ ...prev, [id]: { ...prev[id], collapsed: false } }));
  }, []);

  const toggle = React.useCallback((id: PanelId) => {
    setState((prev) => ({ ...prev, [id]: { ...prev[id], collapsed: !prev[id].collapsed } }));
  }, []);

  const reset = React.useCallback(() => setState(DEFAULT_STATE), []);

  return { ...state, setWidth, setTerminalHeight, collapse, expand, toggle, reset };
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
