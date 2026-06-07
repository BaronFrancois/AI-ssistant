import React, { useState } from 'react';

/** "Didactique guide" header button + its explanatory popup. Owns open state. */
export default function DidacticGuidePopup() {
  const [showDocsPopup, setShowDocsPopup] = useState(false);

  return (
    <div className="relative">
      <button
        onClick={() => setShowDocsPopup(!showDocsPopup)}
        className="text-xs text-[#0058bd] flex items-center gap-1 hover:underline cursor-pointer py-1"
      >
        <span className="material-symbols-outlined text-[15px]">school</span>
        <span>Didactique guide</span>
      </button>

      {showDocsPopup && (
        <div className="absolute right-0 top-7 w-[260px] p-3 bg-white border border-[#c2c6d5] rounded-xl shadow-lg z-50 text-xs text-gray-700 font-sans">
          <h4 className="font-semibold text-gray-900 border-b pb-1 mb-1.5 flex items-center gap-1">
            <span className="material-symbols-outlined text-purple-700 text-sm">auto_awesome</span>
            Niveaux Didactiques IA
          </h4>
          <p className="leading-relaxed mb-1.5">
            Le tuteur adapte instantanément son niveau de flemme et ses réponses pour maximiser la
            rétention pédagogique.
          </p>
          <ul className="list-disc pl-4 space-y-1">
            <li><strong>Survol</strong> : résumé de la ligne (instantané).</li>
            <li><strong>Double-clic</strong> : flux d'exécution (IA Gemini).</li>
            <li><strong>Sélection</strong> : décryptage mot à mot (local).</li>
          </ul>
          <p className="mt-2 text-[10px] text-gray-500">
            Réglez le niveau dans le panneau « Apprentissage » à droite.
          </p>
        </div>
      )}
    </div>
  );
}
