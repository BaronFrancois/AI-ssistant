import React from 'react';

type AlgoStepKind = 'action' | 'condition' | 'loop' | 'output';

interface AlgoStep {
  id: string;
  kind: AlgoStepKind;
  text: string;
}

interface AlgorithmWorkshopProps {
  open: boolean;
  activeFile: string;
  code: string;
  onClose: () => void;
  onApplySkeleton: (skeleton: string) => void;
  onAskMentor?: (request: { text: string; systemContext?: string }) => void;
}

const STEP_KIND_META: Record<AlgoStepKind, { label: string; icon: string; hint: string }> = {
  action: {
    label: 'Action',
    icon: 'arrow_forward',
    hint: 'Faire quelque chose clairement.',
  },
  condition: {
    label: 'Condition',
    icon: 'alt_route',
    hint: 'Choisir selon un cas.',
  },
  loop: {
    label: 'Boucle',
    icon: 'sync',
    hint: 'Repeter pour plusieurs elements.',
  },
  output: {
    label: 'Sortie',
    icon: 'outbox',
    hint: 'Afficher, retourner ou sauvegarder.',
  },
};

function createStep(kind: AlgoStepKind = 'action'): AlgoStep {
  return {
    id: `step-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    kind,
    text: '',
  };
}

function validateAlgorithm(goal: string, inputs: string, outputs: string, steps: AlgoStep[]) {
  const issues: string[] = [];
  const wins: string[] = [];
  const filledSteps = steps.filter((step) => step.text.trim());

  if (!goal.trim()) issues.push('Objectif trop flou : ecrivez ce que le programme doit obtenir.');
  if (!inputs.trim()) issues.push('Entrees absentes : notez ce que le programme recoit ou lit.');
  if (!outputs.trim()) issues.push('Sortie absente : notez ce que le programme doit afficher, retourner ou modifier.');
  if (filledSteps.length < 2) issues.push('Pas assez d etapes : decomposez en au moins deux gestes simples.');
  if (filledSteps.some((step) => step.kind === 'condition') && !filledSteps.some((step) => /si|sinon|quand|cas/i.test(step.text))) {
    issues.push('Condition a clarifier : formulez le cas avec "si", "sinon" ou "quand".');
  }
  if (filledSteps.some((step) => step.kind === 'loop') && !filledSteps.some((step) => /chaque|tant que|repeter|liste|tous/i.test(step.text))) {
    issues.push('Boucle a clarifier : precisez ce qui est repete et sur quels elements.');
  }

  if (goal.trim()) wins.push('Objectif visible.');
  if (inputs.trim() && outputs.trim()) wins.push('Entrees et sorties posees.');
  if (filledSteps.length >= 3) wins.push('Decomposition assez detaillee pour commencer a coder.');
  if (filledSteps.some((step) => step.kind === 'output')) wins.push('Sortie prevue dans les etapes.');

  return {
    status: issues.length ? 'needs-work' : 'ready',
    issues,
    wins,
  };
}

function buildSkeleton(goal: string, inputs: string, outputs: string, steps: AlgoStep[]) {
  const lines = [
    `# Algorithme: ${goal.trim() || 'objectif a preciser'}`,
    `# Entrees: ${inputs.trim() || 'a preciser'}`,
    `# Sorties: ${outputs.trim() || 'a preciser'}`,
    '#',
    '# Plan:',
  ];

  steps
    .filter((step) => step.text.trim())
    .forEach((step, index) => {
      lines.push(`# ${index + 1}. [${STEP_KIND_META[step.kind].label}] ${step.text.trim()}`);
    });

  lines.push('');
  lines.push('# Traduisez maintenant chaque etape en Python, une par une.');
  return lines.join('\n');
}

export default function AlgorithmWorkshop({
  open,
  activeFile,
  code,
  onClose,
  onApplySkeleton,
  onAskMentor,
}: AlgorithmWorkshopProps) {
  const [goal, setGoal] = React.useState('Dire bonjour a une personne puis reutiliser le message.');
  const [inputs, setInputs] = React.useState('Un nom, par exemple "Alice".');
  const [outputs, setOutputs] = React.useState('Un message affiche et une valeur retournee.');
  const [steps, setSteps] = React.useState<AlgoStep[]>([
    { id: 'initial-1', kind: 'action', text: 'Recevoir le nom de la personne.' },
    { id: 'initial-2', kind: 'action', text: 'Construire le message avec ce nom.' },
    { id: 'initial-3', kind: 'output', text: 'Afficher puis renvoyer le message.' },
  ]);
  const [selectedKind, setSelectedKind] = React.useState<AlgoStepKind>('action');
  const [reviewed, setReviewed] = React.useState(false);

  React.useEffect(() => {
    if (open) setReviewed(false);
  }, [open]);

  if (!open) return null;

  const validation = validateAlgorithm(goal, inputs, outputs, steps);
  const skeleton = buildSkeleton(goal, inputs, outputs, steps);

  const updateStep = (id: string, patch: Partial<AlgoStep>) => {
    setSteps((current) => current.map((step) => (step.id === id ? { ...step, ...patch } : step)));
  };

  const moveStep = (id: string, delta: -1 | 1) => {
    setSteps((current) => {
      const index = current.findIndex((step) => step.id === id);
      const target = index + delta;
      if (index < 0 || target < 0 || target >= current.length) return current;
      const next = [...current];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const askMentor = () => {
    onAskMentor?.({
      text: "Verifie cet algorithme avant que je le transforme en code.",
      systemContext: `Atelier algorithmie.
Fichier actif: ${activeFile}
Code actuel:
\`\`\`python
${code || '# vide'}
\`\`\`

Algorithme propose:
${skeleton}

Reponds dans le mentor de droite. Ne donne pas directement tout le code. Signale le premier risque logique, puis propose une seule action UI ou une micro-etape.`,
    });
    onClose();
  };

  return (
    <div
      className="algo-workshop-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Atelier algorithmie"
      onMouseDown={onClose}
    >
      <section className="algo-workshop" onMouseDown={(event) => event.stopPropagation()}>
        <header className="algo-workshop__header">
          <div>
            <p className="algo-workshop__eyebrow">Atelier algorithmie</p>
            <h2>Transformer une idee en plan codable</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Fermer l'atelier algorithmie">
            <span className="material-symbols-outlined">close</span>
          </button>
        </header>

        <div className="algo-workshop__grid">
          <div className="algo-workshop__left">
            <label className="algo-field">
              <span>Objectif</span>
              <textarea value={goal} onChange={(event) => setGoal(event.target.value)} />
            </label>
            <div className="algo-workshop__io">
              <label className="algo-field">
                <span>Entrees</span>
                <textarea value={inputs} onChange={(event) => setInputs(event.target.value)} />
              </label>
              <label className="algo-field">
                <span>Sorties</span>
                <textarea value={outputs} onChange={(event) => setOutputs(event.target.value)} />
              </label>
            </div>

            <div className="algo-kind-picker" aria-label="Type de prochaine etape">
              {(Object.keys(STEP_KIND_META) as AlgoStepKind[]).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => setSelectedKind(kind)}
                  className={selectedKind === kind ? 'algo-kind-picker__btn--active' : ''}
                  title={STEP_KIND_META[kind].hint}
                >
                  <span className="material-symbols-outlined">{STEP_KIND_META[kind].icon}</span>
                  {STEP_KIND_META[kind].label}
                </button>
              ))}
              <button type="button" onClick={() => setSteps((current) => [...current, createStep(selectedKind)])}>
                <span className="material-symbols-outlined">add</span>
                Ajouter
              </button>
            </div>

            <div className="algo-steps">
              {steps.map((step, index) => (
                <div key={step.id} className="algo-step-card">
                  <div className="algo-step-card__badge">
                    <span>{index + 1}</span>
                    <span className="material-symbols-outlined">{STEP_KIND_META[step.kind].icon}</span>
                  </div>
                  <select
                    value={step.kind}
                    onChange={(event) => updateStep(step.id, { kind: event.target.value as AlgoStepKind })}
                    aria-label={`Type de l'etape ${index + 1}`}
                  >
                    {(Object.keys(STEP_KIND_META) as AlgoStepKind[]).map((kind) => (
                      <option key={kind} value={kind}>
                        {STEP_KIND_META[kind].label}
                      </option>
                    ))}
                  </select>
                  <input
                    value={step.text}
                    onChange={(event) => updateStep(step.id, { text: event.target.value })}
                    placeholder="Exemple : verifier si la liste est vide"
                  />
                  <div className="algo-step-card__actions">
                    <button type="button" onClick={() => moveStep(step.id, -1)} aria-label="Monter l'etape">
                      <span className="material-symbols-outlined">keyboard_arrow_up</span>
                    </button>
                    <button type="button" onClick={() => moveStep(step.id, 1)} aria-label="Descendre l'etape">
                      <span className="material-symbols-outlined">keyboard_arrow_down</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSteps((current) => current.filter((item) => item.id !== step.id))}
                      aria-label="Supprimer l'etape"
                    >
                      <span className="material-symbols-outlined">close</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <aside className="algo-workshop__right">
            <div className={`algo-review-card algo-review-card--${validation.status}`}>
              <div className="algo-review-card__status">
                <span className="material-symbols-outlined">
                  {validation.status === 'ready' ? 'check_circle' : 'rule'}
                </span>
                <strong>{validation.status === 'ready' ? 'Plan pret a coder' : 'A clarifier avant code'}</strong>
              </div>
              <div className="algo-review-card__body">
                {(reviewed ? validation.issues : validation.issues.slice(0, 2)).map((issue) => (
                  <p key={issue}>{issue}</p>
                ))}
                {!validation.issues.length &&
                  validation.wins.map((win) => <p key={win}>{win}</p>)}
              </div>
              <button type="button" onClick={() => setReviewed(true)}>
                Verifier le plan
              </button>
            </div>

            <div className="algo-preview">
              <div className="algo-preview__title">
                <span className="material-symbols-outlined">notes</span>
                Commentaires generes
              </div>
              <pre>{skeleton}</pre>
            </div>

            <div className="algo-workshop__actions">
              <button
                type="button"
                className="algo-primary-btn"
                onClick={() => {
                  onApplySkeleton(skeleton);
                  onClose();
                }}
              >
                <span className="material-symbols-outlined">post_add</span>
                Inserer dans le fichier
              </button>
              <button type="button" className="algo-secondary-btn" onClick={askMentor}>
                <span className="material-symbols-outlined">forum</span>
                Faire verifier par le mentor
              </button>
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
}
