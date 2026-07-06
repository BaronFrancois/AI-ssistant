import React from 'react';

/**
 * Atelier algorithmie — version « blocs reliables + pseudo-code ».
 *
 * L'élève compose un plan en BLOCS (action, si, sinon, boucle, définir,
 * afficher, retourner). Les conditions se construisent avec des CLAUSES logiques
 * reliees par ET / OU (le « if / true / and » relie). L'imbrication se regle par
 * l'indentation des blocs. A droite, le plan se traduit en LANGAGE D'ALGO
 * (pseudo-code francais) — volontairement PAS en Python : c'est a la personne de
 * le traduire elle-meme, ligne par ligne. C'est la qu'on apprend.
 */

type BlockType = 'action' | 'set' | 'condition' | 'else' | 'loop' | 'output' | 'return';

interface Clause {
  id: string;
  left: string;
  op: string;
  right: string;
  join: 'ET' | 'OU';
}

interface AlgoBlock {
  id: string;
  type: BlockType;
  command: string;
  text: string;
  indent: number;
  clauses?: Clause[];
}

interface AlgorithmWorkshopProps {
  open: boolean;
  activeFile: string;
  code: string;
  onClose: () => void;
  onApplySkeleton: (skeleton: string) => void;
  onAskMentor?: (request: { text: string; systemContext?: string }) => void;
}

const BLOCK_META: Record<
  BlockType,
  { label: string; icon: string; command: string; accent: string; hint: string }
> = {
  action: { label: 'Action', icon: 'bolt', command: 'ACTION', accent: '#0ea5e9', hint: 'Faire une chose précise.' },
  set: { label: 'Définir', icon: 'data_object', command: 'DÉFINIR', accent: '#6366f1', hint: 'Créer / changer une valeur.' },
  condition: { label: 'Si', icon: 'alt_route', command: 'SI', accent: '#f59e0b', hint: 'Choisir selon une condition.' },
  else: { label: 'Sinon', icon: 'call_split', command: 'SINON', accent: '#f59e0b', hint: "L'autre cas du Si." },
  loop: { label: 'Boucle', icon: 'sync', command: 'POUR CHAQUE', accent: '#22c55e', hint: 'Répéter sur des elements.' },
  output: { label: 'Afficher', icon: 'print', command: 'AFFICHER', accent: '#14b8a6', hint: 'Montrer un résultat.' },
  return: { label: 'Retourner', icon: 'undo', command: 'RETOURNER', accent: '#ec4899', hint: 'Renvoyer une valeur.' },
};

const CLAUSE_OPS = ['=', '!=', '<', '>', '<=', '>=', 'est vrai', 'est faux', 'est vide', 'contient'];
const UNARY_OPS = new Set(['est vrai', 'est faux', 'est vide']);

const uid = () => `${Date.now()}-${Math.random().toString(16).slice(2)}`;

function createBlock(type: BlockType): AlgoBlock {
  const base: AlgoBlock = { id: uid(), type, command: BLOCK_META[type].command, text: '', indent: 0 };
  if (type === 'condition') {
    base.clauses = [{ id: uid(), left: '', op: '=', right: '', join: 'ET' }];
  }
  return base;
}

const DEFAULT_BLOCKS: AlgoBlock[] = [
  { id: uid(), type: 'set', command: 'DÉFINIR', text: 'nom <- donnée reçue', indent: 0 },
  {
    id: uid(),
    type: 'condition',
    command: 'SI',
    text: '',
    indent: 0,
    clauses: [{ id: uid(), left: 'nom', op: 'est vide', right: '', join: 'ET' }],
  },
  { id: uid(), type: 'output', command: 'AFFICHER', text: '"Bonjour, inconnu !"', indent: 1 },
  { id: uid(), type: 'else', command: 'SINON', text: '', indent: 0 },
  { id: uid(), type: 'set', command: 'DÉFINIR', text: 'message <- "Bonjour " + nom', indent: 1 },
  { id: uid(), type: 'output', command: 'AFFICHER', text: 'message', indent: 1 },
  { id: uid(), type: 'return', command: 'RETOURNER', text: 'message', indent: 0 },
];

function renderClause(c: Clause): string {
  const left = c.left.trim() || '…';
  if (UNARY_OPS.has(c.op)) return `${left} ${c.op}`;
  const right = c.right.trim() || '…';
  return `${left} ${c.op} ${right}`;
}

function renderCondition(b: AlgoBlock): string {
  const clauses = (b.clauses ?? []).filter((c) => c.left.trim() || c.right.trim());
  if (!clauses.length) return b.text.trim() || '(condition)';
  return clauses
    .map((c, i) => (i === 0 ? renderClause(c) : `${c.join} ${renderClause(c)}`))
    .join(' ');
}

function blockLine(b: AlgoBlock): string {
  switch (b.type) {
    case 'condition':
      return `SI ${renderCondition(b)} ALORS`;
    case 'else':
      return 'SINON';
    case 'loop':
      return `${[b.command.trim(), b.text.trim()].filter(Boolean).join(' ')} FAIRE`;
    case 'set':
      return [b.command.trim(), b.text.trim()].filter(Boolean).join(' ') || 'DÉFINIR …';
    case 'output':
      return `AFFICHER ${b.text.trim() || '…'}`;
    case 'return':
      return `RETOURNER ${b.text.trim() || '…'}`;
    default:
      return b.text.trim() || b.command.trim() || 'ACTION …';
  }
}

function buildPseudo(blocks: AlgoBlock[]): string {
  const lines: string[] = ['DÉBUT'];
  const stack: { indent: number; kind: 'condition' | 'loop' }[] = [];
  const pad = (indent: number) => '  '.repeat(1 + Math.max(0, indent));

  const closeTo = (targetIndent: number, forElse: boolean) => {
    while (stack.length) {
      const top = stack[stack.length - 1];
      const shouldClose = forElse ? top.indent > targetIndent : top.indent >= targetIndent;
      if (!shouldClose) break;
      stack.pop();
      lines.push(`${pad(top.indent)}${top.kind === 'condition' ? 'FIN SI' : 'FIN BOUCLE'}`);
    }
  };

  for (const b of blocks) {
    const indent = Math.max(0, b.indent);
    if (b.type === 'else') {
      closeTo(indent, true);
      lines.push(`${pad(indent)}SINON`);
      continue;
    }
    closeTo(indent, false);
    lines.push(`${pad(indent)}${blockLine(b)}`);
    if (b.type === 'condition') stack.push({ indent, kind: 'condition' });
    if (b.type === 'loop') stack.push({ indent, kind: 'loop' });
  }

  closeTo(0, false);
  lines.push('FIN');
  return lines.join('\n');
}

function buildSkeleton(goal: string, inputs: string, outputs: string, pseudo: string): string {
  const lines = [
    `# Algorithme : ${goal.trim() || 'objectif a preciser'}`,
    `# Entrées : ${inputs.trim() || 'a preciser'}`,
    `# Sorties : ${outputs.trim() || 'a preciser'}`,
    '#',
    '# Plan en pseudo-code — traduis chaque ligne en Python toi-meme :',
  ];
  pseudo.split('\n').forEach((l) => lines.push(`# ${l}`));
  lines.push('');
  return lines.join('\n');
}

function validate(goal: string, inputs: string, outputs: string, blocks: AlgoBlock[]) {
  const issues: string[] = [];
  const wins: string[] = [];
  const filled = blocks.filter((b) => b.type === 'else' || blockLine(b).replace(/[…]/g, '').trim().length > 4);

  if (!goal.trim()) issues.push("Objectif flou : écris ce que le programme doit obtenir.");
  if (!inputs.trim()) issues.push('Entrées absentes : note ce que le programme recoit ou lit.');
  if (!outputs.trim()) issues.push('Sortie absente : note ce que le programme renvoie ou affiche.');
  if (filled.length < 2) issues.push('Pas assez de blocs : decompose en au moins deux gestes simples.');

  const conditions = blocks.filter((b) => b.type === 'condition');
  conditions.forEach((b) => {
    const clauses = (b.clauses ?? []).filter((c) => c.left.trim());
    if (!clauses.length && !b.text.trim()) {
      issues.push('Une condition « Si » n a aucune clause : précise quoi comparer.');
    }
  });

  const elseWithoutIf = blocks.some(
    (b, i) => b.type === 'else' && !blocks.slice(0, i).some((p) => p.type === 'condition')
  );
  if (elseWithoutIf) issues.push('Un « Sinon » n a pas de « Si » avant lui.');

  if (goal.trim()) wins.push('Objectif visible.');
  if (inputs.trim() && outputs.trim()) wins.push('Entrées et sorties posées.');
  if (filled.length >= 3) wins.push('Décomposition assez détaillée pour commencer.');
  if (blocks.some((b) => b.type === 'output' || b.type === 'return')) wins.push('Un résultat est prévu.');

  return { status: issues.length ? 'needs-work' : 'ready', issues, wins } as const;
}

export default function AlgorithmWorkshop({
  open,
  activeFile,
  code,
  onClose,
  onApplySkeleton,
  onAskMentor,
}: AlgorithmWorkshopProps) {
  const [goal, setGoal] = React.useState('Dire bonjour à une personne puis réutiliser le message.');
  const [inputs, setInputs] = React.useState('Un nom, par exemple "Alice".');
  const [outputs, setOutputs] = React.useState('Un message affiché et une valeur retournée.');
  const [blocks, setBlocks] = React.useState<AlgoBlock[]>(DEFAULT_BLOCKS);
  const [reviewed, setReviewed] = React.useState(false);

  React.useEffect(() => {
    if (open) setReviewed(false);
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const pseudo = buildPseudo(blocks);
  const review = validate(goal, inputs, outputs, blocks);

  const addBlock = (type: BlockType) =>
    setBlocks((prev) => {
      const last = prev[prev.length - 1];
      const block = createBlock(type);
      block.indent = last ? last.indent : 0;
      if (last && (last.type === 'condition' || last.type === 'loop')) block.indent = last.indent + 1;
      return [...prev, block];
    });

  const updateBlock = (id: string, patch: Partial<AlgoBlock>) =>
    setBlocks((prev) => prev.map((b) => (b.id === id ? { ...b, ...patch } : b)));

  const removeBlock = (id: string) => setBlocks((prev) => prev.filter((b) => b.id !== id));

  const moveBlock = (id: string, delta: -1 | 1) =>
    setBlocks((prev) => {
      const i = prev.findIndex((b) => b.id === id);
      const j = i + delta;
      if (i < 0 || j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(i, 1);
      next.splice(j, 0, item);
      return next;
    });

  const setIndent = (id: string, delta: -1 | 1) =>
    setBlocks((prev) =>
      prev.map((b) => (b.id === id ? { ...b, indent: Math.min(6, Math.max(0, b.indent + delta)) } : b))
    );

  const addClause = (blockId: string) =>
    setBlocks((prev) =>
      prev.map((b) =>
        b.id === blockId
          ? { ...b, clauses: [...(b.clauses ?? []), { id: uid(), left: '', op: '=', right: '', join: 'ET' }] }
          : b
      )
    );

  const updateClause = (blockId: string, clauseId: string, patch: Partial<Clause>) =>
    setBlocks((prev) =>
      prev.map((b) =>
        b.id === blockId
          ? { ...b, clauses: (b.clauses ?? []).map((c) => (c.id === clauseId ? { ...c, ...patch } : c)) }
          : b
      )
    );

  const removeClause = (blockId: string, clauseId: string) =>
    setBlocks((prev) =>
      prev.map((b) =>
        b.id === blockId ? { ...b, clauses: (b.clauses ?? []).filter((c) => c.id !== clauseId) } : b
      )
    );

  const askMentor = () => {
    onAskMentor?.({
      text: 'Vérifie ce plan algorithmique avant que je le traduise en Python.',
      systemContext: `Atelier algorithmie.
Fichier actif : ${activeFile}
Code actuel :
\`\`\`python
${code || '# vide'}
\`\`\`

Plan en pseudo-code propose :
${pseudo}

Reponds dans le mentor de droite. Ne donne PAS tout le code Python. Signale le premier risque logique, puis propose une seule micro-etape.`,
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
            <h2>Construire un plan en blocs, le relier, puis le coder soi-même</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Fermer l'atelier algorithmie">
            <span className="material-symbols-outlined">close</span>
          </button>
        </header>

        <div className="algo-workshop__grid">
          <div className="algo-workshop__left">
            <label className="algo-field">
              <span>Objectif</span>
              <textarea value={goal} onChange={(e) => setGoal(e.target.value)} />
            </label>
            <div className="algo-workshop__io">
              <label className="algo-field">
                <span>Entrées</span>
                <textarea value={inputs} onChange={(e) => setInputs(e.target.value)} />
              </label>
              <label className="algo-field">
                <span>Sorties</span>
                <textarea value={outputs} onChange={(e) => setOutputs(e.target.value)} />
              </label>
            </div>

            <div className="algo-palette" aria-label="Ajouter un bloc">
              {(Object.keys(BLOCK_META) as BlockType[]).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => addBlock(type)}
                  title={BLOCK_META[type].hint}
                  style={{ borderLeftColor: BLOCK_META[type].accent, ['--algo-accent']: BLOCK_META[type].accent } as React.CSSProperties}
                  className="algo-palette__btn"
                >
                  <span className="material-symbols-outlined">{BLOCK_META[type].icon}</span>
                  {BLOCK_META[type].label}
                </button>
              ))}
            </div>

            <div className="algo-blocks">
              {blocks.map((block, index) => {
                const meta = BLOCK_META[block.type];
                const isCondition = block.type === 'condition';
                const isLoop = block.type === 'loop';
                const isContainer = isCondition || isLoop;
                return (
                  <div
                    key={block.id}
                    className="algo-block"
                    style={{ marginLeft: block.indent * 22, ['--algo-accent']: meta.accent } as React.CSSProperties}
                  >
                    <div className="algo-block__head">
                      <span className="algo-block__kw">
                        <span className="material-symbols-outlined">{meta.icon}</span>
                        {block.indent > 0 && <span className="algo-block__branch">↳</span>}
                        {isContainer || block.type === 'set' ? (
                          <input
                            className="algo-block__kw-input"
                            value={block.command}
                            onChange={(e) => updateBlock(block.id, { command: e.target.value })}
                            aria-label="Mot-cle du bloc"
                          />
                        ) : (
                          <strong>{meta.command}</strong>
                        )}
                      </span>
                      <div className="algo-block__controls">
                        <button type="button" title="Désindenter" aria-label="Désindenter" onClick={() => setIndent(block.id, -1)}>
                          <span className="material-symbols-outlined">format_indent_decrease</span>
                        </button>
                        <button type="button" title="Indenter (imbriquer)" aria-label="Indenter (imbriquer)" onClick={() => setIndent(block.id, 1)}>
                          <span className="material-symbols-outlined">format_indent_increase</span>
                        </button>
                        <button type="button" title="Monter" aria-label="Monter" onClick={() => moveBlock(block.id, -1)}>
                          <span className="material-symbols-outlined">keyboard_arrow_up</span>
                        </button>
                        <button type="button" title="Descendre" aria-label="Descendre" onClick={() => moveBlock(block.id, 1)}>
                          <span className="material-symbols-outlined">keyboard_arrow_down</span>
                        </button>
                        <button type="button" title="Supprimer" aria-label="Supprimer" onClick={() => removeBlock(block.id)}>
                          <span className="material-symbols-outlined">close</span>
                        </button>
                      </div>
                    </div>

                    {block.type === 'else' ? (
                      <p className="algo-block__note">L'autre cas du « Si » juste au-dessus.</p>
                    ) : isCondition ? (
                      <div className="algo-clauses">
                        {(block.clauses ?? []).map((clause, ci) => (
                          <div key={clause.id} className="algo-clause">
                            {ci > 0 ? (
                              <select
                                className="algo-clause__join"
                                value={clause.join}
                                onChange={(e) =>
                                  updateClause(block.id, clause.id, { join: e.target.value as 'ET' | 'OU' })
                                }
                                aria-label="Connecteur logique"
                              >
                                <option value="ET">ET</option>
                                <option value="OU">OU</option>
                              </select>
                            ) : (
                              <span className="algo-clause__if">SI</span>
                            )}
                            <input
                              className="algo-clause__left"
                              placeholder="ex. nom"
                              value={clause.left}
                              onChange={(e) => updateClause(block.id, clause.id, { left: e.target.value })}
                            />
                            <select
                              className="algo-clause__op"
                              value={clause.op}
                              onChange={(e) => updateClause(block.id, clause.id, { op: e.target.value })}
                              aria-label="Comparateur"
                            >
                              {CLAUSE_OPS.map((op) => (
                                <option key={op} value={op}>
                                  {op}
                                </option>
                              ))}
                            </select>
                            {!UNARY_OPS.has(clause.op) && (
                              <input
                                className="algo-clause__right"
                                placeholder="ex. valeur"
                                value={clause.right}
                                onChange={(e) => updateClause(block.id, clause.id, { right: e.target.value })}
                              />
                            )}
                            {(block.clauses ?? []).length > 1 && (
                              <button
                                type="button"
                                className="algo-clause__del"
                                title="Retirer la clause" aria-label="Retirer la clause"
                                onClick={() => removeClause(block.id, clause.id)}
                              >
                                <span className="material-symbols-outlined">close</span>
                              </button>
                            )}
                          </div>
                        ))}
                        <button type="button" className="algo-clause__add" onClick={() => addClause(block.id)}>
                          <span className="material-symbols-outlined">add</span>
                          Relier une condition (ET / OU)
                        </button>
                      </div>
                    ) : (
                      <input
                        className="algo-block__desc"
                        value={block.text}
                        onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                        placeholder={
                          isLoop
                            ? 'ex. element DANS la liste'
                            : block.type === 'output'
                              ? 'ex. le message'
                              : block.type === 'return'
                                ? 'ex. message'
                                : 'decris ce que fait ce bloc'
                        }
                      />
                    )}
                    <span className="algo-block__index" aria-hidden="true">{index + 1}</span>
                  </div>
                );
              })}
              {blocks.length === 0 && (
                <p className="algo-blocks__empty">Ajoute un premier bloc avec la palette ci-dessus.</p>
              )}
            </div>
          </div>

          <aside className="algo-workshop__right">
            <div className={`algo-review-card algo-review-card--${review.status}`}>
              <div className="algo-review-card__status">
                <span className="material-symbols-outlined">
                  {review.status === 'ready' ? 'check_circle' : 'rule'}
                </span>
                <strong>{review.status === 'ready' ? 'Plan prêt à coder' : 'À clarifier avant de coder'}</strong>
              </div>
              <div className="algo-review-card__body">
                {(reviewed ? review.issues : review.issues.slice(0, 2)).map((issue) => (
                  <p key={issue}>{issue}</p>
                ))}
                {!review.issues.length && review.wins.map((win) => <p key={win}>{win}</p>)}
              </div>
              <button type="button" onClick={() => setReviewed(true)}>
                Vérifier le plan
              </button>
            </div>

            <div className="algo-preview">
              <div className="algo-preview__title">
                <span className="material-symbols-outlined">menu_book</span>
                Langage d'algo (à traduire en Python)
              </div>
              <pre>{pseudo}</pre>
            </div>

            <div className="algo-workshop__actions">
              <button
                type="button"
                className="algo-primary-btn"
                onClick={() => {
                  onApplySkeleton(buildSkeleton(goal, inputs, outputs, pseudo));
                  onClose();
                }}
              >
                <span className="material-symbols-outlined">post_add</span>
                Insérer le plan en commentaires
              </button>
              <button type="button" className="algo-secondary-btn" onClick={askMentor}>
                <span className="material-symbols-outlined">forum</span>
                Faire vérifier par le mentor
              </button>
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
}
