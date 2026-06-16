import React from 'react';
import { RecordedDemo } from '../lib/guide/demoRecording';

/**
 * GhostDemo — la « démonstration fantôme » + la phase « à toi ».
 *
 * Inspiration : les tutoriels de jeu vidéo qui MONTRENT quoi faire, puis
 * laissent reproduire. C'est le principe pédagogique de l'étayage (scaffolding)
 * suivi de l'estompage : on prend par la main, puis on rend la main.
 *
 * Chaque étape se joue en deux temps :
 *   1. « Montre-moi » : l'interface s'assombrit sauf l'élément ciblé (projecteur),
 *      un curseur fantôme glisse dessus, une bulle explique.
 *   2. « À toi » (optionnel) : on attend que l'apprenant fasse RÉELLEMENT l'action
 *      (un vrai clic sur la cible) avant de passer à la suite. C'est la
 *      répétition active qui ancre l'apprentissage.
 */

/** Une étape de la démonstration. */
export interface GhostStep {
  /** Sélecteur CSS de l'élément ciblé (ex: '[data-coach-target="run-script"]'). */
  selector: string;
  /** Texte de la bulle pendant la phase « montre-moi ». */
  caption: string;
  /** Si vrai : après la démonstration, on passe en phase « à toi ». */
  practice?: boolean;
  /** Texte de la bulle pendant la phase « à toi » (défaut générique sinon). */
  practiceCaption?: string;
  /**
   * Condition de réussite de la phase « à toi ». Si fournie, on POLLE cette
   * fonction jusqu'à ce qu'elle renvoie vrai (ex: step.verify(code, stdout)).
   * Sinon, on attend un vrai clic sur la cible.
   */
  awaitCondition?: () => boolean;
  /** Durée de la phase « montre-moi », en ms (défaut 1700). */
  holdMs?: number;
}

interface GhostDemoProps {
  /** Démarre / arrête la démonstration. */
  active: boolean;
  /** La séquence d'étapes à jouer (mode déterministe). */
  steps: GhostStep[];
  /** Appelé quand la démonstration se termine ou est passée. */
  onFinish: () => void;
  /** Titre affiché dans la barre de contrôle. */
  title?: string;
  /**
   * Démo ENREGISTRÉE à rejouer. Si fournie (et non vide), elle a la priorité sur
   * `steps` : on rejoue les snapshots de code et les exécutions de l'expert.
   */
  recorded?: RecordedDemo | null;
  /** Applique un contenu de code à l'éditeur (pour le replay). */
  applyCode?: (code: string) => void;
  /** Déclenche l'exécution du script (pour le replay). */
  onRun?: () => void;
}

/** Rectangle écran d'un élément ciblé. */
interface Spotlight {
  top: number;
  left: number;
  width: number;
  height: number;
}

/** Position d'un point à l'écran. */
interface Point {
  x: number;
  y: number;
}

/** Une bulle d'instruction positionnée. */
interface Caption {
  text: string;
  top: number;
  left: number;
  tone: 'show' | 'practice';
}

/** Phase courante d'une étape. */
type Phase = 'show' | 'practice' | 'success';

const BUBBLE_WIDTH = 264;

/** Petite promesse d'attente. */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

/** Borne une valeur dans un intervalle. */
function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Choisit la meilleure position pour la bulle : à droite de la cible si la place
 * le permet, sinon à gauche, sinon en dessous, sinon au-dessus. On évite ainsi
 * de recouvrir l'élément qu'on est en train de désigner.
 */
function placeCaption(rect: DOMRect): { top: number; left: number } {
  const margin = 16;
  const roomRight = window.innerWidth - rect.right;
  const roomLeft = rect.left;
  const verticalCenter = clamp(rect.top + rect.height / 2 - 36, 12, window.innerHeight - 96);

  if (roomRight >= BUBBLE_WIDTH + margin) {
    return { top: verticalCenter, left: rect.right + margin };
  }
  if (roomLeft >= BUBBLE_WIDTH + margin) {
    return { top: verticalCenter, left: rect.left - BUBBLE_WIDTH - margin };
  }
  const horizontalCenter = clamp(
    rect.left + rect.width / 2 - BUBBLE_WIDTH / 2,
    12,
    window.innerWidth - BUBBLE_WIDTH - 12
  );
  const roomBelow = window.innerHeight - rect.bottom;
  if (roomBelow >= 110) {
    return { top: rect.bottom + margin, left: horizontalCenter };
  }
  return { top: Math.max(12, rect.top - 96), left: horizontalCenter };
}

export default function GhostDemo({
  active,
  steps,
  onFinish,
  title = 'Démonstration',
  recorded = null,
  applyCode,
  onRun,
}: GhostDemoProps) {
  const [stepIndex, setStepIndex] = React.useState(0);
  const [phase, setPhase] = React.useState<Phase>('show');
  const [spotlight, setSpotlight] = React.useState<Spotlight | null>(null);
  const [cursor, setCursor] = React.useState<Point>(() => ({
    x: window.innerWidth / 2,
    y: window.innerHeight - 150,
  }));
  const [caption, setCaption] = React.useState<Caption | null>(null);

  // On garde onFinish dans une réf pour ne pas relancer la séquence à chaque
  // re-render du parent (sinon la démo redémarrerait en boucle).
  const onFinishRef = React.useRef(onFinish);
  const applyCodeRef = React.useRef(applyCode);
  const onRunRef = React.useRef(onRun);
  React.useEffect(() => {
    onFinishRef.current = onFinish;
    applyCodeRef.current = applyCode;
    onRunRef.current = onRun;
  }, [onFinish, applyCode, onRun]);

  React.useEffect(() => {
    if (!active) return;

    // Drapeau d'annulation + nettoyage d'un éventuel écouteur / sondage en attente.
    let alive = true;
    let detach: (() => void) | null = null;

    /** Positionne projecteur, curseur et bulle sur la cible d'une étape. */
    const focusTarget = (step: GhostStep, tone: 'show' | 'practice'): HTMLElement | null => {
      const element = document.querySelector(step.selector) as HTMLElement | null;
      if (!element) return null;

      element.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      const rect = element.getBoundingClientRect();
      const pad = 6;
      setSpotlight({
        top: rect.top - pad,
        left: rect.left - pad,
        width: rect.width + pad * 2,
        height: rect.height + pad * 2,
      });
      setCursor({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });

      const { top, left } = placeCaption(rect);
      const text =
        tone === 'practice'
          ? step.practiceCaption ?? 'À toi : reproduis l\'action sur l\'élément en surbrillance.'
          : step.caption;
      setCaption({ text, top, left, tone });
      return element;
    };

    /** Attend un vrai clic de l'apprenant sur la cible (phase « à toi »). */
    const waitForRealClick = (element: HTMLElement): Promise<void> =>
      new Promise((resolve) => {
        const handler = () => {
          element.removeEventListener('click', handler, true);
          detach = null;
          resolve();
        };
        // Capture = true : on intercepte même si l'élément stoppe la propagation.
        element.addEventListener('click', handler, true);
        detach = () => element.removeEventListener('click', handler, true);
      });

    /**
     * Attend qu'une condition devienne vraie, en la sondant régulièrement.
     * Sert au « à toi » validé par résultat (ex: step.verify(code, stdout)).
     */
    const waitForCondition = (condition: () => boolean): Promise<void> =>
      new Promise((resolve) => {
        let timer: ReturnType<typeof setTimeout>;
        const tick = () => {
          if (condition()) {
            detach = null;
            resolve();
            return;
          }
          timer = setTimeout(tick, 350);
        };
        tick();
        detach = () => clearTimeout(timer);
      });

    const run = async () => {
      for (let i = 0; i < steps.length; i += 1) {
        if (!alive) return;
        const step = steps[i];
        setStepIndex(i);

        // --- Phase 1 : montre-moi ---
        setPhase('show');
        const element = focusTarget(step, 'show');
        await sleep(element ? 850 : 0); // déplacement du curseur
        if (!alive) return;
        if (element) await sleep(step.holdMs ?? 1700);
        if (!alive) return;

        // --- Phase 2 : à toi (si demandé et cible présente) ---
        if (step.practice && element) {
          setPhase('practice');
          focusTarget(step, 'practice');
          // Deux façons de valider : une vraie condition (ex: step.verify) ou,
          // à défaut, un vrai clic sur la cible.
          if (step.awaitCondition) {
            await waitForCondition(step.awaitCondition);
          } else {
            await waitForRealClick(element);
          }
          if (!alive) return;
          // Petit flash de réussite avant d'enchaîner.
          setPhase('success');
          setCaption((prev) => (prev ? { ...prev, text: 'Bravo ! 🎉', tone: 'practice' } : prev));
          await sleep(900);
          if (!alive) return;
        }
      }
      if (alive) onFinishRef.current();
    };

    // Met le projecteur sur un sélecteur donné et place le curseur en son centre.
    const focusSelector = (selector: string): { top: number; left: number } | null => {
      const el = document.querySelector(selector) as HTMLElement | null;
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      const pad = 6;
      setSpotlight({
        top: rect.top - pad,
        left: rect.left - pad,
        width: rect.width + pad * 2,
        height: rect.height + pad * 2,
      });
      setCursor({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
      return placeCaption(rect);
    };

    // Mode REPLAY : rejoue une démo ENREGISTRÉE (snapshots de code + exécutions)
    // plutôt que des étapes scriptées. On pilote la vraie app via applyCode/onRun.
    const runReplay = async () => {
      const demo = recorded;
      if (!demo) return;

      setPhase('show');
      const place = focusSelector('[data-tour="editor"]');
      setCaption({
        text: 'Regarde comment faire, puis ce sera à toi.',
        top: place?.top ?? 90,
        left: place?.left ?? 90,
        tone: 'show',
      });

      const MAX_GAP = 1200;
      let prevT = 0;
      for (const ev of demo.events) {
        if (!alive) return;
        const gap = Math.min(MAX_GAP, Math.max(0, ev.t - prevT));
        if (gap > 0) await sleep(gap);
        prevT = ev.t;
        if (!alive) return;

        if (ev.kind === 'code') {
          applyCodeRef.current?.(ev.code ?? '');
        } else if (ev.kind === 'caption') {
          const p = focusSelector('[data-tour="editor"]');
          setCaption({ text: ev.text ?? '', top: p?.top ?? 90, left: p?.left ?? 90, tone: 'show' });
        } else if (ev.kind === 'run') {
          focusSelector('[data-coach-target="run-script"]');
          onRunRef.current?.();
        }
      }

      if (!alive) return;
      // On rend la main : retour au code initial pour que l'apprenant refasse
      // lui-même (répétition active = ancrage).
      focusSelector('[data-tour="editor"]');
      setPhase('practice');
      setCaption((prev) => (prev ? { ...prev, text: 'À toi de refaire, maintenant !', tone: 'practice' } : prev));
      await sleep(1400);
      if (!alive) return;
      applyCodeRef.current?.(demo.initialCode);
      onFinishRef.current();
    };

    if (recorded && recorded.events.length > 0) {
      runReplay();
    } else if (steps.length > 0) {
      run();
    } else {
      onFinishRef.current();
    }

    return () => {
      alive = false;
      if (detach) detach();
    };
  }, [active, steps, recorded]);

  if (!active) return null;

  return (
    <div className="ghost-demo" aria-live="polite">
      {/* Projecteur : trou lumineux autour de la cible, reste assombri. */}
      {spotlight && (
        <div
          className={`ghost-demo__spotlight ${phase !== 'show' ? 'ghost-demo__spotlight--practice' : ''}`}
          style={{ top: spotlight.top, left: spotlight.left, width: spotlight.width, height: spotlight.height }}
        />
      )}

      {/* Bulle d'instruction. */}
      {caption && (
        <div
          className={`ghost-demo__caption ${caption.tone === 'practice' ? 'ghost-demo__caption--practice' : ''}`}
          style={{ top: caption.top, left: caption.left }}
        >
          <span className="material-symbols-outlined ghost-demo__caption-icon">
            {caption.tone === 'practice' ? 'touch_app' : 'smart_toy'}
          </span>
          <span>{caption.text}</span>
        </div>
      )}

      {/* Curseur fantôme animé (la pointe est en haut-gauche du SVG, ~4,2). */}
      <div
        className={`ghost-demo__cursor ${phase === 'practice' ? 'ghost-demo__cursor--tap' : ''}`}
        style={{ transform: `translate(${cursor.x - 4}px, ${cursor.y - 2}px)` }}
      >
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
          <path
            d="M4 2 L4 20 L9 15 L12.5 22 L15 21 L11.5 14 L18 14 Z"
            fill="#ffffff"
            stroke="#5e42cc"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      {/* Barre de contrôle (cliquable). */}
      <div className="ghost-demo__bar">
        <span className="ghost-demo__bar-title">
          <span className="material-symbols-outlined" style={{ fontSize: 16 }}>
            play_lesson
          </span>
          {title}
        </span>
        <span className="ghost-demo__bar-progress">
          {Math.min(stepIndex + 1, steps.length)} / {steps.length}
        </span>
        {phase === 'practice' && <span className="ghost-demo__bar-cue">À toi de jouer</span>}
        <button type="button" className="ghost-demo__skip" onClick={() => onFinishRef.current()}>
          Passer le guide
        </button>
      </div>
    </div>
  );
}
