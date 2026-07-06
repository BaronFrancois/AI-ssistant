// UX Lab — état du calque : objets, undo/redo, presets cumulatifs (localStorage).
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ElementCapture, Preset, Scene, UxObject } from './types';

const PRESETS_KEY = 'uxlab-presets-v1';
const HISTORY_CAP = 60;

function loadPresets(): Preset[] {
  try {
    const raw = localStorage.getItem(PRESETS_KEY);
    return raw ? (JSON.parse(raw) as Preset[]) : [];
  } catch {
    return [];
  }
}

function persistPresets(presets: Preset[]) {
  try {
    localStorage.setItem(PRESETS_KEY, JSON.stringify(presets));
  } catch {
    /* quota dépassé : on ignore, les fichiers restent sur disque */
  }
}

export function useUxLabStore() {
  const [objects, setObjects] = useState<UxObject[]>([]);
  const [intent, setIntent] = useState('');
  const [captures, setCaptures] = useState<ElementCapture[]>([]);
  const [presets, setPresets] = useState<Preset[]>(() => loadPresets());
  const [, force] = useState(0);

  // Refs synchronisées pour que undo/redo lisent toujours l'état courant.
  const objectsRef = useRef<UxObject[]>([]);
  objectsRef.current = objects;

  const past = useRef<UxObject[][]>([]);
  const future = useRef<UxObject[][]>([]);

  const pushHistory = useCallback(() => {
    past.current.push(objectsRef.current);
    if (past.current.length > HISTORY_CAP) past.current.shift();
    future.current = [];
    force((n) => n + 1);
  }, []);

  // beginGesture : snapshot AVANT un drag/resize continu (un seul point d'undo).
  const beginGesture = pushHistory;

  const addObject = useCallback(
    (obj: UxObject) => {
      pushHistory();
      setObjects((prev) => [...prev, obj]);
    },
    [pushHistory]
  );

  // mutate sans snapshot : utilisé pendant un geste déjà ouvert par beginGesture.
  const mutateObject = useCallback((id: string, patch: Partial<UxObject>) => {
    setObjects((prev) => prev.map((o) => (o.id === id ? ({ ...o, ...patch } as UxObject) : o)));
  }, []);

  const removeObject = useCallback(
    (id: string) => {
      pushHistory();
      setObjects((prev) => prev.filter((o) => o.id !== id));
    },
    [pushHistory]
  );

  const clearObjects = useCallback(() => {
    pushHistory();
    setObjects([]);
    setCaptures([]);
  }, [pushHistory]);

  const addCapture = useCallback((cap: ElementCapture) => {
    setCaptures((prev) => [...prev, cap]);
  }, []);

  const undo = useCallback(() => {
    const prev = past.current.pop();
    if (!prev) return;
    future.current.push(objectsRef.current);
    setObjects(prev);
    force((n) => n + 1);
  }, []);

  const redo = useCallback(() => {
    const next = future.current.pop();
    if (!next) return;
    past.current.push(objectsRef.current);
    setObjects(next);
    force((n) => n + 1);
  }, []);

  const buildScene = useCallback(
    (screen: Scene['screen']): Scene => ({
      screen,
      objects: objectsRef.current,
      captures,
      intent,
    }),
    [captures, intent]
  );

  const savePreset = useCallback((preset: Preset) => {
    setPresets((prev) => {
      const next = [preset, ...prev].slice(0, 40);
      persistPresets(next);
      return next;
    });
  }, []);

  // Cumulatif : reprendre un preset EMPILE ses objets/captures sur la scène.
  const loadPreset = useCallback((id: string) => {
    setPresets((prev) => {
      const p = prev.find((x) => x.id === id);
      if (p) {
        pushHistory();
        setObjects((cur) => [...cur, ...p.scene.objects]);
        setCaptures((cur) => [...cur, ...p.scene.captures]);
        setIntent((cur) => (cur.trim() ? cur : p.intent));
      }
      return prev;
    });
  }, [pushHistory]);

  const deletePreset = useCallback((id: string) => {
    setPresets((prev) => {
      const next = prev.filter((x) => x.id !== id);
      persistPresets(next);
      return next;
    });
  }, []);

  // Raccourcis clavier undo/redo quand l'UX Lab a le focus logique.
  useEffect(() => {
    objectsRef.current = objects;
  }, [objects]);

  return {
    objects,
    intent,
    setIntent,
    captures,
    addCapture,
    addObject,
    mutateObject,
    removeObject,
    clearObjects,
    beginGesture,
    undo,
    redo,
    canUndo: past.current.length > 0,
    canRedo: future.current.length > 0,
    buildScene,
    presets,
    savePreset,
    loadPreset,
    deletePreset,
  };
}

export type UxLabStore = ReturnType<typeof useUxLabStore>;
