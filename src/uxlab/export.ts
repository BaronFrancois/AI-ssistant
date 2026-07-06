// UX Lab — fabrication du bundle et envoi vers l'endpoint dev d'écriture disque.
import { toPng } from 'html-to-image';
import type { Scene } from './types';

function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = dataUrl;
  });
}

/** Aplatit le calque (screenshot figé + objets) en un seul PNG. */
export async function captureStage(stage: HTMLElement): Promise<string> {
  return toPng(stage, {
    pixelRatio: window.devicePixelRatio || 1,
    cacheBust: true,
  });
}

/** Découpe une zone (px CSS) du PNG figé, qui est lui au ratio `dpr`. */
export async function cropImage(
  dataUrl: string,
  rect: { x: number; y: number; w: number; h: number },
  dpr: number
): Promise<string> {
  const img = await loadImage(dataUrl);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(rect.w * dpr));
  canvas.height = Math.max(1, Math.round(rect.h * dpr));
  const ctx = canvas.getContext('2d');
  if (!ctx) return dataUrl;
  ctx.drawImage(
    img,
    rect.x * dpr,
    rect.y * dpr,
    rect.w * dpr,
    rect.h * dpr,
    0,
    0,
    canvas.width,
    canvas.height
  );
  return canvas.toDataURL('image/png');
}

/** Vignette compressée (JPEG) pour stocker le preset en localStorage sans exploser le quota. */
export async function makeThumbnail(dataUrl: string, maxW = 260): Promise<string> {
  const img = await loadImage(dataUrl);
  const scale = Math.min(1, maxW / img.width);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return dataUrl;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.7);
}

/** Le prompt markdown destiné au LLM (Claude / Codex). */
export function buildPrompt(scene: Scene): string {
  const lines: string[] = [];
  lines.push(`# Demande UI/UX — ${scene.screen.title || 'écran'}`);
  lines.push('');
  lines.push(`Écran : \`${scene.screen.route}\` — viewport ${scene.screen.viewport.w}×${scene.screen.viewport.h}.`);
  lines.push('');
  lines.push('## Intention');
  lines.push(scene.intent.trim() || '_(non renseignée)_');
  lines.push('');
  if (scene.captures.length) {
    lines.push('## Éléments réels visés');
    scene.captures.forEach((c, i) => {
      lines.push(`${i + 1}. \`${c.selector}\` (${c.tag}${c.role ? `, role=${c.role}` : ''}) — « ${c.text || '—'} »`);
    });
    lines.push('');
  }
  if (scene.objects.length) {
    lines.push('## Maquette (objets du calque)');
    scene.objects.forEach((o) => {
      const at = `@ (${Math.round(o.x)}, ${Math.round(o.y)}) ${Math.round(o.w)}×${Math.round(o.h)}`;
      if (o.kind === 'component') lines.push(`- Composant **${o.variant}** « ${o.text} » ${at}`);
      else if (o.kind === 'text') lines.push(`- Texte « ${o.text} » ${at}`);
      else if (o.kind === 'arrow') lines.push(`- Flèche ${at}`);
      else lines.push(`- Encadré ${at}${o.label ? ` — ${o.label}` : ''}`);
    });
    lines.push('');
  }
  lines.push('## Attendu');
  lines.push('- `before.png` : état actuel figé. `after.png` : la maquette souhaitée. `crop.png` : zone ciblée.');
  lines.push('- `scene.json` / `element.json` : géométrie + contexte DOM pour situer chaque changement.');
  lines.push('- Réponds par un patch UI implémentable, cohérent avec le code existant.');
  return lines.join('\n');
}

export interface ExportFiles {
  'before.png': string;
  'after.png': string;
  'crop.png': string;
  'scene.json': string;
  'element.json': string;
  'ux_prompt.md': string;
}

export interface ExportResult {
  ok: boolean;
  path?: string;
  error?: string;
}

export async function postExport(id: string, files: ExportFiles): Promise<ExportResult> {
  try {
    const res = await fetch('/api/uxlab/export', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, files }),
    });
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
    return (await res.json()) as ExportResult;
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}
