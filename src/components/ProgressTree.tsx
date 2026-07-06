import React from 'react';
import { MasteryConcept } from '../types';
import {
  PYTHON_SKILL_MODULES,
  StepCompletionRecord,
  getGlobalMasteryPercent,
  getModuleMasteryPercent,
  HELP_CREDIT,
} from '../lib/curriculum/skillTree';
import { GLOBAL_OBJECTIVES } from '../lib/curriculum/objectives';

interface ProgressTreeProps {
  concepts: MasteryConcept[];
  stepProgress: StepCompletionRecord[];
  onBackToCode: () => void;
  onToggleConcept: (id: string) => void;
}

interface SkillDomain {
  id: string;
  title: string;
  subtitle: string;
  summary: string;
  icon: string;
  accent: string;
  moduleIds: string[];
  x: number;
  y: number;
}

const SKILL_DOMAINS: SkillDomain[] = [
  {
    id: 'foundations',
    title: 'Bases Python',
    subtitle: 'Lire, nommer, choisir, répéter',
    summary: 'Le socle pour ne plus regarder une page blanche sans savoir par où commencer.',
    icon: 'foundation',
    accent: '#38bdf8',
    moduleIds: ['syntax-basics', 'variables', 'control-flow', 'collections'],
    x: 18,
    y: 34,
  },
  {
    id: 'craft',
    title: 'Projet structure',
    subtitle: 'Fonctions, fichiers, objets, modules',
    summary: 'Transformer des bouts de script en petit projet comprehensible.',
    icon: 'account_tree',
    accent: '#a78bfa',
    moduleIds: ['functions', 'files-errors', 'oop', 'modules-packaging'],
    x: 35,
    y: 70,
  },
  {
    id: 'reliability',
    title: 'Fiabilité',
    subtitle: 'Types, tests, TDD, debug',
    summary: 'Apprendre a prouver, diagnostiquer et refactorer sans casser.',
    icon: 'verified',
    accent: '#f59e0b',
    moduleIds: ['typing-contracts', 'tests-tdd', 'debug-quality'],
    x: 63,
    y: 70,
  },
  {
    id: 'applied',
    title: 'Python appliqué',
    subtitle: 'Data, API, async',
    summary: 'Brancher Python au monde reel : fichiers, services web et traitements longs.',
    icon: 'hub',
    accent: '#34d399',
    moduleIds: ['data-python', 'web-api', 'async-python'],
    x: 82,
    y: 34,
  },
  {
    id: 'production',
    title: 'Production',
    subtitle: 'DB, frameworks, deploy',
    summary: 'Le passage preprod : données persistantes, service web, CI/CD, monitoring.',
    icon: 'rocket_launch',
    accent: '#fb7185',
    moduleIds: ['databases', 'frameworks-deploy'],
    x: 50,
    y: 14,
  },
];

type DomainId = string;

function PythonConstellationMark() {
  return (
    <svg viewBox="0 0 220 220" className="h-44 w-44 opacity-75" aria-hidden="true">
      <defs>
        <filter id="python-glow">
          <feGaussianBlur stdDeviation="3.5" result="coloredBlur" />
          <feMerge>
            <feMergeNode in="coloredBlur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <path
        d="M108 22c-35 0-48 12-48 36v20h54c15 0 28 12 28 27v20H82c-31 0-50 18-50 48 0 17 7 27 22 27h34v-28c0-22 15-38 38-38h40c22 0 34-13 34-35V61c0-25-14-39-45-39h-47Z"
        fill="none"
        stroke="#38bdf8"
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
        filter="url(#python-glow)"
      />
      <path
        d="M112 198c35 0 48-12 48-36v-20h-54c-15 0-28-12-28-27V95h60c31 0 50-18 50-48 0-17-7-27-22-27h-34v28c0 22-15 38-38 38H54c-22 0-34 13-34 35v38c0 25 14 39 45 39h47Z"
        fill="none"
        stroke="#facc15"
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.92"
        filter="url(#python-glow)"
      />
      <circle cx="88" cy="53" r="5" fill="#e0f2fe" />
      <circle cx="132" cy="167" r="5" fill="#fef3c7" />
    </svg>
  );
}

function statusLabel(mastered: boolean, current: boolean, prereqOk: boolean) {
  if (mastered) return 'Maîtrise';
  if (current) return 'En cours';
  if (prereqOk) return 'Pret';
  return 'À découvrir';
}

function statusClasses(mastered: boolean, current: boolean, prereqOk: boolean) {
  if (mastered) return 'border-emerald-400/70 bg-emerald-400/12 text-emerald-100';
  if (current) return 'border-amber-300/80 bg-amber-300/15 text-amber-100';
  if (prereqOk) return 'border-sky-300/45 bg-sky-300/10 text-sky-100';
  return 'border-white/12 bg-white/[0.04] text-slate-300';
}

export default function ProgressTree({
  concepts,
  stepProgress,
  onBackToCode,
}: ProgressTreeProps) {
  const progressPercent = getGlobalMasteryPercent(stepProgress);
  const [selectedDomainId, setSelectedDomainId] = React.useState<DomainId>('foundations');
  const [selectedModuleId, setSelectedModuleId] = React.useState('syntax-basics');

  const stepById = React.useMemo(
    () =>
      new Map(
        GLOBAL_OBJECTIVES.flatMap((objective) =>
          objective.steps.map((step) => [step.id, step] as const)
        )
      ),
    []
  );

  const modules = React.useMemo(
    () =>
      PYTHON_SKILL_MODULES.map((mod) => {
        const { credited, max, ratio } = getModuleMasteryPercent(mod.id, stepProgress);
        const prereqOk =
          !mod.prerequisites?.length ||
          mod.prerequisites.every((p) => concepts.find((c) => c.id === p)?.mastered);
        const mastered = ratio >= 0.85;
        const inProgress = credited > 0 && !mastered;
        return {
          ...mod,
          credited,
          max,
          ratio,
          prereqOk,
          mastered,
          inProgress,
          current: prereqOk && !mastered,
        };
      }),
    [concepts, stepProgress]
  );

  const moduleById = React.useMemo(
    () => new Map(modules.map((module) => [module.id, module] as const)),
    [modules]
  );

  const selectedDomain =
    SKILL_DOMAINS.find((domain) => domain.id === selectedDomainId) ?? SKILL_DOMAINS[0];
  const selectedModules = selectedDomain.moduleIds
    .map((id) => moduleById.get(id))
    .filter(Boolean);

  const selectedModule =
    moduleById.get(selectedModuleId) ?? selectedModules[0] ?? modules[0];

  React.useEffect(() => {
    if (!selectedDomain.moduleIds.includes(selectedModuleId)) {
      const next =
        selectedModules.find((module) => module?.current)?.id ??
        selectedModules[0]?.id ??
        'syntax-basics';
      setSelectedModuleId(next);
    }
  }, [selectedDomain.moduleIds, selectedModuleId, selectedModules]);

  const activeCount = modules.filter((m) => m.mastered).length;
  const nextModule = modules.find((m) => m.current) ?? modules.find((m) => !m.mastered) ?? modules[0];
  const nextStepId = nextModule?.stepIds.find((stepId) => !stepProgress.some((r) => r.stepId === stepId));
  const nextStep = nextStepId ? stepById.get(nextStepId) : null;

  const domainStats = (domain: (typeof SKILL_DOMAINS)[number]) => {
    const domainModules = domain.moduleIds.map((id) => moduleById.get(id)).filter(Boolean);
    const max = domainModules.reduce((sum, mod) => sum + (mod?.max ?? 0), 0);
    const credited = domainModules.reduce((sum, mod) => sum + (mod?.credited ?? 0), 0);
    return {
      credited,
      max,
      ratio: max > 0 ? credited / max : 0,
      mastered: domainModules.filter((mod) => mod?.mastered).length,
      total: domainModules.length,
    };
  };

  const selectDomain = (domain: (typeof SKILL_DOMAINS)[number]) => {
    setSelectedDomainId(domain.id);
    const domainModules = domain.moduleIds.map((id) => moduleById.get(id)).filter(Boolean);
    const next =
      domainModules.find((module) => module?.current)?.id ??
      domainModules[0]?.id ??
      'syntax-basics';
    setSelectedModuleId(next);
  };

  return (
    <div className="progress-tree h-full overflow-y-auto p-4 md:p-6 flex flex-col gap-5 font-sans">
      <header className="flex flex-col gap-4 border-b border-white/10 pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={onBackToCode}
            className="flex items-center gap-1.5 rounded-lg bg-white/7 px-3 py-2 text-xs font-semibold text-slate-200 ring-1 ring-white/10 transition hover:bg-white/12 focus:outline-none focus:ring-2 focus:ring-sky-300"
          >
            <span className="material-symbols-outlined text-sm">arrow_back</span>
            Retour éditeur
          </button>
          <div className="h-7 w-px bg-white/12" />
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight text-white">
              <span className="material-symbols-outlined text-sky-300">auto_awesome</span>
              Carte des compétences Python
            </h1>
            <p className="text-xs text-slate-400">
              Vue globale, zoom par domaine, puis jalons concrets dans le code.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 rounded-lg border border-white/10 bg-black/24 px-4 py-3">
          <div className="text-right">
            <span className="block text-[10px] font-bold uppercase text-slate-400">Maîtrise</span>
            <span className="text-xl font-black text-sky-300">{progressPercent}%</span>
          </div>
          <div className="h-2 w-28 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-sky-300 transition-all duration-700"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <div className="hidden text-xs text-slate-400 sm:block">
            {activeCount} / {modules.length} modules maîtrisés
          </div>
        </div>
      </header>

      <section className="grid items-start gap-5 xl:grid-cols-[minmax(620px,1fr)_390px]">
        <div className="relative min-h-[520px] overflow-hidden rounded-lg border border-white/10 bg-[#090d1a] p-4 shadow-2xl shadow-black/30">
          <div
            className="absolute inset-0 opacity-60"
            aria-hidden="true"
            style={{
              backgroundImage:
                'radial-gradient(circle at 10% 18%, rgba(255,255,255,0.32) 0 1px, transparent 1.5px), radial-gradient(circle at 82% 24%, rgba(56,189,248,0.55) 0 1px, transparent 1.5px), radial-gradient(circle at 28% 78%, rgba(250,204,21,0.5) 0 1px, transparent 1.5px), radial-gradient(circle at 70% 70%, rgba(167,139,250,0.45) 0 1px, transparent 1.5px)',
              backgroundSize: '130px 120px, 170px 150px, 190px 160px, 230px 190px',
            }}
          />

          <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <path d="M18 34 L50 14 L82 34 L63 78 L35 78 Z" fill="none" stroke="rgba(148,163,184,0.18)" strokeWidth="0.22" />
            {SKILL_DOMAINS.map((domain) => {
              const stats = domainStats(domain);
              const selected = domain.id === selectedDomain.id;
              return (
                <line
                  key={domain.id}
                  x1="50"
                  y1="49"
                  x2={domain.x}
                  y2={domain.y}
                  stroke={selected ? domain.accent : 'rgba(148,163,184,0.26)'}
                  strokeWidth={selected ? 0.42 : 0.18 + stats.ratio * 0.2}
                />
              );
            })}
          </svg>

          <div className="absolute left-1/2 top-[49%] flex -translate-x-1/2 -translate-y-1/2 flex-col items-center">
            <PythonConstellationMark />
          </div>

          {SKILL_DOMAINS.map((domain) => {
            const stats = domainStats(domain);
            const selected = domain.id === selectedDomain.id;
            return (
              <button
                key={domain.id}
                type="button"
                onClick={() => selectDomain(domain)}
                className={`absolute min-w-[142px] -translate-x-1/2 -translate-y-1/2 rounded-lg border px-3 py-2 text-left shadow-lg backdrop-blur transition focus:outline-none focus:ring-2 ${
                  selected
                    ? 'bg-white/12 text-white shadow-black/30'
                    : 'bg-black/30 text-slate-200 hover:bg-white/8'
                }`}
                style={{
                  left: `${domain.x}%`,
                  top: `${domain.y}%`,
                  borderColor: selected ? domain.accent : 'rgba(255,255,255,0.14)',
                }}
              >
                <div className="flex items-center gap-2">
                  <span
                    className="material-symbols-outlined rounded-full p-1 text-[17px]"
                    style={{ color: domain.accent, backgroundColor: `${domain.accent}18` }}
                  >
                    {domain.icon}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-black">{domain.title}</div>
                    <div className="truncate text-[10px] text-slate-400">{domain.subtitle}</div>
                  </div>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${Math.round(stats.ratio * 100)}%`, backgroundColor: domain.accent }}
                  />
                </div>
              </button>
            );
          })}

          <div className="absolute bottom-4 left-4 right-4 grid gap-3 rounded-lg border border-white/10 bg-black/35 p-3 backdrop-blur md:grid-cols-[1fr_auto]">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">Prochaine action</div>
              <p className="mt-1 text-sm font-semibold text-white">{nextStep?.title ?? nextModule?.title}</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                {nextStep?.instruction ?? 'Choisissez un domaine pour explorer les jalons disponibles.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const domain = SKILL_DOMAINS.find((d) => d.moduleIds.includes(nextModule?.id ?? ''));
                if (domain) selectDomain(domain);
                if (nextModule) setSelectedModuleId(nextModule.id);
              }}
              className="self-end rounded-lg bg-sky-400 px-4 py-2 text-xs font-black text-slate-950 transition hover:bg-sky-300 focus:outline-none focus:ring-2 focus:ring-sky-200"
            >
              Voir le chemin
            </button>
          </div>
        </div>

        <aside className="rounded-lg border border-white/10 bg-[#0b1020] p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">Domaine actif</div>
              <h2 className="mt-1 text-lg font-black text-white">{selectedDomain.title}</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">{selectedDomain.summary}</p>
            </div>
            <span
              className="material-symbols-outlined rounded-lg border p-2"
              style={{ color: selectedDomain.accent, borderColor: `${selectedDomain.accent}55`, backgroundColor: `${selectedDomain.accent}12` }}
            >
              {selectedDomain.icon}
            </span>
          </div>

          <div className="mt-4 rounded-lg border border-white/10 bg-black/18 p-3">
            <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">
              Zoom compétences
            </div>
            <div className="mt-3 grid gap-2">
              {selectedModules.map((module) => {
                if (!module) return null;
                const selected = module.id === selectedModule?.id;
                return (
                  <button
                    key={module.id}
                    type="button"
                    onClick={() => setSelectedModuleId(module.id)}
                    className={`rounded-lg border p-2.5 text-left transition focus:outline-none focus:ring-2 ${
                      selected ? 'bg-white/12 text-white' : 'bg-white/[0.035] text-slate-300 hover:bg-white/[0.07]'
                    }`}
                    style={{
                      borderColor: selected ? selectedDomain.accent : 'rgba(255,255,255,0.11)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black">{module.title}</span>
                      <span className="text-[10px] font-bold text-slate-400">{Math.round(module.ratio * 100)}%</span>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${module.ratio * 100}%`, backgroundColor: selectedDomain.accent }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {selectedModule && (
            <div className="mt-5 rounded-lg border border-white/10 bg-black/20 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">Module sélectionné</div>
                  <h3 className="mt-1 text-base font-black text-white">{selectedModule.title}</h3>
                </div>
                <span
                  className={`rounded-full border px-2 py-1 text-[10px] font-black uppercase ${statusClasses(
                    selectedModule.mastered,
                    selectedModule.current,
                    selectedModule.prereqOk
                  )}`}
                >
                  {statusLabel(selectedModule.mastered, selectedModule.current, selectedModule.prereqOk)}
                </span>
              </div>

              <p className="mt-3 text-xs leading-relaxed text-slate-300">{selectedModule.description}</p>

              <p className="mt-2 flex items-start gap-1.5 text-[11px] font-semibold text-emerald-200/90">
                <span className="material-symbols-outlined text-[14px] mt-px">target</span>
                {selectedModule.goal}
              </p>

              <div className="mt-4">
                <div className="flex justify-between text-[10px] text-slate-500">
                  <span>Crédit obtenu</span>
                  <span>{selectedModule.credited.toFixed(1)} / {selectedModule.max} %</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${selectedModule.ratio * 100}%`, backgroundColor: selectedDomain.accent }}
                  />
                </div>
              </div>

              <div className="mt-4">
                <div className="flex items-center justify-between">
                  <div className="text-[10px] font-bold uppercase text-slate-500">Sous-compétences</div>
                  <span className="text-[10px] font-bold text-slate-500">{selectedModule.topics.length}</span>
                </div>
                <div className="mt-2 flex flex-col gap-1.5">
                  {selectedModule.topics.map((topic) => (
                    <div
                      key={topic.name}
                      className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5"
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className="material-symbols-outlined text-[13px]"
                          style={{ color: selectedDomain.accent }}
                        >
                          check_circle
                        </span>
                        <span className="text-[11px] font-bold text-slate-100">{topic.name}</span>
                      </div>
                      <p className="mt-0.5 pl-[19px] text-[10px] leading-snug text-slate-400">
                        {topic.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {selectedModule && (
            <div className="mt-4">
              <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">Jalons détaillés</div>
              <div className="flex max-h-[286px] flex-col gap-2 overflow-y-auto pr-1">
                {selectedModule.stepIds.map((stepId) => {
                  const step = stepById.get(stepId);
                  const rec = stepProgress.find((r) => r.stepId === stepId);
                  return (
                    <button
                      key={stepId}
                      type="button"
                      className={`rounded-lg border p-3 text-left transition focus:outline-none focus:ring-2 ${
                        rec
                          ? 'border-emerald-400/35 bg-emerald-400/8'
                          : 'border-white/10 bg-black/16 hover:bg-white/[0.06]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-white">{step?.title ?? stepId}</span>
                        <span className="text-[10px] font-bold text-slate-400">
                          {rec ? `${Math.round(HELP_CREDIT[rec.helpLevel] * 100)}%` : 'à faire'}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{step?.instruction}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </aside>
      </section>
      <footer className="mt-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-[11px] leading-relaxed text-slate-400">
        <span className="font-bold text-slate-300">Et après cet arbre ?</span>{' '}
        Ces bases ouvrent plusieurs chemins : données &amp; data science (pandas), web (FastAPI, Django),
        automatisation de taches, outils en ligne de commande ou jeux (pygame). La meilleure suite :
        un petit projet concret dans le domaine qui vous attire.
      </footer>
    </div>
  );
}
