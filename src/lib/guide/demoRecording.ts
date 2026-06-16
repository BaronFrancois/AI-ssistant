import { CurriculumStep } from '../curriculum/objectives';

/**
 * demoRecording — enregistrement & relecture d'une « démo experte ».
 *
 * Idée : au lieu d'écrire les étapes du guide à la main, un auteur (ou toi)
 * RÉSOUT réellement une étape dans l'atelier ; on capture sa solution, et on la
 * REJOUE ensuite à l'apprenant comme une démonstration « montre-moi ».
 *
 * Choix d'architecture central : on n'enregistre pas le DOM brut (fragile à
 * rejouer dans une app React). On enregistre des SNAPSHOTS d'ÉTAT — le contenu
 * du code à chaque frappe (via onCodeChange) et les exécutions (Run). Le replay
 * ré-applique ces snapshots dans le temps : il pilote la vraie app proprement,
 * sans se battre avec React, et reproduit fidèlement le geste de l'expert
 * (y compris ses hésitations et corrections).
 */

/** Un évènement horodaté de la démo. */
export interface DemoEvent {
  /** Millisecondes depuis le début de l'enregistrement. */
  t: number;
  /** Type d'évènement. */
  kind: 'code' | 'run' | 'caption';
  /** Contenu du code (pour kind === 'code'). */
  code?: string;
  /** Texte d'accompagnement (pour kind === 'caption'). */
  text?: string;
}

/** Une démonstration enregistrée, rattachée à une étape de curriculum. */
export interface RecordedDemo {
  stepId: string;
  /** Code au démarrage de l'enregistrement — sert à remettre l'apprenant à zéro
   *  pour son « à toi » après la démonstration. */
  initialCode: string;
  /** Durée totale en ms. */
  durationMs: number;
  /** Suite d'évènements, triée par `t` croissant. */
  events: DemoEvent[];
}

const STORAGE_PREFIX = 'aissistant-demo:';

/** Sauvegarde une démo enregistrée (localStorage), indexée par id d'étape. */
export function saveDemo(demo: RecordedDemo): void {
  try {
    localStorage.setItem(STORAGE_PREFIX + demo.stepId, JSON.stringify(demo));
  } catch {
    // Quota plein ou stockage indisponible : on ignore, la démo reste en mémoire.
  }
}

/** Charge une démo enregistrée pour une étape, ou null si aucune. */
export function loadRecordedDemo(stepId: string): RecordedDemo | null {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + stepId);
    return raw ? (JSON.parse(raw) as RecordedDemo) : null;
  } catch {
    return null;
  }
}

/**
 * Renvoie la démo à jouer pour une étape : celle enregistrée si elle existe,
 * sinon une démo INTÉGRÉE par défaut (quand on sait la construire), sinon null.
 */
export function getDemoForStep(step: CurriculumStep, initialCode: string): RecordedDemo | null {
  const recorded = loadRecordedDemo(step.id);
  if (recorded) return recorded;
  return buildBuiltinDemo(step, initialCode);
}

/**
 * Démos intégrées (pré-« enregistrées ») pour quelques étapes de référence.
 * Permettent de disposer d'une démonstration immédiate avant qu'un auteur n'en
 * enregistre une vraie.
 */
function buildBuiltinDemo(step: CurriculumStep, initialCode: string): RecordedDemo | null {
  if (step.id === 'adapt-greeting') {
    return buildReplaceArgDemo(step.id, initialCode, 'Développeur', 'Alice');
  }
  return null;
}

/**
 * Construit une démo qui « tape » le remplacement d'un argument texte par un
 * autre dans le code, en plusieurs snapshots, puis lance le script.
 *
 * On simule la frappe : on efface l'ancienne valeur caractère par caractère,
 * puis on saisit la nouvelle — exactement ce que produirait onCodeChange si un
 * humain tapait.
 */
function buildReplaceArgDemo(
  stepId: string,
  initialCode: string,
  fromValue: string,
  toValue: string
): RecordedDemo | null {
  if (!initialCode.includes(fromValue)) return null;

  const events: DemoEvent[] = [];
  let t = 400;
  const step = 90; // ms entre deux frappes simulées

  events.push({ t: 0, kind: 'caption', text: `Regarde : on remplace « ${fromValue} » par « ${toValue} ».` });

  // 1) Effacement progressif de l'ancienne valeur.
  for (let i = fromValue.length - 1; i >= 0; i -= 1) {
    const partial = fromValue.slice(0, i);
    events.push({ t, kind: 'code', code: initialCode.replace(fromValue, partial) });
    t += step;
  }

  // 2) Saisie progressive de la nouvelle valeur.
  for (let i = 1; i <= toValue.length; i += 1) {
    const partial = toValue.slice(0, i);
    events.push({ t, kind: 'code', code: initialCode.replace(fromValue, partial) });
    t += step;
  }

  // 3) Petite pause, puis exécution.
  t += 500;
  events.push({ t, kind: 'caption', text: 'Puis on lance le script pour vérifier.' });
  t += 400;
  events.push({ t, kind: 'run' });
  t += 400;

  return { stepId, initialCode, durationMs: t, events };
}
