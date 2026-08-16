#!/usr/bin/env node
/* Boucle d'audit du contenu additionnel (exercices) :
 *  1. chaque solution appliquée au fichier de départ PASSE son propre test ;
 *  2. aucun test ne passe sur le fichier NU (pas de validation gratuite) ;
 *  3. ancres des démos dans les bornes du fichier résultant ;
 *  4. défis du bac : 2 défis non vides par fiche, sans écraser l'existant.
 * Échec → exit 1 avec le détail. Même philosophie que la « boucle d'audit »
 * de la maquette : rien n'entre dans le build sans preuve.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { produitUneSortie, fonctionsOrphelines } from './content-rules.mjs';
import { angliciser } from './identifiants-anglais.mjs';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(join(root, 'scripts/v3-content-additions.js'), 'utf8');

const START_CODE = [
  '# Premier script Python',
  'def say_hello(name):',
  '    """Affiche un message de salutation."""',
  '    message = f"Bonjour, {name} ! Bienvenue dans l\'espace de travail AIssistant."',
  '    print(message)',
  '    return message',
  '',
  'say_hello("Développeur")',
  '',
].join('\n');

// Clés déjà présentes dans le design — interdiction de les écraser.
const EXISTING_PLAY = ['print', 'input', 'variables', 'fstring', 'listes', 'for', 'while', 'if', 'def', 'dict'];

const PLAY_EXOS = Object.fromEntries(EXISTING_PLAY.map((k) => [k, ['x', 'y']]));
const OBJ_SPEC = {};
const OBJ_SOL = {};
const EXTRA_MILESTONES = {};
const OBJ_FALLBACK = {};
const OBJ_I18N = { en: {}, es: {} };

/* Les jalons d'origine viennent de l'export pristine : on les charge pour que
 * l'audit couvre AUSSI le contenu du design, pas seulement nos ajouts. Sans
 * cela, les défauts historiques (fonction jamais appelée, sortie muette)
 * passaient sous le radar. */
/* Résolution du point d'insertion : MÊME source que la page (injectée par
 * build-v3.mjs). Une réimplémentation ici aurait dérivé du runtime, et la
 * simulation de cascade aurait cessé de prouver quoi que ce soit. */
const { ligneAppelTopLevel, resoudreInsertion } = (() => {
  const src = readFileSync(join(root, 'scripts/ancre-structurelle.js'), 'utf8');
  const boite = {};
  new Function('o', src + '\no.ligneAppelTopLevel = ligneAppelTopLevel; o.resoudreInsertion = resoudreInsertion;')(boite);
  return boite;
})();

/* Anglicisé comme au build : sans cela l'audit extrait `dire_bonjour("Alice")`
 * là où la page servie contient `say_hello("Alice")`, et sa simulation cesse de
 * prouver quoi que ce soit sur ce que voit l'élève. */
const designSrc = angliciser(readFileSync(join(root, 'design/v3/AIssistant.dc.html'), 'utf8'));
const extraireConstante = (name) => {
  const i = designSrc.indexOf('const ' + name + ' = ');
  if (i < 0) throw new Error(`[audit-content] constante ${name} introuvable dans l'export design.`);
  // Fin délimitée par comptage, pas par la première occurrence de « \n}; » :
  // celle-ci tombait bien au-delà pour les tableaux (BRANCHES finit par « ]; »)
  // et avalait les constantes suivantes. Ça marchait par accident.
  const debut = i + ('const ' + name + ' = ').length;
  const ouvrant = designSrc[debut];
  const fermant = ouvrant === '[' ? ']' : '}';
  if (ouvrant !== '[' && ouvrant !== '{') {
    throw new Error(`[audit-content] ${name} n'est ni un objet ni un tableau littéral.`);
  }
  let profondeur = 0;
  let fin = -1;
  for (let k = debut; k < designSrc.length; k++) {
    const c = designSrc[k];
    if (c === ouvrant) profondeur++;
    else if (c === fermant) { profondeur--; if (profondeur === 0) { fin = k + 1; break; } }
  }
  if (fin < 0) throw new Error(`[audit-content] fin de ${name} introuvable.`);
  const boite = {};
  // OBJ_DEMO / LINE_HELP sont référencés par OBJ_SPEC : on les fournit vides,
  // l'audit ne juge que la forme des solutions et l'ordre des insertions.
  new Function('o', 'OBJ_DEMO', 'LINE_HELP', 'o.v = ' + designSrc.slice(debut, fin) + ';')(boite, [], []);
  return boite.v;
};
Object.assign(OBJ_SOL, extraireConstante('OBJ_SOL'));
const DESIGN_MILESTONES = extraireConstante('MILESTONES');

/* MILESTONES est fourni pré-rempli comme au runtime : le design y a déjà
 * recopié son EXTRA_MILESTONES avant notre point d'injection. C'est ce qui
 * permet de vérifier que nos surcharges sont bien republiées. */
const MILESTONES = { ...DESIGN_MILESTONES, ...extraireConstante('EXTRA_MILESTONES') };

/* BRANCHES : le script d'additions y retire les modules masqués. On le
 * fournit tel qu'au runtime pour que l'audit voie le parcours RÉEL. */
const BRANCHES = extraireConstante('BRANCHES');

/* JARGON_CARDS : le script d'additions y pousse les fiches du Lexique. Fourni
 * depuis le design — un tableau vide ferait passer l'audit sans rien prouver
 * sur les fiches, et masquerait un doublon d'identifiant. */
const JARGON_CARDS = extraireConstante('JARGON_CARDS');

/* Tables étendues par le contenu additionnel : traductions des textes de jalon
 * (SPEC_TR) et mots de l'étape (OBJ_WORDS, MOD_WORDS, WORD_EXTRA, WORD_TR).
 * Elles sont fournies depuis le design pour la même raison que ci-dessus :
 * l'audit doit voir ce que voit le runtime, sinon sa simulation ne prouve rien.
 * Toute nouvelle table étendue par v3-content-additions.js doit être ajoutée
 * ici, sans quoi l'audit s'arrête sur un ReferenceError. */
const SPEC_TR = extraireConstante('SPEC_TR');
const OBJ_WORDS = extraireConstante('OBJ_WORDS');
const MOD_WORDS = extraireConstante('MOD_WORDS');
const WORD_EXTRA = extraireConstante('WORD_EXTRA');
const WORD_TR = extraireConstante('WORD_TR');

/* Le contenu additionnel dépose les traductions des mots sur `window`, comme au
 * runtime. Sous Node il n'y en a pas : on fournit un porte-objets, suffisant
 * pour que le script s'exécute et que l'audit voie les tables qu'il remplit. */
const window = {};

new Function(
  'PLAY_EXOS', 'OBJ_SPEC', 'OBJ_SOL', 'EXTRA_MILESTONES', 'OBJ_FALLBACK', 'OBJ_I18N', 'MILESTONES', 'BRANCHES',
  'JARGON_CARDS', 'SPEC_TR', 'OBJ_WORDS', 'MOD_WORDS', 'WORD_EXTRA', 'WORD_TR', 'window', src
)(
  PLAY_EXOS, OBJ_SPEC, OBJ_SOL, EXTRA_MILESTONES, OBJ_FALLBACK, OBJ_I18N, MILESTONES, BRANCHES,
  JARGON_CARDS, SPEC_TR, OBJ_WORDS, MOD_WORDS, WORD_EXTRA, WORD_TR, window
);

const errors = [];
const applySol = (sol) => {
  const lines = START_CODE.split('\n');
  lines.splice(sol.line, sol.del, ...sol.add);
  return lines.join('\n');
};

// 1 + 2 + 3 : specs outillées
for (const [id, spec] of Object.entries(OBJ_SPEC)) {
  const sol = OBJ_SOL[id];
  if (!sol) { errors.push(`${id}: pas de solution OBJ_SOL`); continue; }
  if (typeof spec.test !== 'function') { errors.push(`${id}: pas de test()`); continue; }
  if (spec.test(START_CODE)) errors.push(`${id}: le test passe sur le fichier NU (validation gratuite)`);
  const applied = applySol(sol);
  if (!spec.test(applied)) errors.push(`${id}: la solution appliquée NE PASSE PAS son propre test`);
  const totalLines = applied.split('\n').length;
  for (const d of spec.demo || []) {
    if (d.line < 0 || d.line >= totalLines) errors.push(`${id}: démo hors bornes (ligne ${d.line}/${totalLines})`);
  }
}

// jalons ↔ specs cohérents
for (const mod of ['control-flow', 'collections']) {
  for (const m of EXTRA_MILESTONES[mod] || []) {
    if (!OBJ_SPEC[m.id]) errors.push(`${mod}/${m.id}: jalon sans spec`);
  }
}

// 4 : bac d'essai
for (const [k, v] of Object.entries(PLAY_EXOS)) {
  if (EXISTING_PLAY.includes(k) && !(v.length === 2 && v[0] === 'x')) errors.push(`PLAY_EXOS: clé existante écrasée : ${k}`);
  if (!Array.isArray(v) || v.length !== 2 || v.some((s) => typeof s !== 'string' || s.length < 10)) {
    if (!EXISTING_PLAY.includes(k)) errors.push(`PLAY_EXOS[${k}]: il faut 2 défis non triviaux`);
  }
}

/* ── 5. Règles pédagogiques ──────────────────────────────────────────────────
 * Trois défauts constatés en simulant ce que vit l'élève : du code apparaît,
 * mais rien ne s'affiche au terminal et rien n'explique à quoi ça sert.
 * On les rend désormais impossibles.
 *
 *  a. toute solution qui DÉFINIT une fonction doit aussi l'APPELER — sinon
 *     l'élève écrit sa fonction et ne voit aucune sortie ;
 *  b. toute solution qui insère du code doit produire une sortie atteignable
 *     (un print hors corps de fonction, ou l'appel d'une fonction qui en
 *     contient un) ;
 *  c. toute solution porte une note qui dit ce que fait le code ET pourquoi.
 * ──────────────────────────────────────────────────────────────────────────── */
for (const [id, sol] of Object.entries(OBJ_SOL)) {
  if (sol.select) continue; // jalon « sélection » : aucun code inséré
  if (!sol.note || String(sol.note).trim().length < 30) {
    errors.push(`${id}: note absente ou trop courte (doit dire ce que fait le code ET pourquoi)`);
  }
  const applied = applySol(sol);
  const jamaisAppelees = fonctionsOrphelines((sol.add || []).join('\n'), applied);
  if (jamaisAppelees.length) {
    errors.push(`${id}: définit ${jamaisAppelees.join(', ')} sans jamais l'appeler — aucune sortie pour l'élève`);
  }
  if (!produitUneSortie(applied)) {
    errors.push(`${id}: la solution appliquée ne produit aucune sortie au terminal`);
  }
}

/* ── 6. Cascade : enchaîner les jalons d'un module doit rester cohérent ──────
 * L'élève applique les solutions les unes après les autres. Chaque insertion
 * décale les lignes ; une insertion suivante calée sur un index absolu
 * atterrit alors au mauvais endroit. On simule le parcours complet de chaque
 * module et on exige qu'aucune fonction ne reste orpheline à l'arrivée.
 * ──────────────────────────────────────────────────────────────────────────── */
const appliquerEnCascade = (jalons, mod) => {
  let lines = START_CODE.split('\n');
  for (const j of jalons) {
    const sol = OBJ_SOL[j.id];
    if (!sol || sol.select) continue;
    // Même résolution qu'au runtime : la fonction vient du fichier partagé
    // scripts/ancre-structurelle.js, pas d'une copie qui dériverait.
    if (sol.anchor && sol.anchor !== 'appel') {
      errors.push(
        `${mod}/${j.id}: ancre textuelle « ${sol.anchor} » — elle n'existe qu'en français ` +
        `(buildStartCode régénère main.py par langue). Utiliser l'ancre structurelle 'appel'.`
      );
    }
    if (sol.anchor === 'appel' && ligneAppelTopLevel(lines) < 0) {
      errors.push(`${mod}/${j.id}: aucune ligne d'appel de premier niveau — l'ancre retomberait sur la ligne ${sol.line}`);
    }
    lines.splice(resoudreInsertion(lines, sol), sol.del, ...sol.add);
  }
  return lines.join('\n');
};

/* ── 7. Les surcharges de jalons doivent atteindre MILESTONES ────────────────
 * Le design fait `Object.assign(MILESTONES, EXTRA_MILESTONES)` AVANT le point
 * d'injection du script d'additions : un remplacement de EXTRA_MILESTONES qui
 * n'est pas republié reste du code mort, invisible dans l'app. On exige la
 * republication.
 * ──────────────────────────────────────────────────────────────────────────── */
if (Object.keys(EXTRA_MILESTONES).length && !/Object\.assign\(\s*MILESTONES\s*,\s*EXTRA_MILESTONES\s*\)/.test(src)) {
  errors.push(
    'v3-content-additions.js remplace des jalons sans republier : ajouter ' +
    '`Object.assign(MILESTONES, EXTRA_MILESTONES);` en fin de fichier, sinon ' +
    'les consignes corrigées ne s’affichent jamais.'
  );
}

/* On simule sur MILESTONES tel qu'il est APRÈS le script d'additions — donc
 * exactement ce que l'app affiche, republication comprise. */
const MODULE_MILESTONES = MILESTONES;
for (const [mod, jalons] of Object.entries(MODULE_MILESTONES)) {
  const src = appliquerEnCascade(jalons, mod);
  const orphelines = fonctionsOrphelines(src, src);
  if (orphelines.length) {
    errors.push(`cascade ${mod}: ${orphelines.join(', ')} défini(es) mais jamais appelée(s) après enchaînement des jalons`);
  }
  if (!produitUneSortie(src)) {
    errors.push(`cascade ${mod}: le script final ne produit aucune sortie`);
  }
}

const specCount = Object.keys(OBJ_SPEC).length;
const solCount = Object.keys(OBJ_SOL).filter((k) => !OBJ_SOL[k].select).length;
const playCount = Object.keys(PLAY_EXOS).length - EXISTING_PLAY.length;
if (errors.length) {
  console.error(`[audit-content] ÉCHEC — ${errors.length} problème(s) :`);
  errors.forEach((e) => console.error('  · ' + e));
  process.exit(1);
}
console.log(
  `[audit-content] OK — ${specCount} jalons outillés (test+solution+démo cohérents), ` +
  `${solCount} solutions vérifiées (appel de fonction, sortie au terminal, note explicative), ` +
  `${Object.keys(MODULE_MILESTONES).length} modules cohérents en cascade, ` +
  `${playCount} fiches de bac ajoutées, repli honnête en place.`
);
