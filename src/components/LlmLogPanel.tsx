import React, { useCallback, useEffect, useState } from 'react';

interface LlmLogEntry {
  id: string;
  at: string;
  endpoint: string;
  source: string;
  userQuestion?: string;
  concept?: string;
  output: string;
}

interface LlmLogPanelProps {
  refreshKey?: number;
}

export default function LlmLogPanel({ refreshKey = 0 }: LlmLogPanelProps) {
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<LlmLogEntry[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/llm-log/recent?limit=8');
      if (res.ok) {
        const data = await res.json();
        setEntries(data.entries ?? []);
        setNotice(data.enabled === false ? data.notice ?? null : null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) load();
  }, [open, refreshKey, load]);

  const formatTime = (iso: string) => {
    try {
      return new Date(iso).toLocaleString('fr-FR', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  return (
    <section className="rounded-xl border border-[#2d2d2d] bg-[#131415] overflow-hidden ui-surface--dark">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full px-2.5 py-2 flex items-center justify-between gap-2 bg-transparent border-none cursor-pointer text-left"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="material-symbols-outlined text-[14px] text-gray-500">history</span>
          <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider font-sans">
            Journal LLM
          </span>
        </div>
        <span className="material-symbols-outlined text-[16px] text-gray-500">
          {open ? 'expand_less' : 'expand_more'}
        </span>
      </button>

      {open && (
        <div className="px-2.5 pb-2.5 border-t border-[#2d2d2d]">
          {notice ? (
            <p className="text-[9px] text-amber-500/80 mt-2 mb-2 font-sans leading-snug">
              {notice}
            </p>
          ) : (
            <p className="text-[9px] text-gray-500 mt-2 mb-2 font-sans leading-snug">
              Réponses enregistrées dans{' '}
              <code className="text-gray-400">logs/llm-latest.md</code> — citez ce fichier dans Cursor
              pour en discuter.
            </p>
          )}

          <div className="flex gap-1 mb-2">
            <button
              type="button"
              onClick={load}
              disabled={loading}
              className="ui-skeuo-btn ui-skeuo-btn--sm ui-skeuo-btn--ghost"
            >
              Actualiser
            </button>
          </div>

          <div className="flex flex-col gap-1.5 max-h-[200px] overflow-y-auto">
            {entries.length === 0 && !loading && (
              <p className="text-[10px] text-gray-600 font-sans">Aucun échange enregistré.</p>
            )}
            {entries.map((e) => (
              <div key={e.id} className="rounded-lg border border-[#2d2d2d] bg-[#17181c] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setExpandedId((id) => (id === e.id ? null : e.id))}
                  className="w-full text-left px-2 py-1.5 bg-transparent border-none cursor-pointer font-sans"
                >
                  <div className="text-[9px] text-gray-500">
                    {formatTime(e.at)} · {e.endpoint} · {e.source}
                  </div>
                  <div className="text-[10px] text-gray-300 truncate">
                    {e.userQuestion || e.concept || '—'}
                  </div>
                </button>
                {expandedId === e.id && (
                  <pre className="text-[9px] text-gray-400 whitespace-pre-wrap px-2 pb-2 max-h-32 overflow-y-auto font-mono leading-relaxed border-t border-[#2d2d2d] pt-1.5">
                    {e.output}
                  </pre>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
