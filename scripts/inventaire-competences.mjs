#!/usr/bin/env node
/* ────────────────────────────────────────────────────────────────────────────
 * Inventaire des compétences — état réel, compétence par compétence.
 *
 * Lit les DONNÉES de l'app (l'export design + nos ajouts de contenu + les
 * traductions), pas une liste écrite à la main : ce rapport ne peut pas mentir
 * ni vieillir. Relancez-le après chaque lot de contenu.
 *
 *   node scripts/inventaire-competences.mjs          → rapport + docs/INVENTAIRE-COMPETENCES.md
 *   node scripts/inventaire-competences.mjs --json   → JSON sur la sortie standard
 *
 * Pour CHAQUE module de la carte des compétences, on vérifie ce qui décide
 * réellement de l'expérience de l'élève :
 *
 *   1. Traductions du titre et de l'objectif (EN, ES) — sinon la carte reste
 *      en français pour un élève anglophone.
 *   2. Jalons propres — ou le repli générique DEFAULT_MILESTONES, qui affiche
 *      « Explorer librement ce module » : honnête, mais vide pédagogiquement.
 *   3. Les trois temps (comprendre / accompagné / autonomie) : un module qui
 *      n'a que de la lecture n'apprend pas à écrire.
 *   4. Par jalon : la vérification (OBJ_SPEC), la solution montrable (OBJ_SOL)
 *      et sa traduction (OBJ_I18N). Sans OBJ_SPEC, le jalon retombe sur
 *      OBJ_FALLBACK — « ce jalon n'a pas encore son parcours guidé ».
 *
 * Et pour le Bac d'essai : chaque fiche a-t-elle ses deux défis, et sa
 * traduction ?
 * ──────────────────────────────────────────────────────────────────────────── */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');
const designSrc = read('design/v3/AIssistant.dc.html');

/* ── Extraction des constantes du design ──────────────────────────────────
 * L'export est intouchable : on ne le modifie pas, on le LIT. Chaque
 * constante est un littéral de données ; on l'évalue dans une boîte isolée.
 * Une constante introuvable = échec bruyant (l'export a bougé), jamais un
 * rapport silencieusement faux. */
const extraireConstante = (nom, dependances = {}) => {
  const i = designSrc.indexOf('const ' + nom + ' = ');
  if (i < 0) throw new Error(`[inventaire] constante ${nom} introuvable dans l'export design.`);
  const ouvrant = designSrc[designSrc.indexOf('=', i) + 2];
  const cloture = ouvrant === '[' ? '\n];' : '\n};';
  const fin = designSrc.indexOf(cloture, i);
  if (fin < 0) throw new Error(`[inventaire] fin de ${nom} introuvable (attendu « ${cloture.trim()} »).`);
  const boite = {};
  const noms = Object.keys(dependances);
  const src = designSrc.slice(i, fin + cloture.length).replace('const ' + nom + ' =', 'o.v =') + ';';
  new Function('o', ...noms, src)(boite, ...noms.map((n) => dependances[n]));
  return boite.v;
};

const MODULES = extraireConstante('MODULES');
const BRANCHES = extraireConstante('BRANCHES');
const LEVELS = extraireConstante('LEVELS');
const PHASES = extraireConstante('PHASES');
const DEFAULT_MILESTONES = extraireConstante('DEFAULT_MILESTONES');
const OBJ_SPEC = extraireConstante('OBJ_SPEC', { OBJ_DEMO: [], LINE_HELP: [] });
const OBJ_SOL = extraireConstante('OBJ_SOL');
const OBJ_I18N = extraireConstante('OBJ_I18N');
const OBJ_FALLBACK = extraireConstante('OBJ_FALLBACK');
const PLAY_EXOS = extraireConstante('PLAY_EXOS');
const REF_CARDS = extraireConstante('REF_CARDS');
const REF_EXTRA = extraireConstante('REF_EXTRA');
const JARGON_CARDS = extraireConstante('JARGON_CARDS');
const MILESTONES = extraireConstante('MILESTONES');
const EXTRA_MILESTONES = extraireConstante('EXTRA_MILESTONES');

/* Le design fusionne EXTRA_MILESTONES dans MILESTONES avant de rendre : on
 * reproduit exactement, sinon l'inventaire verrait des modules « sans jalons »
 * qui en ont. */
Object.assign(MILESTONES, EXTRA_MILESTONES);

/* Puis NOS ajouts de contenu (mêmes Object.assign qu'au build). */
new Function('PLAY_EXOS', 'OBJ_SPEC', 'OBJ_SOL', 'OBJ_I18N', 'OBJ_FALLBACK', 'MILESTONES', 'EXTRA_MILESTONES', read('scripts/v3-content-additions.js'))(
  PLAY_EXOS, OBJ_SPEC, OBJ_SOL, OBJ_I18N, OBJ_FALLBACK, MILESTONES, EXTRA_MILESTONES
);

const contentI18n = JSON.parse(read('scripts/v3-content-i18n.json'));

/* ALL_CARDS, comme le design le compose : jargon + fiches enrichies. */
const ALL_CARDS = [
  ...JARGON_CARDS,
  ...REF_CARDS.map((c) => ({ ...c, ...(REF_EXTRA[c.title] || {}), id: (REF_EXTRA[c.title] || {}).id || c.title })),
];

/* ── Analyse par module ───────────────────────────────────────────────────── */
const brancheDe = (moduleId) => BRANCHES.find((b) => b.modules.includes(moduleId)) || null;
const libelleNiveau = (id) => (LEVELS.find((l) => l.id === id) || {}).label || id;
const PHASE_IDS = PHASES.map((p) => p.id);
const phaseCourte = (id) => (PHASES.find((p) => p.id === id) || {}).short || id;

const analyserJalon = (j) => {
  const spec = OBJ_SPEC[j.id] || null;
  const sol = OBJ_SOL[j.id] || null;
  return {
    id: j.id,
    titre: j.title,
    phase: j.phase,
    // Vérification : le mentor sait dire « oui / presque » sur ce jalon.
    verification: Boolean(spec),
    // Démonstration guidée : les surlignages commentés joués dans l'éditeur.
    demo: Boolean(spec && Array.isArray(spec.demo) && spec.demo.length),
    // Solution montrable (« Montre-moi la solution »).
    solution: Boolean(sol),
    en: Boolean(OBJ_I18N.en && OBJ_I18N.en[j.id]),
    es: Boolean(OBJ_I18N.es && OBJ_I18N.es[j.id]),
  };
};

/* Priorité produit : un débutant ne verra jamais « Observabilité » avant des
 * mois. Ce qui doit être irréprochable, c'est le début du parcours. */
const PRIORITE = { decouverte: 1, aisance: 2, maitrise: 3, expertise: 4 };

const modules = Object.entries(MODULES).map(([id, m]) => {
  const branche = brancheDe(id);
  const propres = MILESTONES[id] || null;
  const jalons = (propres || DEFAULT_MILESTONES).map(analyserJalon);
  const tI18n = (contentI18n.modules || {});
  const phasesCouvertes = PHASE_IDS.filter((p) => jalons.some((j) => j.phase === p));

  return {
    id,
    titre: m.title,
    objectif: m.goal,
    pct: m.pct,
    branche: branche ? branche.title : '—',
    brancheId: branche ? branche.id : null,
    niveau: branche ? libelleNiveau(branche.level) : '—',
    priorite: branche ? PRIORITE[branche.level] || 9 : 9,
    // Les deux modules d'algorithmique s'entraînent dans l'atelier Algo, qui a
    // ses propres exercices et sa propre validation : leurs jalons ne passent
    // PAS par OBJ_SPEC. Les compter comme « non outillés » serait faux.
    horsEditeur: branche ? branche.id === 'algorithmique' : false,
    // Un module « au repli » affiche les 3 jalons génériques : rien de propre.
    repli: !propres,
    jalons,
    phasesCouvertes,
    phasesManquantes: PHASE_IDS.filter((p) => !phasesCouvertes.includes(p)),
    titreEn: Boolean((tI18n.en || {})[id]),
    titreEs: Boolean((tI18n.es || {})[id]),
    outilles: jalons.filter((j) => j.verification).length,
    solutions: jalons.filter((j) => j.solution).length,
    jalonsEn: jalons.filter((j) => j.en).length,
    jalonsEs: jalons.filter((j) => j.es).length,
  };
});

/* ── Verdict et actions ───────────────────────────────────────────────────── */
/* Trois états seulement, pour que le tableau se lise d'un coup d'œil :
 *   opérationnel = jalons propres, tous vérifiés, 3 temps, traduit ;
 *   partiel      = jalons propres mais des trous ;
 *   à faire      = repli générique, aucun contenu propre. */
const verdictDe = (m) => {
  if (m.repli) return 'à faire';
  // Atelier Algo : la vérification vit ailleurs. On juge sur ce qui s'applique
  // — les traductions — et on signale le test manuel à faire.
  if (m.horsEditeur) {
    return m.titreEn && m.titreEs && m.jalonsEn === m.jalons.length && m.jalonsEs === m.jalons.length
      ? 'à vérifier'
      : 'partiel';
  }
  const complet =
    m.outilles === m.jalons.length &&
    m.solutions === m.jalons.length &&
    m.phasesManquantes.length === 0 &&
    m.titreEn && m.titreEs &&
    m.jalonsEn === m.jalons.length && m.jalonsEs === m.jalons.length;
  return complet ? 'opérationnel' : 'partiel';
};

const actionsDe = (m) => {
  const a = [];
  if (m.repli) {
    a.push(`Écrire les jalons du module (aucun pour l'instant : l'élève voit « Explorer librement ce module »)`);
    a.push(`Couvrir les 3 temps : ${PHASES.map((p) => p.short).join(' · ')}`);
  } else if (m.horsEditeur) {
    a.push("Tester à la main l'atelier Algo : les 3 jalons s'y valident-ils vraiment ? (hors OBJ_SPEC)");
    const sansTradAlgo = m.jalons.filter((j) => !j.en || !j.es);
    if (sansTradAlgo.length) {
      a.push(`Traduire ${sansTradAlgo.length} jalon${sansTradAlgo.length > 1 ? 's' : ''} (EN/ES) : ${sansTradAlgo.map((j) => j.id).join(', ')}`);
    }
  } else {
    if (m.phasesManquantes.length) {
      a.push(`Ajouter un jalon « ${m.phasesManquantes.map(phaseCourte).join(' » et « ')} » (temps non couvert)`);
    }
    const sansVerif = m.jalons.filter((j) => !j.verification);
    if (sansVerif.length) {
      a.push(`Outiller la vérification (OBJ_SPEC) de ${sansVerif.length} jalon${sansVerif.length > 1 ? 's' : ''} : ${sansVerif.map((j) => j.id).join(', ')}`);
    }
    const sansSol = m.jalons.filter((j) => !j.solution);
    if (sansSol.length) {
      a.push(`Écrire la solution (OBJ_SOL) de ${sansSol.length} jalon${sansSol.length > 1 ? 's' : ''} : ${sansSol.map((j) => j.id).join(', ')}`);
    }
    const sansTrad = m.jalons.filter((j) => !j.en || !j.es);
    if (sansTrad.length) {
      a.push(`Traduire ${sansTrad.length} jalon${sansTrad.length > 1 ? 's' : ''} (EN/ES) : ${sansTrad.map((j) => j.id).join(', ')}`);
    }
  }
  if (!m.titreEn || !m.titreEs) {
    const l = [!m.titreEn && 'EN', !m.titreEs && 'ES'].filter(Boolean).join(' + ');
    a.push(`Traduire le titre et l'objectif du module (${l})`);
  }
  return a;
};

for (const m of modules) {
  m.verdict = verdictDe(m);
  m.actions = actionsDe(m);
}

/* ── Bac d'essai : les fiches et leurs défis ──────────────────────────────── */
const fiches = ALL_CARDS.map((c) => {
  const defis = PLAY_EXOS[c.id];
  // Deux tables distinctes côté traductions : le jargon est indexé par id,
  // les fiches de référence par titre. Chercher au mauvais endroit ferait
  // passer 13 fiches traduites pour des trous.
  const jargon = String(c.id).startsWith('j-');
  const table = jargon ? (contentI18n.jargon || {}) : (contentI18n.cards || {});
  const cle = jargon ? c.id : c.title;
  return {
    id: String(c.id),
    titre: c.title,
    categorie: c.cat,
    defis: Array.isArray(defis) ? defis.length : 0,
    // Sans défis propres, la fiche retombe sur PLAY_EXOS_GENERIC (2 consignes
    // passe-partout) : utilisable, mais pas spécifique à la notion.
    generique: !Array.isArray(defis) || defis.length === 0,
    quiz: Boolean(c.quiz),
    exemple: Boolean(c.ex),
    en: Boolean((table.en || {})[cle]),
    es: Boolean((table.es || {})[cle]),
  };
});

/* ── Le reste de la carte : branches, thèmes, paliers ─────────────────────
 * Les modules ne sont pas seuls à l'écran. Une branche non traduite laisse un
 * titre français en tête de colonne, même si tous ses modules sont traduits. */
const couverture = (table, cles, nom) => {
  const t = contentI18n[table] || {};
  const manquantsEn = cles.filter((k) => !(t.en || {})[k]);
  const manquantsEs = cles.filter((k) => !(t.es || {})[k]);
  return { nom, table, total: cles.length, en: cles.length - manquantsEn.length, es: cles.length - manquantsEs.length, manquants: [...new Set([...manquantsEn, ...manquantsEs])] };
};

const autresTables = [
  couverture('branches', BRANCHES.map((b) => b.id), 'Branches de la carte'),
  couverture('levels', LEVELS.map((l) => l.id), 'Paliers'),
  couverture('phases', PHASES.map((p) => p.id), 'Temps (phases)'),
  couverture('themes', extraireConstante('REF_THEMES').map((t) => t.id), 'Thèmes des fiches'),
  couverture('cats', [...new Set(ALL_CARDS.map((c) => c.cat))], 'Catégories des fiches'),
];

/* ── Totaux ───────────────────────────────────────────────────────────────── */
const tousJalons = modules.flatMap((m) => (m.repli || m.horsEditeur ? [] : m.jalons));
const totaux = {
  modules: modules.length,
  operationnels: modules.filter((m) => m.verdict === 'opérationnel').length,
  partiels: modules.filter((m) => m.verdict === 'partiel').length,
  aVerifier: modules.filter((m) => m.verdict === 'à vérifier').length,
  aFaire: modules.filter((m) => m.verdict === 'à faire').length,
  jalonsPropres: tousJalons.length,
  jalonsVerifies: tousJalons.filter((j) => j.verification).length,
  jalonsSolution: tousJalons.filter((j) => j.solution).length,
  jalonsEn: tousJalons.filter((j) => j.en).length,
  jalonsEs: tousJalons.filter((j) => j.es).length,
  fiches: fiches.length,
  fichesAvecDefis: fiches.filter((f) => !f.generique).length,
  fichesEn: fiches.filter((f) => f.en).length,
  fichesEs: fiches.filter((f) => f.es).length,
};

if (process.argv.includes('--json')) {
  process.stdout.write(JSON.stringify({ totaux, modules, fiches, autresTables }, null, 2));
  process.exit(0);
}

/* ── Rapport Markdown ─────────────────────────────────────────────────────── */
const SIGNE = { 'opérationnel': '🟢', 'à vérifier': '🔵', partiel: '🟡', 'à faire': '🔴' };
const oui = (b) => (b ? '✅' : '—');
const lignes = [];
const L = (s = '') => lignes.push(s);

L('# Inventaire des compétences');
L();
L('> Généré par `node scripts/inventaire-competences.mjs` depuis les données');
L("> réelles de l'app (export design + ajouts de contenu + traductions).");
L('> Ne pas éditer à la main : relancer la commande.');
L();
L(`**${totaux.operationnels} opérationnels · ${totaux.aVerifier} à vérifier · ${totaux.partiels} partiels · ${totaux.aFaire} à faire** sur ${totaux.modules} modules.`);
L();
L(`Jalons de l'éditeur : ${totaux.jalonsPropres} — vérifiés ${totaux.jalonsVerifies}, solution ${totaux.jalonsSolution}, EN ${totaux.jalonsEn}, ES ${totaux.jalonsEs}.`);
L(`Fiches du bac d'essai : ${totaux.fiches} — défis propres ${totaux.fichesAvecDefis}, EN ${totaux.fichesEn}, ES ${totaux.fichesEs}.`);
L();
L('🟢 outillé et traduit · 🔵 outillé ailleurs, à tester à la main · 🟡 jalons écrits mais sans vérification · 🔴 aucun jalon propre');
L();
L('## Vue d\'ensemble');
L();
L('| | Module | Branche | Niveau | Prio | Jalons | Vérifiés | Solutions | EN | ES |');
L('|---|---|---|---|---|---|---|---|---|---|');
for (const m of [...modules].sort((a, b) => a.priorite - b.priorite)) {
  const n = m.repli ? 0 : m.jalons.length;
  const v = m.horsEditeur ? 'atelier' : (n ? m.outilles : '—');
  L(`| ${SIGNE[m.verdict]} | ${m.titre} | ${m.branche} | ${m.niveau} | ${m.priorite} | ${n || '—'} | ${v} | ${m.horsEditeur ? 'atelier' : (n ? m.solutions : '—')} | ${m.titreEn ? '✅' : '—'} | ${m.titreEs ? '✅' : '—'} |`);
}
L();
L('## Ce que je ferais en premier');
L();
{
  const enTete = modules
    .filter((m) => m.verdict !== 'opérationnel' && m.actions.length)
    .sort((a, b) => a.priorite - b.priorite)
    .slice(0, 6);
  L('Par ordre de rencontre par un débutant — un module de niveau Expertise ne');
  L('sera pas atteint avant des mois, il peut rester au repli honnête sans mentir');
  L("à personne. Ce qui compte avant le concours, c'est le début du parcours.");
  L();
  enTete.forEach((m, i) => {
    L(`${i + 1}. **${m.titre}** (${m.niveau}) — ${m.actions[0]}`);
  });
  const restants = modules.filter((m) => m.priorite >= 3 && m.verdict === 'partiel').length;
  L();
  L(`Puis, sans urgence : ${restants} modules de niveau Maîtrise/Expertise, dans le même format.`);
}
L();
L('## Module par module');
L();
for (const m of modules) {
  L(`### ${SIGNE[m.verdict]} ${m.titre}`);
  L();
  L(`\`${m.id}\` — branche ${m.branche} · niveau ${m.niveau} · progression affichée ${m.pct} %`);
  L();
  L(`*${m.objectif}*`);
  L();
  if (m.repli) {
    L("Aucun jalon propre : l'élève voit les trois consignes génériques (« Explorer");
    L('librement ce module »). Le mentor répond, mais rien n\'est guidé ni vérifié.');
  } else {
    L('| Jalon | Temps | Vérification | Démo | Solution | EN | ES |');
    L('|---|---|---|---|---|---|---|');
    for (const j of m.jalons) {
      L(`| ${j.titre} | ${phaseCourte(j.phase)} | ${oui(j.verification)} | ${oui(j.demo)} | ${oui(j.solution)} | ${oui(j.en)} | ${oui(j.es)} |`);
    }
  }
  L();
  if (m.actions.length) {
    L('**À faire :**');
    L();
    for (const a of m.actions) L(`- ${a}`);
  } else {
    L('**Rien à faire** — jalons vérifiés, trois temps couverts, traduit.');
  }
  L();
}
L("## Bac d'essai — fiches et défis");
L();
L('| Fiche | Catégorie | Défis | Quiz | Exemple | EN | ES |');
L('|---|---|---|---|---|---|---|');
for (const f of fiches) {
  L(`| ${f.titre} | ${f.categorie} | ${f.generique ? '⚠️ générique' : f.defis} | ${oui(f.quiz)} | ${oui(f.exemple)} | ${oui(f.en)} | ${oui(f.es)} |`);
}
L();
L('## Le reste de la carte (traductions)');
L();
L('| Table | Entrées | EN | ES | Manquants |');
L('|---|---|---|---|---|');
for (const t of autresTables) {
  L(`| ${t.nom} | ${t.total} | ${t.en} | ${t.es} | ${t.manquants.length ? '`' + t.manquants.join('`, `') + '`' : '—'} |`);
}
L();

mkdirSync(join(root, 'docs'), { recursive: true });
writeFileSync(join(root, 'docs/INVENTAIRE-COMPETENCES.md'), lignes.join('\n'), 'utf8');

/* ── Tableau de bord HTML ─────────────────────────────────────────────────
 * Même données, lisible d'un coup d'œil et filtrable. Autonome (aucun CDN),
 * clair et sombre. Les états ne reposent jamais sur la couleur seule : point
 * coloré + mot écrit, parce qu'un rouge et un vert se ressemblent pour ~8 %
 * des hommes. */
const ETATS = {
  'opérationnel': { couleur: 'var(--st-good)', mot: 'opérationnel' },
  'à vérifier': { couleur: 'var(--st-info)', mot: 'à vérifier' },
  partiel: { couleur: 'var(--st-warn)', mot: 'partiel' },
  'à faire': { couleur: 'var(--st-crit)', mot: 'à faire' },
};
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const dateFr = new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

const pastille = (verdict) =>
  `<span class="et"><span class="pt" style="background:${ETATS[verdict].couleur}"></span>${ETATS[verdict].mot}</span>`;

const jauge = (fait, total) => {
  if (!total) return '<span class="vide">—</span>';
  const pc = Math.round((fait / total) * 100);
  return `<span class="jauge" role="img" aria-label="${fait} sur ${total}"><span class="piste"><span class="rempli" style="width:${pc}%"></span></span><span class="chiffre">${fait}/${total}</span></span>`;
};

const ligneModule = (m) => {
  const n = m.repli ? 0 : m.jalons.length;
  const verif = m.horsEditeur ? '<span class="vide">atelier Algo</span>' : jauge(m.outilles, n);
  const trad = m.titreEn && m.titreEs ? '<span class="ok">FR EN ES</span>' : `<span class="manque">${['FR', m.titreEn && 'EN', m.titreEs && 'ES'].filter(Boolean).join(' ')}</span>`;
  return `<tr data-verdict="${esc(m.verdict)}" data-prio="${m.priorite}">
    <td>${pastille(m.verdict)}</td>
    <td class="nom"><strong>${esc(m.titre)}</strong><span class="sous">${esc(m.branche)} · ${esc(m.niveau)}</span></td>
    <td>${n || '<span class="vide">—</span>'}</td>
    <td>${verif}</td>
    <td>${trad}</td>
    <td class="actions">${m.actions.length ? '<ul>' + m.actions.map((a) => `<li>${esc(a)}</li>`).join('') + '</ul>' : '<span class="ok">rien à faire</span>'}</td>
  </tr>`;
};

const tuile = (valeur, mot, couleur) =>
  `<div class="tuile"><span class="pt gros" style="background:${couleur}"></span><span class="val">${valeur}</span><span class="lab">${mot}</span></div>`;

const htmlDoc = `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>AIssistant — inventaire des compétences</title>
<style>
  :root {
    color-scheme: light dark;
    --plan: #f9f9f7; --surface: #fcfcfb;
    --ink: #0b0b0b; --ink-2: #52514e; --ink-3: #898781;
    --trait: #e1e0d9; --bord: rgba(11,11,11,0.10);
    --st-good: #0ca30c; --st-warn: #fab219; --st-crit: #d03b3b; --st-info: #2a78d6;
    --jauge-fond: #e1e0d9; --jauge-plein: #2a78d6;
  }
  @media (prefers-color-scheme: dark) {
    :root {
      --plan: #0d0d0d; --surface: #1a1a19;
      --ink: #ffffff; --ink-2: #c3c2b7; --ink-3: #898781;
      --trait: #2c2c2a; --bord: rgba(255,255,255,0.10);
      --jauge-fond: #2c2c2a; --jauge-plein: #3987e5;
    }
  }
  * { box-sizing: border-box; }
  body {
    margin: 0; padding: 32px 20px 64px;
    background: var(--plan); color: var(--ink);
    font: 15px/1.55 system-ui, -apple-system, "Segoe UI", sans-serif;
  }
  .page { max-width: 1080px; margin: 0 auto; }
  h1 { font-size: 26px; margin: 0 0 6px; letter-spacing: -0.01em; }
  .chapeau { color: var(--ink-2); margin: 0 0 28px; max-width: 68ch; }
  h2 { font-size: 17px; margin: 36px 0 12px; }
  .tuiles { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 8px; }
  .tuile {
    display: flex; align-items: baseline; gap: 8px;
    background: var(--surface); border: 1px solid var(--bord); border-radius: 12px;
    padding: 12px 16px; min-width: 150px;
  }
  .tuile .val { font-size: 24px; font-weight: 700; }
  .tuile .lab { color: var(--ink-2); font-size: 13px; }
  .pt { width: 9px; height: 9px; border-radius: 50%; display: inline-block; flex: none; }
  .pt.gros { width: 11px; height: 11px; align-self: center; }
  .et { display: inline-flex; align-items: center; gap: 7px; white-space: nowrap; font-size: 13px; color: var(--ink-2); }
  .filtres { display: flex; flex-wrap: wrap; gap: 8px; margin: 18px 0 12px; }
  .filtres button {
    font: inherit; font-size: 13px; cursor: pointer;
    background: var(--surface); color: var(--ink-2);
    border: 1px solid var(--bord); border-radius: 999px; padding: 6px 14px;
  }
  .filtres button[aria-pressed="true"] { background: var(--ink); color: var(--surface); border-color: var(--ink); }
  table { width: 100%; border-collapse: collapse; background: var(--surface); border: 1px solid var(--bord); border-radius: 12px; overflow: hidden; }
  th, td { text-align: left; padding: 11px 14px; border-bottom: 1px solid var(--trait); vertical-align: top; font-size: 13.5px; }
  th { font-size: 12px; text-transform: uppercase; letter-spacing: 0.04em; color: var(--ink-3); font-weight: 600; }
  tr:last-child td { border-bottom: 0; }
  .nom strong { display: block; font-size: 14px; }
  .nom .sous { color: var(--ink-3); font-size: 12px; }
  .actions ul { margin: 0; padding-left: 16px; color: var(--ink-2); }
  .actions li { margin: 2px 0; }
  .ok { color: var(--ink-3); }
  .vide { color: var(--ink-3); }
  .manque { color: var(--ink-2); }
  .jauge { display: inline-flex; align-items: center; gap: 8px; }
  .piste { width: 54px; height: 6px; border-radius: 3px; background: var(--jauge-fond); overflow: hidden; flex: none; }
  .rempli { display: block; height: 100%; border-radius: 3px; background: var(--jauge-plein); }
  .chiffre { font-variant-numeric: tabular-nums; color: var(--ink-2); font-size: 12.5px; }
  footer { margin-top: 40px; color: var(--ink-3); font-size: 12.5px; }
  code { background: var(--surface); border: 1px solid var(--bord); border-radius: 5px; padding: 1px 5px; font-size: 12.5px; }
</style>
</head>
<body>
<div class="page">
  <h1>Inventaire des compétences</h1>
  <p class="chapeau">
    Généré le ${dateFr} par <code>node scripts/inventaire-competences.mjs</code>,
    depuis les données réelles de l'app — pas une liste tenue à la main.
    Relancez la commande après chaque lot de contenu : ce tableau se met à jour tout seul.
  </p>

  <div class="tuiles">
    ${tuile(totaux.operationnels, 'opérationnels', 'var(--st-good)')}
    ${tuile(totaux.aVerifier, 'à vérifier', 'var(--st-info)')}
    ${tuile(totaux.partiels, 'partiels', 'var(--st-warn)')}
    ${tuile(totaux.aFaire, 'à faire', 'var(--st-crit)')}
  </div>
  <p class="chapeau" style="margin:10px 0 0">
    Jalons de l'éditeur : <strong>${totaux.jalonsVerifies}/${totaux.jalonsPropres}</strong> vérifiés par le mentor.
    Fiches du bac d'essai : <strong>${totaux.fichesAvecDefis}/${totaux.fiches}</strong> avec leurs propres défis.
  </p>

  <h2>Les 25 modules, par ordre de rencontre</h2>
  <div class="filtres" id="filtres">
    <button data-f="tous" aria-pressed="true">Tous</button>
    <button data-f="reste" aria-pressed="false">Ce qui reste à faire</button>
    <button data-f="prio" aria-pressed="false">Début du parcours (Découverte + Aisance)</button>
  </div>
  <table>
    <thead><tr><th>État</th><th>Module</th><th>Jalons</th><th>Vérifiés</th><th>Titre traduit</th><th>À faire</th></tr></thead>
    <tbody id="corps">
      ${[...modules].sort((a, b) => a.priorite - b.priorite || a.titre.localeCompare(b.titre)).map(ligneModule).join('\n      ')}
    </tbody>
  </table>

  <h2>Bac d'essai — ${totaux.fiches} fiches</h2>
  <table>
    <thead><tr><th>Fiche</th><th>Catégorie</th><th>Défis</th><th>Quiz</th><th>Traduite</th></tr></thead>
    <tbody>
      ${fiches.map((f) => `<tr>
        <td class="nom"><strong>${esc(f.titre)}</strong></td>
        <td>${esc(f.categorie)}</td>
        <td>${f.generique ? '<span class="et"><span class="pt" style="background:var(--st-warn)"></span>générique</span>' : f.defis}</td>
        <td>${f.quiz ? '<span class="ok">oui</span>' : '<span class="vide">—</span>'}</td>
        <td>${f.en && f.es ? '<span class="ok">EN ES</span>' : '<span class="manque">incomplète</span>'}</td>
      </tr>`).join('\n      ')}
    </tbody>
  </table>

  <h2>Le reste de la carte</h2>
  <table>
    <thead><tr><th>Table</th><th>Entrées</th><th>EN</th><th>ES</th><th>Manquants</th></tr></thead>
    <tbody>
      ${autresTables.map((t) => `<tr>
        <td class="nom"><strong>${esc(t.nom)}</strong></td>
        <td>${t.total}</td><td>${t.en}</td><td>${t.es}</td>
        <td>${t.manquants.length ? '<span class="et"><span class="pt" style="background:var(--st-warn)"></span>' + t.manquants.map(esc).join(', ') + '</span>' : '<span class="ok">complet</span>'}</td>
      </tr>`).join('\n      ')}
    </tbody>
  </table>

  <footer>
    « Vérifiés » = le mentor sait dire « oui / presque » sur le jalon (OBJ_SPEC).
    Sans lui, l'élève voit un message honnête : « ce jalon n'a pas encore son parcours guidé ».
    Les deux modules d'algorithmique s'entraînent dans l'atelier Algo, avec leur propre validation.
  </footer>
</div>
<script>
  const corps = document.getElementById('corps');
  document.getElementById('filtres').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    for (const x of document.querySelectorAll('#filtres button')) x.setAttribute('aria-pressed', String(x === b));
    const f = b.dataset.f;
    for (const tr of corps.rows) {
      const garde =
        f === 'tous' ? true :
        f === 'reste' ? tr.dataset.verdict !== 'opérationnel' :
        Number(tr.dataset.prio) <= 2;
      tr.hidden = !garde;
    }
  });
</script>
</body>
</html>
`;
writeFileSync(join(root, 'docs/inventaire-competences.html'), htmlDoc, 'utf8');

/* ── Résumé console ───────────────────────────────────────────────────────── */
const pad = (s, n) => String(s).padEnd(n);
console.log('');
console.log(`  ${totaux.operationnels} opérationnels · ${totaux.aVerifier} à vérifier · ${totaux.partiels} partiels · ${totaux.aFaire} à faire   (${totaux.modules} modules)`);
console.log('');
for (const m of [...modules].sort((a, b) => a.priorite - b.priorite)) {
  console.log(`  ${SIGNE[m.verdict]} ${pad(m.titre, 28)} ${pad(m.repli ? '—' : m.jalons.length + ' jalons', 10)} ${m.actions.length ? m.actions.length + ' action(s)' : 'complet'}`);
}
console.log('');
console.log(`  Jalons ${totaux.jalonsVerifies}/${totaux.jalonsPropres} vérifiés · EN ${totaux.jalonsEn} · ES ${totaux.jalonsEs}`);
console.log(`  Fiches ${totaux.fichesAvecDefis}/${totaux.fiches} avec défis propres · EN ${totaux.fichesEn} · ES ${totaux.fichesEs}`);
for (const t of autresTables.filter((x) => x.manquants.length)) {
  console.log(`  ⚠ ${t.nom} : ${t.manquants.join(', ')} non traduit(s)`);
}
console.log('');
console.log('  → docs/INVENTAIRE-COMPETENCES.md  ·  docs/inventaire-competences.html');
console.log('');
