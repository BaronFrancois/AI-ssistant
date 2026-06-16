import React from 'react';
import { DemoEvent, RecordedDemo, saveDemo } from '../lib/guide/demoRecording';

/**
 * useDemoRecorder — enregistre une « démo experte » pour une étape.
 *
 * Utilisation (côté App) :
 *   - `start(initialCode)` quand l'auteur commence à résoudre l'étape ;
 *   - `recordCode(code)` à chaque onCodeChange ;
 *   - `recordRun()` à chaque exécution ;
 *   - `stop(stepId)` pour figer et sauvegarder la démo.
 *
 * On capture des SNAPSHOTS d'état horodatés (pas le DOM), pour un replay fidèle
 * et pilotable. Les callbacks lisent un ref `recordingRef` pour rester valides
 * même appelés depuis des handlers créés à un autre rendu.
 */
export interface DemoRecorderApi {
  /** Vrai pendant l'enregistrement. */
  recording: boolean;
  /** Démarre l'enregistrement à partir du code initial. */
  start: (initialCode: string) => void;
  /** Enregistre un snapshot de code (à brancher sur onCodeChange). */
  recordCode: (code: string) => void;
  /** Enregistre une exécution (à brancher sur onRunScript). */
  recordRun: () => void;
  /** Stoppe, sauvegarde et renvoie la démo (ou null si rien d'enregistré). */
  stop: (stepId: string) => RecordedDemo | null;
}

export function useDemoRecorder(): DemoRecorderApi {
  const [recording, setRecording] = React.useState(false);

  const recordingRef = React.useRef(false);
  const startedAtRef = React.useRef(0);
  const initialCodeRef = React.useRef('');
  const eventsRef = React.useRef<DemoEvent[]>([]);

  const start = React.useCallback((initialCode: string) => {
    recordingRef.current = true;
    startedAtRef.current = Date.now();
    initialCodeRef.current = initialCode;
    eventsRef.current = [{ t: 0, kind: 'code', code: initialCode }];
    setRecording(true);
  }, []);

  const recordCode = React.useCallback((code: string) => {
    if (!recordingRef.current) return;
    eventsRef.current.push({ t: Date.now() - startedAtRef.current, kind: 'code', code });
  }, []);

  const recordRun = React.useCallback(() => {
    if (!recordingRef.current) return;
    eventsRef.current.push({ t: Date.now() - startedAtRef.current, kind: 'run' });
  }, []);

  const stop = React.useCallback((stepId: string): RecordedDemo | null => {
    if (!recordingRef.current) return null;
    recordingRef.current = false;
    setRecording(false);

    const events = eventsRef.current;
    // Une démo digne de ce nom doit contenir au moins une modification de code.
    if (events.filter((e) => e.kind === 'code').length < 2) {
      return null;
    }

    const demo: RecordedDemo = {
      stepId,
      initialCode: initialCodeRef.current,
      durationMs: Date.now() - startedAtRef.current,
      events,
    };
    saveDemo(demo);
    return demo;
  }, []);

  return { recording, start, recordCode, recordRun, stop };
}
