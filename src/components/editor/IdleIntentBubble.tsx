import React, { useMemo, useState } from 'react';

type IntentMode = 'understand' | 'guided-next' | 'solo';

interface IdleIntentBubbleProps {
  x: number;
  y: number;
  lineIndex: number;
  lineText: string;
  containerWidth: number;
  onClose: () => void;
  onAsk: (question: string) => void;
}

const INTENT_MODES: Array<{
  id: IntentMode;
  label: string;
  description: string;
  prompt: string;
  accent: 'calm' | 'guided' | 'solo';
}> = [
  {
    id: 'understand',
    label: 'Comprendre ici',
    description: "Revenir sur cette ligne avant d'avancer.",
    prompt:
      "Profil d'aide: prudent. Commence par expliquer le code actuel, puis propose seulement ensuite une seule action UI possible comme ouvrir le flux, lancer un mini-exercice ou reformuler la ligne.",
    accent: 'calm',
  },
  {
    id: 'guided-next',
    label: 'Avancer guidé',
    description: 'Passer à la suite avec un filet de sécurité.',
    prompt:
      "Profil d'aide: exploration accompagnee. Aide-moi a passer a l'étape suivante avec une consigne claire et une seule action UI à faire maintenant, sans faire tout le travail a ma place.",
    accent: 'guided',
  },
  {
    id: 'solo',
    label: 'Je tente seul',
    description: "Fermer l'aide. Je reviendrai si je bloque.",
    prompt: '',
    accent: 'solo',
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
        prompt: 'Aide-moi a transformer mon idée en petites étapes avant de coder.',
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
        prompt: 'Aide-moi a créer un appel simple pour tester cette fonction.',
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
      prompt: 'Dis-moi si cette ligne est une bonne pratique et quel risque elle peut créer.',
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
}: IdleIntentBubbleProps) {
  const [customIdea, setCustomIdea] = useState('');
  const left = Math.max(24, Math.min(x + 18, containerWidth - 356));
  const lineIntent = useMemo(() => suggestionsForLine(lineText)[0], [lineText]);

  const ask = (intent: (typeof INTENT_MODES)[number], prompt?: string) => {
    if (intent.id === 'solo') {
      onClose();
      return;
    }
    const demand = prompt ?? lineIntent.prompt;
    onAsk(
      `${intent.prompt}\n\nDemande: ${demand}\n\nRegle UI: terminé par une seule action concrete dans l'interface si c'est utile.`
    );
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = customIdea.trim();
    if (!trimmed) return;
    ask(INTENT_MODES[1], trimmed);
    setCustomIdea('');
  };

  return (
    <div
      className="idle-intent-bubble"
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

      <div className="idle-intent-bubble__intents" aria-label="Choisir le type d'aide">
        {INTENT_MODES.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => ask(item)}
            className={`idle-intent-bubble__intent idle-intent-bubble__intent--${item.accent}`}
          >
            <span>{item.label}</span>
            <small>{item.description}</small>
          </button>
        ))}
      </div>

      <form className="idle-intent-bubble__form" onSubmit={submit}>
        <input
          value={customIdea}
          onChange={(event) => setCustomIdea(event.target.value)}
          placeholder="Votre idée..."
        />
        <button type="submit" disabled={!customIdea.trim()} aria-label="Envoyer">
          <span className="material-symbols-outlined text-[15px]">send</span>
        </button>
      </form>
    </div>
  );
}
