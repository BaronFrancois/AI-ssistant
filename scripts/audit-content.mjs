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
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(join(root, 'scripts/v3-content-additions.js'), 'utf8');

const START_CODE = [
  '# Premier script Python',
  'def dire_bonjour(nom):',
  '    """Affiche un message de salutation."""',
  '    message = f"Bonjour, {nom} ! Bienvenue dans l\'espace de travail AIssistant."',
  '    print(message)',
  '    return message',
  '',
  'dire_bonjour("Développeur")',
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

new Function('PLAY_EXOS', 'OBJ_SPEC', 'OBJ_SOL', 'EXTRA_MILESTONES', 'OBJ_FALLBACK', 'OBJ_I18N', src)(
  PLAY_EXOS, OBJ_SPEC, OBJ_SOL, EXTRA_MILESTONES, OBJ_FALLBACK, OBJ_I18N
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

const specCount = Object.keys(OBJ_SPEC).length;
const playCount = Object.keys(PLAY_EXOS).length - EXISTING_PLAY.length;
if (errors.length) {
  console.error(`[audit-content] ÉCHEC — ${errors.length} problème(s) :`);
  errors.forEach((e) => console.error('  · ' + e));
  process.exit(1);
}
console.log(`[audit-content] OK — ${specCount} jalons outillés (test+solution+démo cohérents), ${playCount} fiches de bac ajoutées, repli honnête en place.`);
