import { GhostStep } from '../../components/GhostDemo';
import { CurriculumStep } from '../curriculum/objectives';

/**
 * stepToGuide — génère DÉTERMINISTE-MENT la démonstration visuelle d'une étape
 * de curriculum.
 *
 * Principe directeur (déjà inscrit dans objectives.ts) : « la structure est
 * fixe, le LLM adapte le ton ». Ici on ne fait que la structure : à partir du
 * `challengeType` d'un step et de quelques ancres DOM stables, on produit la
 * séquence d'étapes que le GhostDemo va jouer. Aucune dépendance au LLM.
 *
 * Plus tard, une couche LLM (Gemma) pourra reformuler les `caption` et choisir
 * une ligne/token précis à pointer — sans toucher à cette structure.
 */

/** Contexte fourni par l'app : un accès au code et à la sortie LES PLUS RÉCENTS. */
export interface GuideContext {
  getState: () => { code: string; stdout: string };
}

// Ancres DOM stables, posées dans App.tsx (data-attributes).
const EDITOR = '[data-tour="editor"]';
const RUN = '[data-coach-target="run-script"]';
const TERMINAL = '[data-tour="terminal"]';

export function stepToGuide(step: CurriculumStep, ctx: GuideContext): GhostStep[] {
  switch (step.challengeType) {
    // Étapes où l'apprenant MODIFIE le code : on montre l'objectif, on situe le
    // bouton Run, puis « à toi » — validé automatiquement par le verify du step.
    case 'adapt':
    case 'modify':
      return [
        {
          selector: EDITOR,
          caption: `Objectif : ${step.instruction}`,
          holdMs: 2800,
        },
        {
          selector: RUN,
          caption: 'Tu valideras en lançant ton code avec « Run Script ».',
          holdMs: 1900,
        },
        {
          selector: EDITOR,
          caption: 'À toi de jouer.',
          practice: true,
          practiceCaption:
            'À toi : applique la consigne dans le code, puis clique « Run Script ». Je valide tout seul.',
          // Réussite = la vérification locale du step passe (code + sortie).
          awaitCondition: () => {
            if (!step.verify) return false;
            const { code, stdout } = ctx.getState();
            return step.verify(code, stdout);
          },
        },
      ];

    // Étapes d'exploration : pas de modification attendue, on guide le regard.
    case 'explore':
      return [
        {
          selector: EDITOR,
          caption: `Objectif : ${step.instruction}`,
          holdMs: 2800,
        },
        {
          selector: TERMINAL,
          caption: 'Observe le résultat dans le terminal pour relier le code à son effet.',
          holdMs: 2400,
        },
      ];

    // Étapes de correction d'erreur : on oriente vers l'exécution puis l'aide.
    case 'fix-error':
      return [
        {
          selector: EDITOR,
          caption: `Objectif : ${step.instruction}`,
          holdMs: 2800,
        },
        {
          selector: RUN,
          caption: 'Relance ton code pour faire apparaître l\'erreur, puis suis l\'aide proposée.',
          holdMs: 2200,
        },
      ];

    default:
      return [{ selector: EDITOR, caption: step.instruction, holdMs: 2600 }];
  }
}
