/* ────────────────────────────────────────────────────────────────────────────
 * Règles pédagogiques, isolées pour être testables.
 *
 * Elles répondent à une question simple : quand l'élève applique une solution
 * et lance le script, VOIT-IL quelque chose ? Un exercice qui n'affiche rien
 * n'enseigne rien.
 *
 * L'analyse est volontairement syntaxique (pas d'exécution Python) : elle
 * suffit pour le niveau de code de ces exercices, et elle est instantanée.
 * Ses limites sont documentées par les tests (scripts/content-rules.test.mjs).
 * ──────────────────────────────────────────────────────────────────────────── */

const indentDe = (l) => l.length - l.replace(/^\s*/, '').length;

/** Noms des fonctions définies dans un extrait. */
export const nomsDeFonctionsDefinies = (src) =>
  [...src.matchAll(/^\s*def\s+([A-Za-z_]\w*)/gm)].map((m) => m[1]);

/** Code atteignable au lancement : tout SAUF les corps de def/class, qui ne
 *  tournent que si on les appelle. Un print dans un `if` ou un `for` de
 *  premier niveau compte — c'est la forme même des exercices Conditions &
 *  boucles, qu'un filtre « indentation zéro » aurait ratée. */
export const lignesTopLevel = (src) => {
  const out = [];
  let margeBloc = null;
  for (const l of src.split('\n')) {
    if (!l.trim()) continue;
    const ind = indentDe(l);
    if (margeBloc !== null && ind > margeBloc) continue;
    margeBloc = /^\s*(def|class)\s/.test(l) ? ind : null;
    if (margeBloc === null) out.push(l);
  }
  return out;
};

/** Corps PROPRE de chaque fonction : ce qui s'exécute quand on l'appelle,
 *  donc hors des blocs def imbriqués, qui ne tournent que si on les appelle
 *  à leur tour. */
export const corpsDesFonctions = (src) => {
  const lignes = src.split('\n');
  const out = {};
  for (let i = 0; i < lignes.length; i++) {
    const m = /^(\s*)def\s+([A-Za-z_]\w*)/.exec(lignes[i]);
    if (!m) continue;
    const marge = m[1].length;
    const propre = [];
    let margeImbriquee = null;
    for (let j = i + 1; j < lignes.length; j++) {
      const l = lignes[j];
      if (!l.trim()) continue;
      const ind = indentDe(l);
      if (ind <= marge) break;
      if (margeImbriquee !== null && ind > margeImbriquee) continue;
      margeImbriquee = /^\s*def\s/.test(l) ? ind : null;
      if (margeImbriquee === null) propre.push(l);
    }
    out[m[2]] = propre;
  }
  return out;
};

/** Une fonction « imprime » si son corps propre contient un print, ou si elle
 *  appelle une autre fonction qui imprime (transitif, cycles coupés). */
export const fonctionImprime = (nom, corps, vus = new Set()) => {
  if (vus.has(nom) || !corps[nom]) return false;
  vus.add(nom);
  if (corps[nom].some((l) => /\bprint\s*\(/.test(l))) return true;
  return Object.keys(corps).some(
    (autre) =>
      autre !== nom &&
      corps[nom].some((l) => new RegExp('\\b' + autre + '\\s*\\(').test(l)) &&
      fonctionImprime(autre, corps, vus)
  );
};

/** Le script affiche-t-il quelque chose quand on le lance ? */
export const produitUneSortie = (src) => {
  const top = lignesTopLevel(src);
  if (top.some((l) => /\bprint\s*\(/.test(l))) return true;
  const corps = corpsDesFonctions(src);
  return top.some((l) =>
    Object.keys(corps).some((f) => new RegExp('\\b' + f + '\\s*\\(').test(l) && fonctionImprime(f, corps))
  );
};

/** Fonctions réellement atteintes au lancement : celles appelées depuis le
 *  premier niveau, plus, de proche en proche, celles qu'elles appellent.
 *  Une fonction appelée uniquement par une autre fonction elle-même appelée
 *  s'exécute bel et bien — la composition est un geste qu'on enseigne, pas
 *  un défaut. */
export const fonctionsAtteignables = (src) => {
  const corps = corpsDesFonctions(src);
  const noms = Object.keys(corps);
  const appelees = (lignes) =>
    noms.filter((f) => lignes.some((l) => new RegExp('\\b' + f + '\\s*\\(').test(l)));

  const atteintes = new Set(appelees(lignesTopLevel(src)));
  let aExplorer = [...atteintes];
  while (aExplorer.length) {
    const f = aExplorer.pop();
    for (const g of appelees(corps[f] || [])) {
      if (!atteintes.has(g)) {
        atteintes.add(g);
        aExplorer.push(g);
      }
    }
  }
  return atteintes;
};

/** Fonctions définies dans `ajout` que rien n'atteint au lancement :
 *  l'élève les écrit et ne voit rien. */
export const fonctionsOrphelines = (ajout, scriptFinal) => {
  const atteintes = fonctionsAtteignables(scriptFinal);
  return nomsDeFonctionsDefinies(ajout).filter((f) => !atteintes.has(f));
};
