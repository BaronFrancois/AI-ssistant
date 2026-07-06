import React, { useEffect, useRef } from 'react';

interface DidacticGuidePopupProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function DidacticGuidePopup({ open, onOpenChange }: DidacticGuidePopupProps) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) onOpenChange(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onOpenChange(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onOpenChange]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => onOpenChange(!open)}
        className="text-xs text-[#0058bd] flex items-center gap-1 hover:underline cursor-pointer py-1"
        aria-expanded={open}
      >
        <span className="material-symbols-outlined text-[15px]">school</span>
        <span>Aide</span>
      </button>

      {open && (
        <div className="absolute right-0 top-7 w-[260px] p-3 bg-white border border-[#c2c6d5] rounded-xl shadow-lg z-50 text-xs text-gray-700 font-sans">
          <div className="flex items-start justify-between gap-2 border-b pb-1 mb-1.5">
            <h4 className="font-semibold text-gray-900 flex items-center gap-1">
              <span className="material-symbols-outlined text-purple-700 text-sm">auto_awesome</span>
              Aides disponibles
            </h4>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="text-gray-400 hover:text-gray-700 bg-transparent border-none cursor-pointer p-0"
              aria-label="Fermer l'aide"
            >
              <span className="material-symbols-outlined text-[15px]">close</span>
            </button>
          </div>
          <div className="space-y-1.5 leading-relaxed">
            <p>
              <strong>Survol</strong> : resume une ligne.
            </p>
            <p>
              <strong>Selection</strong> : explique le passage choisi.
            </p>
            <p>
              <strong>Double-clic</strong> : suit le code pas à pas.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
