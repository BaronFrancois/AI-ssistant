import React, { useState } from 'react';
import { DidacticLevel } from '../../types';

interface BlankPageHelperProps {
  didacticLevel: DidacticLevel;
  onCodeChange: (code: string) => void;
}

/**
 * "Syndrome page blanche" assistant shown on an empty editor: the learner
 * describes a goal and the mentor returns a commented Python skeleton.
 * Owns its own open/input/loading state (was inlined in Editor).
 */
export default function BlankPageHelper({ didacticLevel, onCodeChange }: BlankPageHelperProps) {
  const [showBlankHelper, setShowBlankHelper] = useState(false);
  const [brainstormInput, setBrainstormInput] = useState('');
  const [isBrainstorming, setIsBrainstorming] = useState(false);

  const handleBrainstormSubmit = async () => {
    if (!brainstormInput.trim() || isBrainstorming) return;
    setIsBrainstorming(true);

    try {
      const res = await fetch('/api/gemini/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: '',
          error: '',
          level: didacticLevel,
          userQuestion:
            'Requête : ' +
            brainstormInput +
            "\n\nRenvoie UNIQUEMENT un squelette en Python avec des commentaires (#) expliquant les grandes étapes de l'algorithme. Ne donne PAS le code fonctionnel. Garde ça très simple pour un débutant. Enleve les backticks du markdown de la réponse, réponds directement en python pur.",
          concept: 'Architecture & Algorithmie',
        }),
      });
      const data = await res.json();
      if (data.text) {
        const cleanText = data.text.replace(/```python/g, '').replace(/```/g, '');
        const formatted = cleanText
          .split('\n')
          .map((l: string) =>
            l.trim() !== '' && !l.startsWith('#') && !l.startsWith('"""') && !l.startsWith("'''")
              ? `# ${l}`
              : l
          )
          .join('\n')
          .trim();
        onCodeChange(`"""\nObjectif : ${brainstormInput}\n"""\n\n${formatted}\n\n# À vous de jouer ci-dessous !\n`);
        setShowBlankHelper(false);
        setBrainstormInput('');
      }
    } catch (e) {
      onCodeChange(
        `"""\nObjectif : ${brainstormInput}\n"""\n# Erreur de connexion avec l'AI mentor. Veuillez réessayer en local.\n`
      );
    } finally {
      setIsBrainstorming(false);
    }
  };

  return (
    <div className="absolute top-10 right-10 z-40">
      {!showBlankHelper ? (
        <button
          onClick={() => setShowBlankHelper(true)}
          className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 border border-indigo-500 text-white rounded-full shadow-lg hover:shadow-indigo-500/30 transition-all hover:-translate-y-0.5 group animate-fade-in cursor-pointer"
        >
          <span className="material-symbols-outlined text-lg animate-pulse group-hover:animate-none">psychology</span>
          <span className="text-sm font-semibold whitespace-nowrap">Besoin d'aide pour démarrer ?</span>
        </button>
      ) : (
        <div className="bg-white border border-[#c2c6d5] shadow-2xl rounded-xl p-5 w-96 animate-fade-in origin-top-right">
          <div className="flex justify-between items-center mb-3">
            <h3 className="font-bold text-[#191c1d] flex items-center gap-2">
              <span className="material-symbols-outlined text-[#0058bd]">psychology</span>
              Syndrome page blanche ?
            </h3>
            <button
              onClick={() => setShowBlankHelper(false)}
              className="text-gray-400 hover:text-gray-700 cursor-pointer border-none bg-transparent flex items-center p-0"
            >
              <span className="material-symbols-outlined text-sm">close</span>
            </button>
          </div>
          <p className="text-[11px] text-[#424753] mb-4 leading-relaxed font-sans whitespace-normal break-words">
            Décrivez ce que vous souhaitez accomplir. Votre AIssistant générera un{' '}
            <strong>squelette architectural en commentaires</strong> pour vous guider pas à pas, sans
            écrire le code à votre place !
          </p>
          <div className="flex flex-col gap-2 relative">
            <textarea
              value={brainstormInput}
              onChange={(e) => setBrainstormInput(e.target.value)}
              disabled={isBrainstorming}
              placeholder="Ex: Je veux lire un fichier CSV, filtrer les colonnes et afficher une moyenne..."
              className="w-full text-sm p-3 bg-[#f3f4f5] border border-[#c2c6d5] rounded-lg focus:outline-[#0058bd] focus:bg-white resize-none h-24 text-[#191c1d] font-sans"
            />
            <button
              onClick={handleBrainstormSubmit}
              disabled={isBrainstorming || !brainstormInput.trim()}
              className="w-full bg-[#0058bd] hover:bg-blue-700 disabled:bg-gray-400 text-white font-semibold text-sm py-2.5 rounded-lg flex items-center justify-center gap-2 transition cursor-pointer border-none"
            >
              {isBrainstorming ? (
                <>
                  <span className="material-symbols-outlined animate-spin text-sm">autorenew</span>
                  Réflexion en cours...
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined text-sm">account_tree</span>
                  Générer l'architecture
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
