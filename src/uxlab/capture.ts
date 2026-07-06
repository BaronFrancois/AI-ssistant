// UX Lab — capture : screenshot figé + inspection DOM.
// On utilise html-to-image (SVG <foreignObject>) et NON html2canvas : Tailwind 4
// génère des couleurs oklch() que html2canvas ne sait pas parser (il throw).
// foreignObject laisse le navigateur peindre, donc oklch passe nativement.
import { toPng } from 'html-to-image';
import type { ElementCapture } from './types';

export interface FrozenScreen {
  dataUrl: string;
  width: number; // px CSS
  height: number; // px CSS
  dpr: number;
}

const UXLAB_ROOT_ID = 'uxlab-root';

/** Fige l'écran courant en PNG, en ignorant le chrome de l'UX Lab. */
export async function freezeScreen(): Promise<FrozenScreen> {
  const dpr = window.devicePixelRatio || 1;
  const dataUrl = await toPng(document.body, {
    pixelRatio: dpr,
    backgroundColor: getComputedStyle(document.body).backgroundColor || '#ffffff',
    cacheBust: true,
    filter: (node) => !(node instanceof Element && node.id === UXLAB_ROOT_ID),
  });
  return {
    dataUrl,
    width: window.innerWidth,
    height: window.innerHeight,
    dpr,
  };
}

/** Élément réel candidat à l'inspection (transient, non sérialisé). */
export interface LiveElement {
  el: Element;
  rect: { x: number; y: number; w: number; h: number };
  area: number;
}

/**
 * Recense les éléments visibles de l'app au moment du figeage, pour le
 * hit-test du mode Inspecter (on évite ainsi de jongler avec pointer-events).
 */
export function collectElements(): LiveElement[] {
  const out: LiveElement[] = [];
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const all = document.body.querySelectorAll('*');
  all.forEach((el) => {
    if (el.closest(`#${UXLAB_ROOT_ID}`)) return;
    const r = el.getBoundingClientRect();
    if (r.width < 6 || r.height < 6) return;
    if (r.bottom < 0 || r.right < 0 || r.top > vh || r.left > vw) return;
    const style = getComputedStyle(el);
    if (style.visibility === 'hidden' || style.display === 'none' || style.opacity === '0') return;
    out.push({
      el,
      rect: { x: r.left, y: r.top, w: r.width, h: r.height },
      area: r.width * r.height,
    });
  });
  return out;
}

/** Le plus petit élément (le plus profond) contenant le point cliqué. */
export function hitTest(elements: LiveElement[], x: number, y: number): LiveElement | null {
  let best: LiveElement | null = null;
  for (const e of elements) {
    const { x: ex, y: ey, w, h } = e.rect;
    if (x >= ex && x <= ex + w && y >= ey && y <= ey + h) {
      if (!best || e.area < best.area) best = e;
    }
  }
  return best;
}

function buildSelector(el: Element): string {
  if (el.id) return `#${el.id}`;
  const uiId = el.getAttribute('data-ui-id');
  if (uiId) return `[data-ui-id="${uiId}"]`;
  const tour = el.getAttribute('data-tour');
  if (tour) return `[data-tour="${tour}"]`;

  const parts: string[] = [];
  let node: Element | null = el;
  while (node && node.nodeType === 1 && parts.length < 5) {
    if (node.id) {
      parts.unshift(`#${node.id}`);
      break;
    }
    let part = node.tagName.toLowerCase();
    const parent: Element | null = node.parentElement;
    if (parent) {
      const siblings = Array.from(parent.children).filter((c) => c.tagName === node!.tagName);
      if (siblings.length > 1) part += `:nth-of-type(${siblings.indexOf(node) + 1})`;
    }
    parts.unshift(part);
    node = node.parentElement;
  }
  return parts.join(' > ');
}

function shortText(el: Element, max = 160): string {
  return (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, max);
}

/** Construit la capture sérialisable : élément + parent + enfants directs. */
export function describeElement(el: Element): ElementCapture {
  const r = el.getBoundingClientRect();
  const parent = el.parentElement;
  const directChildren = Array.from(el.children).slice(0, 12);
  return {
    selector: buildSelector(el),
    tag: el.tagName.toLowerCase(),
    role: el.getAttribute('role'),
    text: shortText(el),
    classes: Array.from(el.classList),
    rect: { x: r.left, y: r.top, w: r.width, h: r.height },
    parent: parent
      ? { selector: buildSelector(parent), tag: parent.tagName.toLowerCase(), classes: Array.from(parent.classList) }
      : null,
    children: directChildren.map((c) => ({ tag: c.tagName.toLowerCase(), text: shortText(c, 60) })),
  };
}
