import React, { useRef, useState } from 'react';
import { PROJECT_TEMPLATES, ProjectTemplate, readImportedFolder } from '../lib/projectTemplates';

type Step = 'welcome' | 'idea' | 'suggestions';

interface ProjectOnboardingProps {
  onComplete: (files: Record<string, string>, activeFile: string, projectLabel: string) => void;
  onSkip: () => void;
}

export default function ProjectOnboarding({ onComplete, onSkip }: ProjectOnboardingProps) {
  const [step, setStep] = useState<Step>('welcome');
  const [idea, setIdea] = useState('');
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const folderRef = useRef<HTMLInputElement>(null);

  const startFromTemplate = (tpl: ProjectTemplate) => {
    const first = Object.keys(tpl.files)[0] ?? 'main.py';
    onComplete(tpl.files, first, tpl.title);
  };

  const startFromIdea = async () => {
    if (!idea.trim() || loading) return;
    setLoading(true);
    try {
      const res = await fetch('/api/gemini/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: '',
          error: '',
          level: 3,
          userQuestion: `L'élève veut travailler sur ce projet : "${idea.trim()}".
Génère UNIQUEMENT un fichier main.py avec :
- un docstring en tête résumant l'objectif
- des commentaires # expliquant les grandes étapes (pas de code fonctionnel complet)
- une ligne "# À vous de jouer" à la fin
Pas de markdown, pas de backticks.`,
          concept: 'Nouveau projet',
        }),
      });
      const data = await res.json();
      let content = data.text || `# Objectif : ${idea.trim()}\n\n# Étape 1 : ...\n# À vous de jouer\n`;
      content = content.replace(/```python/g, '').replace(/```/g, '').trim();
      onComplete({ 'main.py': content }, 'main.py', idea.trim().slice(0, 40));
    } catch {
      onComplete(
        {
          'main.py': `"""\nObjectif : ${idea.trim()}\n"""\n\n# Décrivez les étapes ici\n# À vous de jouer\n`,
        },
        'main.py',
        idea.trim().slice(0, 40)
      );
    } finally {
      setLoading(false);
    }
  };

  const handleFolderPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = e.target.files;
    if (!list?.length) return;
    setImporting(true);
    try {
      const files = await readImportedFolder(list);
      if (Object.keys(files).length === 0) {
        alert('Aucun fichier .py, .csv ou .txt trouvé dans ce dossier.');
        return;
      }
      const first = files['main.py'] ? 'main.py' : Object.keys(files)[0];
      onComplete(files, first, 'Projet importé');
    } finally {
      setImporting(false);
      e.target.value = '';
    }
  };

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto font-sans">
        <div className="p-6 border-b border-gray-100">
          <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <span className="material-symbols-outlined text-[#0058bd]">rocket_launch</span>
            Bienvenue dans AIssistant
          </h2>
          <p className="text-sm text-gray-600 mt-2">
            Comment souhaitez-vous apprendre aujourd'hui ?
          </p>
        </div>

        <div className="p-6">
          {step === 'welcome' && (
            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={() => setStep('idea')}
                className="text-left p-4 rounded-xl border-2 border-[#0058bd]/30 hover:border-[#0058bd] hover:bg-blue-50/50 transition-all cursor-pointer bg-white"
              >
                <span className="material-symbols-outlined text-[#0058bd] mb-1">lightbulb</span>
                <strong className="block text-gray-900">J'ai un projet en tête</strong>
                <span className="text-sm text-gray-600">Décrivez votre idée ou importez un dossier existant.</span>
              </button>
              <button
                type="button"
                onClick={() => setStep('suggestions')}
                className="text-left p-4 rounded-xl border-2 border-gray-200 hover:border-purple-400 hover:bg-purple-50/30 transition-all cursor-pointer bg-white"
              >
                <span className="material-symbols-outlined text-purple-600 mb-1">explore</span>
                <strong className="block text-gray-900">Proposez-moi des idées</strong>
                <span className="text-sm text-gray-600">Parcours guidés pour débuter, comme un assistant de code.</span>
              </button>
              <button
                type="button"
                onClick={onSkip}
                className="text-sm text-gray-500 hover:text-gray-800 bg-transparent border-none cursor-pointer mt-2"
              >
                Continuer avec le tutoriel par défaut →
              </button>
            </div>
          )}

          {step === 'idea' && (
            <div className="flex flex-col gap-3">
              <label className="text-sm font-semibold text-gray-800">Décrivez votre projet</label>
              <textarea
                value={idea}
                onChange={(e) => setIdea(e.target.value)}
                placeholder="Ex : un script qui lit mes notes et compte les mots par jour…"
                className="w-full h-24 text-sm border border-gray-200 rounded-lg p-3 focus:outline-none focus:border-[#0058bd] resize-none"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={startFromIdea}
                  disabled={loading || !idea.trim()}
                  className="flex-1 py-2.5 bg-[#0058bd] text-white text-sm font-semibold rounded-lg border-none cursor-pointer disabled:opacity-40"
                >
                  {loading ? 'Préparation…' : 'Créer mon espace'}
                </button>
                <button
                  type="button"
                  onClick={() => folderRef.current?.click()}
                  disabled={importing}
                  className="py-2.5 px-4 bg-gray-100 hover:bg-gray-200 text-gray-800 text-sm rounded-lg border border-gray-200 cursor-pointer flex items-center gap-1"
                >
                  <span className="material-symbols-outlined text-[18px]">folder_open</span>
                  {importing ? 'Import…' : 'Importer un dossier'}
                </button>
                <input
                  ref={folderRef}
                  type="file"
                  className="hidden"
                  multiple
                  // @ts-expect-error webkitdirectory non typé partout
                  webkitdirectory=""
                  onChange={handleFolderPick}
                />
              </div>
              <button type="button" onClick={() => setStep('welcome')} className="text-xs text-gray-500 bg-transparent border-none cursor-pointer">
                ← Retour
              </button>
            </div>
          )}

          {step === 'suggestions' && (
            <div className="flex flex-col gap-2">
              <p className="text-sm text-gray-600 mb-1">Choisissez un point de départ :</p>
              {PROJECT_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => startFromTemplate(tpl)}
                  className="text-left p-3 rounded-xl border border-gray-200 hover:border-emerald-400 hover:bg-emerald-50/40 cursor-pointer flex gap-3 items-start bg-white"
                >
                  <span className="material-symbols-outlined text-emerald-600 mt-0.5">{tpl.icon}</span>
                  <span>
                    <strong className="block text-sm text-gray-900">{tpl.title}</strong>
                    <span className="text-xs text-gray-600">{tpl.description}</span>
                  </span>
                </button>
              ))}
              <button type="button" onClick={() => setStep('welcome')} className="text-xs text-gray-500 bg-transparent border-none cursor-pointer mt-2">
                ← Retour
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
