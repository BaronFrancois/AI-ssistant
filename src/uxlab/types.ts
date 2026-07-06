// UX Lab — types du calque de markup (P1).
// Tout est sérialisable JSON : aucune référence DOM ne vit ici.

export type UxObjectKind = 'rect' | 'arrow' | 'text' | 'component';

export type ComponentVariant = 'button' | 'input' | 'card' | 'note' | 'panel';

export interface BaseObject {
  id: string;
  kind: UxObjectKind;
  /** Coordonnées en pixels CSS, relatives à la scène (= viewport figé). */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Annotation libre attachée à l'objet (intention locale). */
  label?: string;
}

export interface RectObject extends BaseObject {
  kind: 'rect';
  color: string;
}

export interface ArrowObject extends BaseObject {
  kind: 'arrow';
  color: string;
}

export interface TextObject extends BaseObject {
  kind: 'text';
  text: string;
  color: string;
  fontSize: number;
}

export interface ComponentObject extends BaseObject {
  kind: 'component';
  variant: ComponentVariant;
  text: string;
}

export type UxObject = RectObject | ArrowObject | TextObject | ComponentObject;

/** Description d'un vrai élément de l'app, capturé au clic en mode Inspecter. */
export interface ElementCapture {
  selector: string;
  tag: string;
  role: string | null;
  text: string;
  classes: string[];
  rect: { x: number; y: number; w: number; h: number };
  parent: { selector: string; tag: string; classes: string[] } | null;
  children: { tag: string; text: string }[];
}

export interface SceneScreen {
  route: string;
  title: string;
  viewport: { w: number; h: number };
  dpr: number;
  capturedAt: string;
}

export interface Scene {
  screen: SceneScreen;
  objects: UxObject[];
  captures: ElementCapture[];
  intent: string;
}

export interface Preset {
  id: string;
  createdAt: string;
  intent: string;
  /** Vignette compressée (dataURL) — stockée en localStorage, légère. */
  thumbnail: string;
  /** Chemin du dossier d'export sur disque, si exporté. */
  exportPath?: string;
  scene: Scene;
}
