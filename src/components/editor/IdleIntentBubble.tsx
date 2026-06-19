import React, { useMemo, useState } from 'react';

type HelpMode = 'hint' | 'guided' | 'exercise';

interface IdleIntentBubbleProps {
  x: number;
  y: number;
  lineIndex: number;
  lineText: string;
  containerWidth: number;
  onClose: () => void;
  onAsk: (question: string) => void;
  onTraceFlow: () => void;
}

const HELP_MODES: Array<{ id: HelpMode; label: string; prompt: string }> = [
  {
    id: 'hint',
    label: 'Indice',
    prompt:
      "Niveau d'aide: donne seulement un indice court. Ne donne pas la solution.",
  },
  {
    id: 'guided',
    label: 'Guide',
    prompt:
      "Niveau d'aide: guide pas a pas avec questions courtes. Ne fais pas tout a ma place.",
  },
  {
    id: 'exercise',
    label: 'Exercice',
    prompt:
      "Niveau d'aide: propose un mini-exercice optionnel de type rewrite, mots caches, puis autonomie complete.",
  },
];

function suggestionsForLine(line: string): Array<{ label: string; prompt: string }> {
  const trimmed = line.trim();
  if (!trimmed) {
    return [
      {
        label: 'Prochaine ligne',
        prompt: 'Je suis sur une ligne vide. Aide-moi a choisir la prochaine ligne utile pour ce projet.',
      },
      {
        label: 'Squelette',
        prompt: 'Aide-moi a transformer mon idee en petites etapes avant de coder.',
      },
    ];
  }
  if (trimmed.startsWith('def ')) {
    return [
      {
        label: 'Parametres',
        prompt: 'Explique le role des parametres de cette fonction dans le fichier.',
      },
      {
        label: 'Exemple appel',
        prompt: 'Aide-moi a creer un appel simple pour tester cette fonction.',
      },
    ];
  }
  if (trimmed.startsWith('return')) {
    return [
      {
        label: 'Retour',
        prompt: 'Explique ce que cette ligne return renvoie et ou la valeur peut etre reutilisee.',
      },
      {
        label: 'Reformuler',
        prompt: 'Propose un exercice pour reecrire cette ligne return avec une petite variation.',
      },
    ];
  }
  if (trimmed.startsWith('print(')) {
    return [
      {
        label: 'Afficher',
        prompt: 'Explique pourquoi cette ligne affiche quelque chose et ce qui apparaitra dans le terminal.',
      },
      {
        label: 'Tester',
        prompt: 'Donne-moi une mini-verification pour comprendre cette ligne print sans recopier betement.',
      },
    ];
  }
  if (/^[A-Za-z_]\w*\s*=/.test(trimmed)) {
    return [
      {
        label: 'Variable',
        prompt: 'Explique ce que cette variable stocke et pourquoi elle est utile dans le flux.',
      },
      {
        label: 'Changer valeur',
        prompt: 'Guide-moi pour changer cette valeur sans casser le reste du code.',
      },
    ];
  }
  return [
    {
      label: 'Comprendre',
      prompt: 'Explique cette ligne dans le contexte du fichier.',
    },
    {
      label: 'Bonne pratique',
      prompt: 'Dis-moi si cette ligne est une bonne pratique et quel risque elle peut creer.',
    },
  ];
}

export default function IdleIntentBubble({
  x,
  y,
  lineIndex,
  lineText,
  containerWidth,
  onClose,
  onAsk,
  onTraceFlow,
}: IdleIntentBubbleProps) {
  const [helpMode, setHelpMode] = useState<HelpMode>('guided');
  const [customIdea, setCustomIdea] = useState('');
  const left = Math.max(12, Math.min(x, containerWidth - 340));
  const choices = useMemo(() => suggestionsForLine(lineText), [lineText]);
  const mode = HELP_MODES.find((item) => item.id === helpMode) ?? HELP_MODES[1];

  const ask = (prompt: string) => {
    onAsk(`${mode.prompt}\n\nDemande: ${prompt}`);
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = customIdea.trim();
    if (!trimmed) return;
    ask(trimmed);
    setCustomIdea('');
  };

  return (
    <div
      className="idle-intent-bubble animate-fade-in"
      style={{ left, top: y }}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <div className="idle-intent-bubble__tail" />
      <div className="idle-intent-bubble__header">
        <div>
          <div className="idle-intent-bubble__kicker">Ligne {lineIndex + 1}</div>
          <h4>Que voulez-vous faire ?</h4>
        </div>
        <button type="button" onClick={onClose} aria-label="Fermer">
          <span className="material-symbols-outlined text-[15px]">close</span>
        </button>
      </div>

      <div className="idle-intent-bubble__modes" aria-label="Niveau d'aide">
        {HELP_MODES.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setHelpMode(item.id)}
            className={item.id === helpMode ? 'idle-intent-bubble__mode--active' : ''}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="idle-intent-bubble__choices">
        {choices.map((choice) => (
          <button key={choice.label} type="button" onClick={() => ask(choice.prompt)}>
            {choice.label}
          </button>
        ))}
        <button type="button" onClick={onTraceFlow}>
          Voir le flux
        </button>
      </div>

      <form className="idle-intent-bubble__form" onSubmit={submit}>
        <input
          value={customIdea}
          onChange={(event) => setCustomIdea(event.target.value)}
          placeholder="Votre idee..."
        />
        <button type="submit" disabled={!customIdea.trim()} aria-label="Envoyer">
          <span className="material-symbols-outlined text-[15px]">send</span>
        </button>
      </form>
    </div>
  );
}
