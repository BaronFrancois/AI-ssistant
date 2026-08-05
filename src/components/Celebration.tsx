import React from 'react';
import './Celebration.css';

/**
 * Celebration — un petit shot de « juice » : confettis + carte « Bravo ».
 *
 * Pensé pour le débutant : chaque réussite, même minuscule, déclenche une fête
 * brève et joyeuse. Autonome (aucune dépendance), léger, et auto-dismiss.
 */

interface CelebrationProps {
  /** Affiche la fête. */
  show: boolean;
  /** Message de la carte centrale. */
  message: string;
  /** Appelé à la fin de l'animation pour refermer. */
  onDone: () => void;
  /** Durée d'affichage en ms (défaut 2400). */
  durationMs?: number;
}

const CONFETTI_COLORS = ['#0058bd', '#5e42cc', '#10b981', '#f59e0b', '#ef4444', '#ec4899'];
const CONFETTI_COUNT = 90;

/** Une pièce de confetti pré-calculée (position, couleur, timing aléatoires). */
interface ConfettiPiece {
  left: number;
  delay: number;
  duration: number;
  color: string;
  size: number;
}

function buildConfetti(): ConfettiPiece[] {
  return Array.from({ length: CONFETTI_COUNT }, () => ({
    left: Math.random() * 100,
    delay: Math.random() * 0.35,
    duration: 1.6 + Math.random() * 1.3,
    color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
    size: 7 + Math.random() * 7,
  }));
}

export function Celebration({ show, message, onDone, durationMs = 2400 }: CelebrationProps) {
  // Confettis recalculés à chaque ouverture (le composant se démonte quand !show).
  const pieces = React.useMemo(() => buildConfetti(), []);

  React.useEffect(() => {
    if (!show) return;
    const timer = window.setTimeout(onDone, durationMs);
    return () => window.clearTimeout(timer);
  }, [show, onDone, durationMs]);

  if (!show) return null;

  return (
    <div className="celebration" aria-live="polite">
      {pieces.map((piece, index) => (
        <span
          key={index}
          className="celebration__piece"
          style={{
            left: `${piece.left}%`,
            width: piece.size,
            height: piece.size * 1.4,
            backgroundColor: piece.color,
            animationDelay: `${piece.delay}s`,
            animationDuration: `${piece.duration}s`,
          }}
        />
      ))}

      <div className="celebration__card" role="status">
        <span className="material-symbols-outlined celebration__icon">celebration</span>
        <span>{message}</span>
      </div>
    </div>
  );
}
