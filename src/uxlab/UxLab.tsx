// UX Lab — calque de markup dev-only posé par-dessus AIssistant.
// Activation : Ctrl+Shift+U ou le bouton flottant ✦. Jamais monté en prod.
import React from 'react';
import './uxlab.css';
import { PALETTE, paletteItem } from './palette';
import {
  collectElements,
  describeElement,
  freezeScreen,
  hitTest,
  type FrozenScreen,
  type LiveElement,
} from './capture';
import {
  buildPrompt,
  captureStage,
  cropImage,
  makeThumbnail,
  postExport,
  type ExportFiles,
} from './export';
import { useUxLabStore } from './useUxLabStore';
import type { ComponentVariant, UxObject } from './types';

type Tool = 'select' | 'inspect' | 'rect' | 'arrow' | 'text' | ComponentVariant;

const ACCENT = '#ec4899';
const COMPONENT_TOOLS: ComponentVariant[] = ['button', 'input', 'card', 'note', 'panel'];

interface Gesture {
  mode: 'create' | 'move' | 'resize';
  id?: string;
  tool?: Tool;
  startX: number;
  startY: number;
  origX: number;
  origY: number;
  origW: number;
  origH: number;
}

interface Draft {
  x: number;
  y: number;
  w: number;
  h: number;
}

function uid(): string {
  return Math.random().toString(36).slice(2, 9);
}

export default function UxLab() {
  const [open, setOpen] = React.useState(false);
  const [frozen, setFrozen] = React.useState<FrozenScreen | null>(null);
  const [tool, setTool] = React.useState<Tool>('select');
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [hover, setHover] = React.useState<LiveElement | null>(null);
  const [draft, setDraft] = React.useState<Draft | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [msg, setMsg] = React.useState<{ text: string; error: boolean } | null>(null);

  const store = useUxLabStore();
  const stageRef = React.useRef<HTMLDivElement>(null);
  const liveEls = React.useRef<LiveElement[]>([]);
  const gesture = React.useRef<Gesture | null>(null);
  const toolRef = React.useRef<Tool>('select');
  toolRef.current = tool;

  // Raccourci global d'ouverture.
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && (e.key === 'U' || e.key === 'u')) {
        e.preventDefault();
        setOpen((v) => !v);
      }
      if (e.key === 'Escape' && toolRef.current !== 'select') {
        setTool('select');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // À l'ouverture : on fige l'écran et on recense les éléments réels.
  React.useEffect(() => {
    if (!open) {
      setFrozen(null);
      return;
    }
    let cancelled = false;
    setBusy(true);
    liveEls.current = collectElements();
    freezeScreen()
      .then((f) => {
        if (!cancelled) setFrozen(f);
      })
      .catch(() => setMsg({ text: 'Échec de la capture d’écran', error: true }))
      .finally(() => !cancelled && setBusy(false));
    return () => {
      cancelled = true;
    };
  }, [open]);

  const stagePoint = (clientX: number, clientY: number) => {
    const r = stageRef.current?.getBoundingClientRect();
    return { x: clientX - (r?.left ?? 0), y: clientY - (r?.top ?? 0) };
  };

  // Gestes continus (move / resize / create) via listeners fenêtre.
  React.useEffect(() => {
    if (!open) return;
    const onMove = (e: MouseEvent) => {
      const g = gesture.current;
      if (!g) {
        if (toolRef.current === 'inspect') {
          const p = stagePoint(e.clientX, e.clientY);
          setHover(hitTest(liveEls.current, p.x, p.y));
        }
        return;
      }
      const p = stagePoint(e.clientX, e.clientY);
      if (g.mode === 'create') {
        setDraft({
          x: Math.min(g.startX, p.x),
          y: Math.min(g.startY, p.y),
          w: Math.abs(p.x - g.startX),
          h: Math.abs(p.y - g.startY),
        });
      } else if (g.mode === 'move' && g.id) {
        store.mutateObject(g.id, { x: g.origX + (p.x - g.startX), y: g.origY + (p.y - g.startY) });
      } else if (g.mode === 'resize' && g.id) {
        store.mutateObject(g.id, {
          w: Math.max(14, g.origW + (p.x - g.startX)),
          h: Math.max(14, g.origH + (p.y - g.startY)),
        });
      }
    };
    const onUp = (e: MouseEvent) => {
      const g = gesture.current;
      gesture.current = null;
      if (g?.mode === 'create') finalizeCreate(e, g);
      setDraft(null);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, store]);

  function finalizeCreate(e: MouseEvent, g: Gesture) {
    const p = stagePoint(e.clientX, e.clientY);
    const x = Math.min(g.startX, p.x);
    const y = Math.min(g.startY, p.y);
    const dragged = Math.abs(p.x - g.startX) > 6 || Math.abs(p.y - g.startY) > 6;
    const t = g.tool!;

    let obj: UxObject | null = null;
    if (t === 'rect') {
      obj = { id: uid(), kind: 'rect', x, y, w: dragged ? Math.abs(p.x - g.startX) : 160, h: dragged ? Math.abs(p.y - g.startY) : 90, color: ACCENT };
    } else if (t === 'arrow') {
      obj = { id: uid(), kind: 'arrow', x: g.startX, y: g.startY, w: p.x - g.startX || 80, h: p.y - g.startY || 0, color: ACCENT };
    } else if (t === 'text') {
      const text = window.prompt('Texte de l’annotation :', 'Texte') ?? '';
      if (text) obj = { id: uid(), kind: 'text', x, y, w: 200, h: 28, text, color: '#be185d', fontSize: 16 };
    } else if (COMPONENT_TOOLS.includes(t as ComponentVariant)) {
      const item = paletteItem(t as ComponentVariant);
      obj = {
        id: uid(),
        kind: 'component',
        variant: t as ComponentVariant,
        x,
        y,
        w: dragged ? Math.max(item.defaultSize.w, Math.abs(p.x - g.startX)) : item.defaultSize.w,
        h: dragged ? Math.max(item.defaultSize.h, Math.abs(p.y - g.startY)) : item.defaultSize.h,
        text: item.defaultText,
      };
    }
    if (obj) {
      store.addObject(obj);
      setSelectedId(obj.id);
      setTool('select');
    }
  }

  // Clic sur le fond de scène.
  const onStageDown = (e: React.MouseEvent) => {
    if (!frozen) return;
    const target = e.target as HTMLElement;
    const onBackground = target === stageRef.current || target.classList.contains('uxlab-bg');
    if (!onBackground && toolRef.current === 'select') return; // clic géré par l'objet
    const p = stagePoint(e.clientX, e.clientY);

    if (tool === 'select') {
      setSelectedId(null);
      return;
    }
    if (tool === 'inspect') {
      const live = hitTest(liveEls.current, p.x, p.y);
      if (live) {
        store.addCapture(describeElement(live.el));
        setMsg({ text: 'Élément capturé', error: false });
      }
      return;
    }
    // Outils de création : on ouvre un geste create.
    gesture.current = { mode: 'create', tool, startX: p.x, startY: p.y, origX: p.x, origY: p.y, origW: 0, origH: 0 };
    setDraft({ x: p.x, y: p.y, w: 0, h: 0 });
  };

  const startMove = (e: React.MouseEvent, o: UxObject) => {
    if (toolRef.current !== 'select') return; // laisse bulle vers la scène (create/inspect)
    e.stopPropagation();
    setSelectedId(o.id);
    store.beginGesture();
    gesture.current = { mode: 'move', id: o.id, startX: 0, startY: 0, origX: o.x, origY: o.y, origW: o.w, origH: o.h };
    const p = stagePoint(e.clientX, e.clientY);
    gesture.current.startX = p.x;
    gesture.current.startY = p.y;
  };

  const startResize = (e: React.MouseEvent, o: UxObject) => {
    e.stopPropagation();
    store.beginGesture();
    const p = stagePoint(e.clientX, e.clientY);
    gesture.current = { mode: 'resize', id: o.id, startX: p.x, startY: p.y, origX: o.x, origY: o.y, origW: o.w, origH: o.h };
  };

  const editText = (o: UxObject) => {
    if (o.kind === 'text') {
      const t = window.prompt('Texte :', o.text);
      if (t != null) store.mutateObject(o.id, { text: t } as Partial<UxObject>);
    } else if (o.kind === 'component') {
      const t = window.prompt('Libellé du composant :', o.text);
      if (t != null) store.mutateObject(o.id, { text: t } as Partial<UxObject>);
    }
  };

  async function onExport() {
    if (!frozen || !stageRef.current) return;
    setBusy(true);
    setSelectedId(null);
    setHover(null);
    setMsg(null);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    try {
      const after = await captureStage(stageRef.current);
      const cropRect = store.captures.length
        ? store.captures[store.captures.length - 1].rect
        : { x: 0, y: 0, w: frozen.width, h: frozen.height };
      const crop = await cropImage(frozen.dataUrl, cropRect, frozen.dpr);
      const scene = store.buildScene({
        route: window.location.pathname,
        title: document.title,
        viewport: { w: frozen.width, h: frozen.height },
        dpr: frozen.dpr,
        capturedAt: new Date().toISOString(),
      });
      const id = `${Date.now()}`;
      const files: ExportFiles = {
        'before.png': frozen.dataUrl,
        'after.png': after,
        'crop.png': crop,
        'scene.json': JSON.stringify(scene, null, 2),
        'element.json': JSON.stringify(scene.captures, null, 2),
        'ux_prompt.md': buildPrompt(scene),
      };
      const result = await postExport(id, files);
      const thumbnail = await makeThumbnail(after);
      store.savePreset({ id, createdAt: scene.screen.capturedAt, intent: scene.intent, thumbnail, exportPath: result.path, scene });
      setMsg(
        result.ok
          ? { text: `Exporté → ${result.path}`, error: false }
          : { text: `Échec : ${result.error}`, error: true }
      );
    } catch (err) {
      setMsg({ text: err instanceof Error ? err.message : 'Erreur export', error: true });
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button className="uxlab-fab" title="UX Lab (Ctrl+Shift+U)" aria-label="UX Lab (Ctrl+Shift+U)" onClick={() => setOpen(true)}>
        <span className="material-symbols-outlined">auto_fix_high</span>
      </button>
    );
  }

  const toolBtn = (id: Tool, icon: string, label: string) => (
    <button
      key={id}
      className={`uxlab-tool ${tool === id ? 'is-active' : ''}`}
      onClick={() => setTool(id)}
      title={label}
    >
      <span className="material-symbols-outlined">{icon}</span>
    </button>
  );

  return (
    <div id="uxlab-root">
      <div
        ref={stageRef}
        className="uxlab-stage"
        data-tool={tool}
        onMouseDown={onStageDown}
        onMouseLeave={() => setHover(null)}
      >
        {frozen && <img className="uxlab-bg" src={frozen.dataUrl} alt="écran figé" />}

        {/* Surbrillances des éléments capturés (masquées pendant l'export) */}
        {!busy &&
          store.captures.map((c, i) => (
            <div key={`cap-${i}`} className="uxlab-capture" style={{ left: c.rect.x, top: c.rect.y, width: c.rect.w, height: c.rect.h }}>
              <span className="uxlab-capture__tag">{c.selector}</span>
            </div>
          ))}

        {/* Survol en mode inspect */}
        {hover && tool === 'inspect' && (
          <div className="uxlab-hover" style={{ left: hover.rect.x, top: hover.rect.y, width: hover.rect.w, height: hover.rect.h }} />
        )}

        {/* Objets du calque */}
        {store.objects.map((o) => (
          <ObjectView
            key={o.id}
            obj={o}
            selected={selectedId === o.id && !busy}
            onDown={(e) => startMove(e, o)}
            onResize={(e) => startResize(e, o)}
            onDelete={() => store.removeObject(o.id)}
            onEdit={() => editText(o)}
          />
        ))}

        {/* Aperçu de création */}
        {draft && (
          <div
            className="uxlab-obj uxlab-obj--rect"
            style={{ left: draft.x, top: draft.y, width: draft.w, height: draft.h, opacity: 0.6 }}
          />
        )}

        {busy && <div className="uxlab-loading">⏳ Capture…</div>}
      </div>

      {/* Barre d'outils */}
      <div className="uxlab-toolbar">
        {toolBtn('select', 'highlight_alt', 'Sélection')}
        {toolBtn('inspect', 'colorize', 'Inspecter un élément')}
        <span className="uxlab-sep" />
        {toolBtn('rect', 'crop_square', 'Encadré')}
        {toolBtn('arrow', 'north_east', 'Flèche')}
        {toolBtn('text', 'title', 'Texte')}
        <span className="uxlab-sep" />
        {PALETTE.map((p) => toolBtn(p.variant, p.icon, p.label))}
        <span className="uxlab-sep" />
        <button className="uxlab-tool" onClick={store.undo} disabled={!store.canUndo} title="Annuler" aria-label="Annuler">
          <span className="material-symbols-outlined">undo</span>
        </button>
        <button className="uxlab-tool" onClick={store.redo} disabled={!store.canRedo} title="Rétablir" aria-label="Rétablir">
          <span className="material-symbols-outlined">redo</span>
        </button>
        <button className="uxlab-tool" onClick={store.clearObjects} title="Tout effacer" aria-label="Tout effacer">
          <span className="material-symbols-outlined">delete_sweep</span>
        </button>
        <span className="uxlab-sep" />
        <button className="uxlab-tool" onClick={() => setOpen(false)} title="Fermer" aria-label="Fermer">
          <span className="material-symbols-outlined">close</span>
        </button>
      </div>

      {/* Panneau intention / captures / presets */}
      <div className="uxlab-panel">
        <h3>Intention UX</h3>
        <textarea
          className="uxlab-intent"
          placeholder="Décrivez ce que vous voulez (ex. « rendre ce panneau plus lisible, déplacer le mentor à gauche »)…"
          value={store.intent}
          onChange={(e) => store.setIntent(e.target.value)}
        />

        {store.captures.length > 0 && (
          <>
            <h3>Éléments capturés ({store.captures.length})</h3>
            <div style={{ maxHeight: 90, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
              {store.captures.map((c, i) => (
                <div key={`cl-${i}`} className="uxlab-cap" title={c.selector}>
                  {c.selector}
                </div>
              ))}
            </div>
          </>
        )}

        <button className="uxlab-export" onClick={onExport} disabled={busy || !frozen}>
          <span className="material-symbols-outlined" style={{ fontSize: 18 }}>ios_share</span>
          Exporter le bundle
        </button>
        {msg && <div className={`uxlab-msg ${msg.error ? 'is-error' : ''}`}>{msg.text}</div>}

        <h3>Presets ({store.presets.length})</h3>
        <div className="uxlab-list">
          {store.presets.map((p) => (
            <div key={p.id} className="uxlab-preset">
              <img src={p.thumbnail} alt="" />
              <div className="uxlab-preset__body">
                <div className="uxlab-preset__intent">{p.intent || '(sans intention)'}</div>
                <div className="uxlab-preset__date">{new Date(p.createdAt).toLocaleString()}</div>
              </div>
              <button title="Reprendre (cumuler)" aria-label="Reprendre (cumuler)" onClick={() => store.loadPreset(p.id)}>
                <span className="material-symbols-outlined" style={{ fontSize: 18 }}>layers</span>
              </button>
              <button title="Supprimer" aria-label="Supprimer" onClick={() => store.deletePreset(p.id)}>
                <span className="material-symbols-outlined" style={{ fontSize: 18 }}>delete</span>
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

interface ObjectViewProps {
  obj: UxObject;
  selected: boolean;
  onDown: (e: React.MouseEvent) => void;
  onResize: (e: React.MouseEvent) => void;
  onDelete: () => void;
  onEdit: () => void;
}

function ObjectView({ obj, selected, onDown, onResize, onDelete, onEdit }: ObjectViewProps) {
  const base: React.CSSProperties = { left: obj.x, top: obj.y, width: obj.w, height: obj.h };
  const chrome = selected && (
    <>
      <button className="uxlab-delete" aria-label="Supprimer cet objet" onMouseDown={(e) => e.stopPropagation()} onClick={onDelete}>
        ×
      </button>
      <span className="uxlab-handle" onMouseDown={onResize} />
    </>
  );

  if (obj.kind === 'arrow') {
    const x2 = obj.w;
    const y2 = obj.h;
    const minX = Math.min(0, x2);
    const minY = Math.min(0, y2);
    const w = Math.max(Math.abs(x2), 2);
    const h = Math.max(Math.abs(y2), 2);
    return (
      <svg
        className={`uxlab-obj ${selected ? 'is-selected' : ''}`}
        style={{ left: obj.x + minX, top: obj.y + minY, width: w, height: h, overflow: 'visible', cursor: 'move' }}
        onMouseDown={onDown}
      >
        <defs>
          <marker id={`ah-${obj.id}`} markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto">
            <path d="M0,0 L8,3 L0,6 Z" fill={obj.color} />
          </marker>
        </defs>
        <line
          x1={-minX}
          y1={-minY}
          x2={x2 - minX}
          y2={y2 - minY}
          stroke={obj.color}
          strokeWidth={3}
          markerEnd={`url(#ah-${obj.id})`}
        />
        {chrome}
      </svg>
    );
  }

  if (obj.kind === 'component') {
    return (
      <div
        className={`uxlab-cmp uxlab-cmp--${obj.variant} ${selected ? 'is-selected' : ''}`}
        style={{ ...base, cursor: 'move' }}
        onMouseDown={onDown}
        onDoubleClick={onEdit}
      >
        {obj.text}
        {chrome}
      </div>
    );
  }

  if (obj.kind === 'text') {
    return (
      <div
        className={`uxlab-obj uxlab-obj--text ${selected ? 'is-selected' : ''}`}
        style={{ ...base, fontSize: obj.fontSize, cursor: 'move' }}
        onMouseDown={onDown}
        onDoubleClick={onEdit}
      >
        {obj.text}
        {chrome}
      </div>
    );
  }

  return (
    <div
      className={`uxlab-obj uxlab-obj--rect ${selected ? 'is-selected' : ''}`}
      style={{ ...base, cursor: 'move' }}
      onMouseDown={onDown}
    >
      {chrome}
    </div>
  );
}
