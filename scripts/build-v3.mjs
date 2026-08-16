#!/usr/bin/env node
/* ────────────────────────────────────────────────────────────────────────────
 * build-v3 — compile la maquette design v3 en front servi par l'app.
 *
 *   design/v3/AIssistant.dc.html  (export Claude design, PRISTINE — ne pas éditer)
 *   design/v3/support.js          (runtime dc, PRISTINE)
 *   scripts/v3-bridge.methods.js  (méthodes injectées : mentor → API Gemini)
 *        │
 *        ▼  node scripts/build-v3.mjs
 *   public/v3/index.html          (maquette + pont API, générée)
 *   public/v3/support.js          (runtime avec React/Babel auto-hébergés)
 *
 * Quand un nouvel export du design arrive : remplacer les fichiers de design/v3
 * puis relancer `npm run build:v3`. Chaque greffe est vérifiée par une
 * assertion — si l'export a changé au point de casser un ancrage, le build
 * échoue avec un message clair au lieu de produire un front silencieusement
 * cassé.
 * ──────────────────────────────────────────────────────────────────────────── */
import { existsSync, readFileSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { angliciser, RENOMMAGES } from './identifiants-anglais.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');

function replaceOnce(source, label, pattern, replacement) {
  const matches = typeof pattern === 'string'
    ? source.split(pattern).length - 1
    : (source.match(pattern) || []).length;
  if (matches !== 1) {
    throw new Error(
      `[build-v3] ancrage « ${label} » trouvé ${matches} fois (attendu : 1).\n` +
      `L'export du design a probablement changé — ajuster scripts/build-v3.mjs.`
    );
  }
  return source.replace(pattern, replacement);
}

// ── 0. Runtime vendor : garanti présent, sinon téléchargé ───────────────────
// Ces trois fichiers sont suivis dans git, mais un environnement qui en serait
// privé (clone partiel, dossier purgé) produirait une page dont le runtime
// 404 — le squelette {{ }} en production, sans alerte. Donc : vérification de
// présence ET de taille, téléchargement CDN si besoin, échec bruyant sinon.
const VENDORS = [
  { file: 'public/v3/vendor/react.production.min.js', min: 5_000, pkg: 'react@18.3.1/umd/react.production.min.js' },
  { file: 'public/v3/vendor/react-dom.production.min.js', min: 80_000, pkg: 'react-dom@18.3.1/umd/react-dom.production.min.js' },
  { file: 'public/v3/vendor/babel.min.js', min: 1_500_000, pkg: '@babel/standalone@7.29.0/babel.min.js' },
];
for (const v of VENDORS) {
  const target = join(root, v.file);
  if (existsSync(target) && statSync(target).size >= v.min) continue;
  const urls = [`https://unpkg.com/${v.pkg}`, `https://cdn.jsdelivr.net/npm/${v.pkg}`];
  let done = false;
  let lastErr = null;
  for (const url of urls) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < v.min) throw new Error(`fichier suspect (${buf.length} octets)`);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, buf);
      console.log(`[build-v3] vendor téléchargé : ${v.file} (${Math.round(buf.length / 1024)} ko, ${new URL(url).host})`);
      done = true;
      break;
    } catch (err) {
      lastErr = err;
    }
  }
  if (!done) {
    throw new Error(
      `[build-v3] vendor manquant et téléchargement impossible : ${v.file}\n` +
      `Dernière erreur : ${lastErr}\n` +
      `Sans ce fichier, la page servirait le squelette {{ }} (runtime absent).`
    );
  }
}

// ── 1. Charger les sources ──────────────────────────────────────────────────
let html = read('design/v3/AIssistant.dc.html');
let support = read('design/v3/support.js');
const bridge = read('scripts/v3-bridge.methods.js');

// ── 1ter. Identifiants Python en anglais dans les trois langues ─────────────
// Table des renommages dans scripts/identifiants-anglais.mjs, partagée avec
// audit-content.mjs : deux listes auraient divergé et l'audit aurait cessé de
// refléter ce que voit l'élève. Appliqué AVANT l'injection du contenu
// additionnel — celui-ci est déjà écrit en anglais, le recompter ferait
// échouer les assertions.
html = angliciser(html);
console.log(`[build-v3] identifiants Python unifiés en anglais (${RENOMMAGES.length} renommages).`);

// ── 1bis. Contenu additionnel (exercices) ───────────────────────────────────
// Étend les constantes du design (PLAY_EXOS, OBJ_SPEC, OBJ_SOL, milestones)
// sans modifier l'export pristine. Audité par scripts/audit-content.mjs.
// Résolution du point d'insertion des solutions. Fichier partagé avec
// audit-content.mjs : une seule source, sinon la simulation de l'audit cesse
// de refléter le runtime et ne prouve plus rien.
const ancreStructurelle = read('scripts/ancre-structurelle.js');
const contentAdditions = ancreStructurelle + '\n' + read('scripts/v3-content-additions.js');
html = replaceOnce(
  html,
  'contenu additionnel exercices',
  'class Component extends DCLogic {',
  contentAdditions + '\n\nclass Component extends DCLogic {'
);

// ── 2. Greffe du pont API dans la classe logique ────────────────────────────
// 2a. Les méthodes du pont entrent en tête de classe.
html = replaceOnce(
  html,
  'classe logique',
  'class Component extends DCLogic {',
  'class Component extends DCLogic {\n' + bridge + '\n'
);

// 2b. La branche « réponse générique scriptée » du chat devient un appel réel
//     à /api/gemini/explain (streaming). Les branches UI_RE et LOST_RE de
//     sendDraft restent locales : instantanées, gratuites, voulues.
const genericBranch =
  /this\.later\(\(\) => \{\s*const \{ obj \} = this\.currentCtx\(\);\s*this\.say\("Bonne question[^]*?\}, 400\);/;
html = replaceOnce(html, 'branche générique du chat', genericBranch, 'this.mentorAsk(q);');

// ── 3. Métadonnées de page ──────────────────────────────────────────────────
html = replaceOnce(html, 'balise html', '<html>', '<html lang="fr">');
html = replaceOnce(
  html,
  'titre',
  '<meta charset="utf-8">',
  '<meta charset="utf-8">\n<title>AIssistant — Apprendre Python avec un mentor IA</title>' +
  // Marque dans l'onglet. Chemins ABSOLUS : la page est servie sous /v3/, un
  // chemin relatif chercherait /v3/logo/. Le SVG fourni est un PNG encapsulé
  // (192 Ko, viewBox non carré) — on sert les PNG carrés dérivés, plus légers
  // et nets à 32 px.
  '\n<link rel="icon" type="image/png" sizes="32x32" href="/logo/mark-32.png">' +
  '\n<link rel="icon" type="image/png" sizes="512x512" href="/logo/mark-512.png">' +
  '\n<link rel="apple-touch-icon" sizes="180x180" href="/logo/mark-180.png">'
);

// Marque de l'en-tête : le pictogramme générique « auto_awesome » cède la place
// au logo. On garde la pastille ronde et son dégradé — c'est le fond sur lequel
// la marque a été dessinée — et on y pose l'image à la place de la glyphe.
html = replaceOnce(
  html,
  'logo dans l’en-tête',
  '<span class="mso" style="width:26px;height:26px;display:inline-flex;align-items:center;justify-content:center;border-radius:999px;color:#ecfeff;background:linear-gradient(180deg,#0ea5e9 0%,#0369a1 100%);box-shadow:0 1px 0 rgba(255,255,255,0.52) inset,0 5px 14px rgba(3,105,161,0.24);font-size:17px">auto_awesome</span>',
  // Ni dégradé ni ombre : la marque se suffit, la pastille bleue la redoublait.
  // Plus de recadrage non plus — l'arrondi est dessiné DANS l'image. Agrandir
  // puis rogner, comme le faisait la version précédente, mangerait maintenant
  // les oreilles.
  '<span data-marque="1" style="width:44px;height:44px;display:inline-flex;align-items:center;justify-content:center">' +
  '<img src="/logo/mark-180.png" alt="AIssistant" width="44" height="44" style="display:block;width:44px;height:44px"></span>'
);

// ── 3bis. Adaptations petits écrans ─────────────────────────────────────────
// Le mode compact de la maquette ne s'activait qu'en dessous de 690 px de
// hauteur : trop tard pour un Full HD avec barre navigateur (≈ 940 px) ou un
// portable en échelle 125 % (≈ 864 px). Palier remonté à 780, complété par
// une feuille de style condensée (scripts/v3-responsive.css) sous 1010 px.
html = replaceOnce(
  html,
  'seuil compact',
  'const compact = window.innerHeight < 690;',
  'const compact = window.innerHeight < 780;'
);
// Sous 780px de hauteur, la maquette supprimait purement la consigne de
// l'étape — sans repli de secours, sans bouton pour la rappeler. Or c'est
// l'énoncé de l'exercice, et tout téléphone est sous ce seuil une fois la
// barre du navigateur déduite : l'élève y voyait un bouton « Vérifier » sans
// jamais savoir quoi vérifier. La consigne ne s'efface plus que tant que la
// carte est repliée — la déplier la ramène.
html = replaceOnce(
  html,
  'consigne en mode compact',
  'showInstrFull: level >= 2 && !s.compact,',
  'showInstrFull: level >= 2 && (!s.compact || !s.objFolded),'
);
// Marqueur de régime sur la racine : le CSS doit pouvoir retirer ce qui n'a
// aucun sens au doigt (poignées de redimensionnement des volets, qui n'écoutent
// que la souris et qui, sur téléphone, longent le bord droit de l'écran par
// dessus le code).
html = replaceOnce(
  html,
  'racine : marqueur de régime',
  '<div data-theme="{{ theme }}" style="position:fixed;inset:0;',
  '<div data-theme="{{ theme }}" data-mobile="{{ mobAttr }}" style="position:fixed;inset:0;'
);
const responsiveCss = read('scripts/v3-responsive.css');
html = replaceOnce(
  html,
  'injection CSS responsive',
  '</helmet>',
  '<style data-v3-responsive>\n' + responsiveCss + '</style>\n</helmet>'
);

// ── 3ter. Regarder la mise en page téléphone depuis un poste fixe ───────────
// Sans cela, vérifier le mobile suppose un appareil sous la main ou l'émulation
// du navigateur — et on ne peut ni le faire constater à quelqu'un, ni l'écrire
// dans un scénario de test. `?vue=mobile` force le régime téléphone à n'importe
// quelle largeur. Aucun bouton ne l'active : l'adresse, et rien d'autre, donc
// aucun risque de le déclencher par mégarde.
// Le drapeau est lu UNE fois puis mémorisé sur l'instance : la fonction hôte
// tourne à chaque redimensionnement, et relire l'adresse à chaque passage
// coûterait un parsing d'URL pour un résultat qui ne change jamais.
html = replaceOnce(
  html,
  'régime mobile forcé par l’adresse',
  '      const mobile = window.innerWidth < 760 || (window.innerHeight < 520 && window.innerWidth < 1000);',
  `      if (this._forceMobile === undefined) {
        try {
          const vue = new URLSearchParams(window.location.search).get('vue');
          this._forceMobile = vue === 'mobile' || vue === 'telephone';
        } catch (e) { this._forceMobile = false; }
      }
      const mobile = this._forceMobile
        || window.innerWidth < 760
        || (window.innerHeight < 520 && window.innerWidth < 1000);`
);

// ── 3quater bis. Fil conversationnel sur téléphone ──────────────────────────
// Sur 390 px, l'atelier complet ne tient pas. Le fil du mentor devient la
// surface principale et l'éditeur le volet qu'on ouvre — l'inverse de la
// maquette. La plomberie existait déjà : le fil porte des messages à boutons
// (offerHelp), et « Explique » comme « Solution » y sont câblés depuis le
// début. Manquaient « Vérifier », un message d'ouverture, et l'atterrissage.

// 1. La rangée d'actions du fil se laisse désigner par le CSS : au doigt, les
//    28 px de haut de la maquette sont une cible manquée sur deux.
html = replaceOnce(
  html,
  'rangée d’actions du fil',
  '                            <span style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">',
  '                            <span data-fil-actions="1" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">'
);

// 2. « Vérifier » rejoint « Explique » et « Solution » DANS le fil. Les trois
//    sont déterministes : aucune ne passe par le modèle, donc la leçon reste
//    praticable quota épuisé ou dans la copie autonome sans /api.
const boutonSolutionFil =
  '                                <span class="mso" style="font-size:14px;color:var(--app-accent)">code</span>{{ tShowSol }}\n' +
  '                              </button>';
html = replaceOnce(
  html,
  '« Vérifier » dans le fil',
  boutonSolutionFil,
  boutonSolutionFil + '\n' +
  '                              <button type="button" onClick="{{ m.onVerify }}" style="display:inline-flex;align-items:center;gap:5px;height:28px;padding:0 11px;border:0;border-radius:999px;background:transparent;color:var(--app-text);font-family:inherit;font-size:10.5px;font-weight:800;cursor:pointer;box-shadow:var(--glass-raise),var(--halo);transition:box-shadow .12s ease,background .12s ease" style-hover="background:rgba(255,255,255,0.07)">\n' +
  '                                <span class="mso" style="font-size:14px;color:var(--app-success)">check_circle</span>{{ tVerify }}\n' +
  '                              </button>'
);

// 3. Le handler correspondant, à côté de ceux qui existent déjà.
html = replaceOnce(
  html,
  'handler « Vérifier » du fil',
  '        onSolution: () => this.openSolution(),',
  '        onSolution: () => this.openSolution(),\n        onVerify: () => this.verifierDepuisLeFil(),'
);

// 3bis. Données du texte à trou, pour le message qui le porte. Les lignes
//    viennent de l'état (construireExoTrous les dérive de START_CODE) ; le
//    balisage n'en connaît que la forme. Le liseré d'un champ passe au rouge
//    quand le contrôle l'a désigné : dire « ligne 5 » sans le montrer oblige à
//    recompter les lignes sur un écran de 390 px.
html = replaceOnce(
  html,
  'données du texte à trou',
  '        onVerify: () => this.verifierDepuisLeFil(),',
  `        onVerify: () => this.verifierDepuisLeFil(),
        hasTrous: !!m.trous,
        trousLignes: (((s.exoTrous && s.exoTrous.lignes) || []).map((L) => ({
          no: L.no,
          segments: L.segments.map((g) => ({
            texte: g.texte || '',
            estTexte: !!g.estTexte,
            estTrou: !!g.estTrou,
            idx: String(g.idx == null ? '' : g.idx),
            taille: String(g.taille || 6),
            bord: (g.estTrou && s.exoTrous && (s.exoTrous.faux || []).includes(g.idx))
              ? 'var(--app-danger)' : 'var(--app-accent)',
          })),
        }))),
        trousAide: this.tUi('trouAide'),
        trousVerrou: this.tUi('trouVerrou'),
        trousOuvert: !(s.exoTrous && s.exoTrous.valide),
        tTrouIndice: this.tUi('trouIndiceBtn'),
        tTrouVerifier: this.tUi('trouVerifier'),
        tTrouSolution: this.tUi('trouSolutionBtn'),
        trousCoince: !!(s.exoTrous && (s.exoTrous.essais || 0) >= 1 && !s.exoTrous.valide),
        onIndice: () => this.indiceTrous(),
        onVerifierTrous: () => this.verifierTrous(),
        onSolutionTrous: () => this.solutionTrous(),`
);

// 4. L'atterrissage se greffe plus bas, sur « volet gauche au retour du
//    mobile » : cette greffe-là est déjà propriétaire de la ligne de bascule,
//    et deux greffes sur le même ancrage se mangent l'une l'autre.

// NOTE — tentative écartée : ranger le panneau de solution À CÔTÉ du code.
//
// Le panneau s'ouvre sur la colonne de code et masque les lignes mêmes qu'il
// dit de recopier. Le calcul de `solPos` dans openSolution (« let left = rect ?
// rect.left : 80 ») semblait en être la cause — ce n'est pas lui : en forçant
// `left` à une valeur arbitraire, une sonde confirme que la fonction s'exécute
// avec cette valeur, et le panneau ne bouge pas d'un pixel. Ce résultat reste
// INEXPLIQUÉ ; ne pas repartir de l'hypothèse « il suffit de corriger solPos ».
// (Piste non vérifiée : la sonde mesurait peut-être un enfant `position:fixed`
// plutôt que le conteneur positionné. À écarter d'abord si le sujet revient.)
//
// Contexte utile : le panneau ANCRÉ À DROITE, avec son libellé « à recopier à
// gauche », n'existe dans aucun export du dépôt. L'export adopté (10/08) n'a
// qu'un seul panneau, flottant, et pas ce libellé. Cette mise en page vient
// d'un export de design plus récent, resté hors du projet — elle s'obtient en
// déposant ce nouvel export dans design/v3 puis en relançant le build, pas en
// la codant à la main. Les assertions replaceOnce signaleront bruyamment les
// ancrages qui auraient bougé.

// 5un. Le panneau de solution dit ce qu'on attend de sa lecture.
//    Le titre seul laisse l'élève devant un diff sans consigne : « Solution
//    proposée », et puis quoi ? La maquette d'origine disait « à recopier à
//    gauche » — juste quand le panneau est ancré à droite, faux ici où il
//    flotte AU-DESSUS du code. Formulation sans repère de position, donc vraie
//    quel que soit l'ancrage, et qui survivra à un réancrage éventuel.
html = replaceOnce(
  html,
  'sous-titre du panneau de solution',
  '<span style="flex:1;min-width:0;font-family:Inter,sans-serif;font-size:11px;font-weight:900;letter-spacing:0.04em;text-transform:uppercase;color:var(--app-text)">{{ solTitle }}</span>',
  '<span style="flex:1;min-width:0;font-family:Inter,sans-serif;font-size:11px;font-weight:900;letter-spacing:0.04em;text-transform:uppercase;color:var(--app-text)">{{ solTitle }}</span>' +
  '<span style="flex-shrink:0;margin-right:8px;font-size:10.5px;font-weight:600;color:var(--app-muted)">{{ tSolRecopier }}</span>'
);

// 5zero. Écran trop petit : on l'annonce au lieu de servir une mise en page
//    rétrécie. Décision produit pour la fenêtre du concours — le mode
//    conversationnel mobile existe (fil, texte à trou) mais n'est pas fini, et
//    une première impression se joue une fois.
//    Le voile ne tombe QUE sur un vrai petit écran : `_forceMobile` (?vue=mobile)
//    ouvre le mode téléphone pour qui veut le démontrer, sans être bloqué.
//    z-index au-dessus de tout, y compris la barre d'onglets (8400) et le
//    mentor flottant (8500).
html = replaceOnce(
  html,
  'voile « ouvrez sur ordinateur »',
  '    <sc-if value="{{ isMobile }}" hint-placeholder-val="{{ false }}">\n      <nav style="position:fixed;left:0;right:0;bottom:0;z-index:8400;',
  `    <sc-if value="{{ ecranTropPetit }}" hint-placeholder-val="{{ false }}">
      <div role="dialog" aria-modal="true" aria-label="{{ tMobTitre }}" style="position:fixed;inset:0;z-index:9600;display:flex;align-items:center;justify-content:center;padding:28px;background:var(--app-bg)">
        <div style="max-width:340px;text-align:center">
          <span class="mso" style="font-size:44px;color:var(--app-accent)">desktop_windows</span>
          <h1 style="margin:14px 0 0;font-family:'Plus Jakarta Sans',Inter,sans-serif;font-size:21px;font-weight:800;letter-spacing:-0.01em;color:var(--app-text)">{{ tMobTitre }}</h1>
          <p style="margin:12px 0 0;font-size:13.5px;line-height:1.6;color:var(--app-text-soft);text-wrap:pretty">{{ tMobCorps }}</p>
          <p style="margin:16px 0 0;font-size:11.5px;color:var(--app-muted)">{{ tMobEnCours }}</p>
        </div>
      </div>
    </sc-if>
    <sc-if value="{{ isMobile }}" hint-placeholder-val="{{ false }}">
      <nav style="position:fixed;left:0;right:0;bottom:0;z-index:8400;`
);

// 5quater. Le bloc « texte à trou » dans un message du fil.
//    Les champs ne portent NI value NI onChange : les lier à l'état ferait un
//    setState par frappe, le fil se re-rendrait en entier et le focus sauterait
//    (startRename doit déjà le remettre à la main pour un seul champ). Le DOM
//    garde le texte, verifierTrous() le lit au moment du contrôle.
//    autoCorrect/autoCapitalize à off : sans eux iOS renvoie « Def » et la
//    comparaison échoue sur une majuscule que l'élève n'a pas tapée.
const champTrou =
  '<input data-trou="{{ S.idx }}" size="{{ S.taille }}" type="text" ' +
  'autoCorrect="off" autoCapitalize="off" autoComplete="off" spellcheck="false" ' +
  'aria-label="{{ m.trousAide }}" ' +
  'style="min-width:72px;height:34px;margin:0 3px;padding:0 8px;border:1px dashed {{ S.bord }};' +
  'border-radius:8px;background:rgba(255,255,255,0.04);color:var(--app-text);' +
  'font-family:\'JetBrains Mono\',monospace;font-size:13px;text-align:center;scroll-margin-block:96px">';
html = replaceOnce(
  html,
  'bloc texte à trou du fil',
  '                          <span style="display:block;white-space:pre-wrap">{{ m.text }}</span>',
  `                          <span style="display:block;white-space:pre-wrap">{{ m.text }}</span>
                          <sc-if value="{{ m.hasTrous }}" hint-placeholder-val="{{ false }}">
                            <div data-trous-bloc="1" style="margin-top:10px;padding:10px 4px 10px 0;border-radius:12px;background:var(--app-panel-muted);overflow-x:auto;overflow-y:hidden">
                              <sc-for list="{{ m.trousLignes }}" as="L" hint-placeholder-count="6">
                                <div style="display:flex;align-items:center;gap:10px;min-height:34px;white-space:nowrap">
                                  <span style="flex-shrink:0;width:26px;text-align:right;font-family:'JetBrains Mono',monospace;font-size:11px;color:var(--app-muted)">{{ L.no }}</span>
                                  <span style="display:flex;align-items:center">
                                    <sc-for list="{{ L.segments }}" as="S" hint-placeholder-count="2">
                                      <sc-if value="{{ S.estTexte }}" hint-placeholder-val="{{ true }}"><span style="font-family:'JetBrains Mono',monospace;font-size:13px;color:var(--app-text-soft);white-space:pre">{{ S.texte }}</span></sc-if>
                                      <sc-if value="{{ S.estTrou }}" hint-placeholder-val="{{ false }}">${champTrou}</sc-if>
                                    </sc-for>
                                  </span>
                                </div>
                              </sc-for>
                            </div>
                            <span style="display:block;margin-top:8px;font-size:11px;color:var(--app-muted)">{{ m.trousAide }}</span>
                            <span data-fil-actions="1" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">
                              <button type="button" onClick="{{ m.onIndice }}" style="display:inline-flex;align-items:center;gap:5px;height:28px;padding:0 11px;border:0;border-radius:999px;background:transparent;color:var(--app-text);font-family:inherit;font-size:10.5px;font-weight:800;cursor:pointer;box-shadow:var(--glass-raise),var(--halo)">
                                <span class="mso" style="font-size:14px;color:var(--app-accent)">lightbulb</span>{{ m.tTrouIndice }}
                              </button>
                              <button type="button" onClick="{{ m.onVerifierTrous }}" style="display:inline-flex;align-items:center;gap:5px;height:28px;padding:0 13px;border:0;border-radius:999px;background:var(--app-accent);color:#fff;font-family:inherit;font-size:10.5px;font-weight:800;cursor:pointer">
                                <span class="mso" style="font-size:14px">check_circle</span>{{ m.tTrouVerifier }}
                              </button>
                              <sc-if value="{{ m.trousCoince }}" hint-placeholder-val="{{ false }}">
                                <button type="button" onClick="{{ m.onSolutionTrous }}" style="display:inline-flex;align-items:center;gap:5px;height:28px;padding:0 11px;border:0;border-radius:999px;background:transparent;color:var(--app-text-soft);font-family:inherit;font-size:10.5px;font-weight:800;cursor:pointer;box-shadow:var(--glass-raise),var(--halo)">
                                  <span class="mso" style="font-size:14px;color:var(--app-muted)">key</span>{{ m.tTrouSolution }}
                                </button>
                              </sc-if>
                            </span>
                            <sc-if value="{{ m.trousOuvert }}" hint-placeholder-val="{{ true }}">
                              <span style="display:flex;align-items:center;gap:8px;margin-top:10px;padding:9px 12px;border-radius:10px;background:rgba(255,255,255,0.03);font-size:11px;color:var(--app-muted)">
                                <span class="mso" style="font-size:15px">lock</span>{{ m.trousVerrou }}
                              </span>
                            </sc-if>
                          </sc-if>`
);

// 5ter. Le conteneur qui fait défiler le fil. Il n'a aucun attribut stable
//    dans l'export, et en paysage la colonne flex du volet l'écrase à 0 px :
//    le mode conversationnel se retrouve sans surface. Le marquer permet au
//    CSS de lui poser un plancher — et à calerFilEnBas de le retrouver sans
//    dépendre de data-dc-tpl, un index généré qui bouge à chaque gabarit.
html = replaceOnce(
  html,
  'conteneur défilant du fil',
  '                <div style="flex:1;min-height:0;overflow-y:auto;margin:0 0 10px;padding:0;display:flex;flex-direction:column;gap:8px;border:0;border-radius:0;background:transparent">\n                  <sc-for list="{{ thread }}"',
  '                <div data-fil="1" style="flex:1;min-height:0;overflow-y:auto;margin:0 0 10px;padding:0;display:flex;flex-direction:column;gap:8px;border:0;border-radius:0;background:transparent">\n                  <sc-for list="{{ thread }}"'
);

// 5bis. La rangée auxiliaire du mentor (« Capture d'écran », « Écoute
//    passive ») se laisse désigner : en paysage sur téléphone, 390 px de haut,
//    elle prend 40 px que le fil n'a pas. Le CSS l'escamote dans ce seul cas.
html = replaceOnce(
  html,
  'rangée auxiliaire du mentor',
  '                  <div style="display:flex;align-items:center;gap:7px">\n                    <button type="button" onClick="{{ analyzeScreen }}"',
  '                  <div data-mentor-aux="1" style="display:flex;align-items:center;gap:7px">\n                    <button type="button" onClick="{{ analyzeScreen }}"'
);

// 5. Le message d'accueil du fil, semé à la construction, désignait l'éditeur
//    par sa position — « à gauche » — et promettait un guidage « avec ma
//    souris ». Sur téléphone l'éditeur est AU-DESSUS et il n'y a pas de
//    souris : deux affirmations fausses dès la première phrase que lit
//    l'élève. Formulation neutre, juste dans les deux mises en page.
//    (La table mentorHello du pont porte les trois langues ; celle-ci est la
//    valeur française semée dans l'état initial, avant tout rendu.)
html = replaceOnce(
  html,
  'accueil du mentor sans repère de position',
  '    thread: [{ role: \'bot\', text: "Je suis votre mentor. Sélectionnez une ligne à gauche puis demandez-moi de la montrer — je vous guide avec ma souris." }],',
  '    thread: [{ role: \'bot\', text: "Je suis votre mentor. Sélectionnez une ligne dans l’éditeur puis demandez-moi de la montrer — je vous guide pas à pas." }],'
);

// ── 3quater. Qui cède la place entre 1280 et 1600 px ────────────────────────
// La maquette fait sortir le mentor de la colonne dès 1600 px : il devient une
// fenêtre flottante ancrée en bas à droite. Or le mentor surligne des lignes
// précises du code (marqueur SURLIGNAGE, api/_lib/core.ts) — le calque masque
// justement ce qu'il commente, et l'élève doit le fermer pour lire. À 1517 px
// la fenêtre laisse ~893 px de code visible ; le mentor docké en laisse ~1180.
//
// Donc on scinde le palier : `narrow` (< 1600) garde le resserrement du
// mobilier et replie désormais le volet gauche — les étapes, que la bande
// d'objectif résume déjà (« Étape n/N — titre »). Le nouveau `float` (< 1280)
// reprend seul le pilotage de la fenêtre flottante.
html = replaceOnce(
  html,
  'seuil d’effacement du mentor',
  '      if (narrow !== this.state.narrow) this.setState({ narrow });',
  `      if (narrow !== this.state.narrow) this.setState({ narrow });
      /* Le mentor ne s'efface qu'à partir d'ici : entre 1100 et 1600 il garde
         sa colonne, c'est le volet gauche qui cède la place. */
      const tight = window.innerWidth < 1100;
      if (tight !== this.state.tight) this.setState({ tight });`
);
// Sortir du mobile rouvrait le volet gauche quelle que soit la largeur, ce qui
// écrasait la règle de repli ci-dessous. Le volet est désormais piloté au seul
// franchissement de palier.
html = replaceOnce(
  html,
  'volet gauche au retour du mobile',
  'if (mobile !== this.state.mobile) this.setState({ mobile, leftOpen: !mobile });',
  `if (mobile !== this.state.mobile) {
        this.setState({ mobile });
        /* Atterrissage du régime téléphone (fil conversationnel) : le fil
           devient la surface principale et pose ce qu'il y a à faire dans la
           leçon. La garde de transition est ce qui rend le geste supportable —
           refermer le fil puis pivoter l'appareil ne le rouvre pas.
           Réservé à l'éditeur : arriver sur le Lexique ou l'atelier Algo ne
           doit pas déclencher un fil de leçon.
           Réservé au PORTRAIT aussi : en paysage le conteneur du volet mentor
           tombe à 0 px de haut, et le fil se dessinerait sous le bord bas de
           l'écran (mesuré : 368-500 dans une fenêtre de 390). Tant que la
           feuille n'est pas redimensionnée pour ce cas, le paysage garde le
           comportement d'origine — le fil s'ouvre par l'onglet Mentor. */
        if (mobile && this.state.view === 'ide' && window.innerHeight >= 520) {
          this.ouvrirFilLecon();
          this.setState({ mentorOpen: true });
        }
      }`
);
// Le repli d'origine était sous garde `_leftMeasured` : joué une seule fois au
// montage, jamais rejoué en redimensionnant à travers le palier. Il devient une
// règle de palier — franchir une frontière rétablit la valeur par défaut du
// régime, et le choix manuel de l'élève tient jusqu'au palier suivant.
html = replaceOnce(
  html,
  'repli du volet gauche',
  `      if (!this._leftMeasured) {
        this._leftMeasured = true;
        if (window.innerWidth < 1400 && this.state.leftOpen) this.setState({ leftOpen: false });
        /* Petit portable : le mentor démarre plus étroit, le code respire. */
        if (small && this.state.rightW > 250) this.setState({ rightW: 250 });
      }`,
  `      /* Sous 1600px le volet gauche part replié : le mentor garde sa colonne,
         et les étapes restent à un clic — la bande d'objectif les résume déjà.
         Rejoué à chaque franchissement de palier, pas à chaque mesure : sinon
         un simple redimensionnement écraserait le choix de l'élève. */
      const regime = mobile ? 'mobile' : (narrow ? 'narrow' : 'wide');
      if (regime !== this._regime) {
        this._regime = regime;
        const wantLeft = regime === 'wide';
        if (wantLeft !== this.state.leftOpen) this.setState({ leftOpen: wantLeft });
        /* Sur téléphone la carte Objectif part repliée : dépliée elle prend
           344px sur 740, presque la moitié de l'écran. Elle reste dépliable, et
           la déplier montre tout — consigne comprise.
           Seul le téléphone, pas les écrans bas : sur un portable 1366x768 la
           carte doit continuer de s'ouvrir d'elle-même, sinon l'énoncé de
           l'exercice n'apparaît plus que derrière un chevron de 26px. */
        const wantFold = regime === 'mobile';
        if (wantFold !== !!this.state.objFolded) this.setState({ objFolded: wantFold });
      }`
);
// Le chevron de réouverture repliait les étapes sous 1400 px pour ne pas
// chasser Workspace/Cours ; le palier de repli est maintenant 1600.
html = replaceOnce(
  html,
  'seuil de réouverture du volet gauche',
  '!p.leftOpen && window.innerWidth < 1400',
  '!p.leftOpen && window.innerWidth < 1600'
);

// ── 3ter. Vague 2 : compte réel, feedback réel, progression ─────────────────
// Les boutons de la maquette (renderVals) sont redirigés vers les méthodes du
// pont. Sans config Firebase, authSubmit retombe sur le comportement factice
// d'origine — rien ne casse.
html = replaceOnce(
  html,
  'bouton signIn',
  `      signIn: () => {
        if (!authOk(this.state)) return;
        this.setState({ user: this.state.authEmail, authPass: '', authPass2: '' });
      },`,
  // Un seul bouton pour les deux modes depuis l'export du 09/08 : son libellé
  // suit `authMode` (« Se connecter » / « Créer mon compte »), l'action doit
  // suivre aussi. `authOk` a déjà validé la saisie côté design, mais
  // authSubmit/authCreate revérifient — ils sont appelables autrement.
  "      signIn: () => (this.state.authMode === 'up' ? this.authCreate() : this.authSubmit()),"
);
html = replaceOnce(
  html,
  'bouton signOut',
  `      signOut: () => this.setState({ user: null }),`,
  '      signOut: () => this.authSignOut(),'
);
// `signUp` et `playAsk` ont disparu de l'export du 09/08 : la création de
// compte passe par le mode `authMode` du bouton unique (voir la greffe
// signIn ci-dessus), et le bouton « Demander au mentor » du bac à sable est
// devenu `askMentorRef` dans l'écran Lexique. La greffe qui les injectait est
// retirée — elle n'avait plus de consommateur.
// La modale Formules cesse d'être une coquille : les boutons de cartes lancent
// le vrai Stripe Checkout (billingPick), au lieu de maquiller le solde local.
html = replaceOnce(
  html,
  'boutons Formules → Stripe',
  '        onPick: () => this.setState({ plan: p.id, balance: p.id === \'free\' ? 30 : (p.id === \'sub\' ? 500 : 300) }),',
  '        onPick: () => this.billingPick(p.id),'
);

// « Bloqué ? Fermez le bac et demandez au mentor » : le bac promettait ce
// geste sans bouton — on l'ajoute, à côté d'« Ouvrir dans l'Éditeur ».
html = replaceOnce(
  html,
  'bouton Demander au mentor (bac)',
  `open_in_new</span>Ouvrir dans l'Éditeur
        </button>`,
  `open_in_new</span>Ouvrir dans l'Éditeur
        </button>
        <button type="button" onClick="{{ playAsk }}" title="Ferme le bac et envoie votre essai au mentor" style="display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 13px;border:0;border-radius:999px;background:transparent;color:var(--app-text);font-family:Inter,sans-serif;font-size:11px;font-weight:800;cursor:pointer;box-shadow:var(--glass-raise);transition:box-shadow .12s ease,background .12s ease" style-hover="background:rgba(255,255,255,0.07)">
          <span class="mso" style="font-size:15px;color:var(--app-accent)">school</span>Demander au mentor
        </button>`
);

// Le repli des jalons non ouverts trimballait le chip « {nom} » du module
// Variables sur tous les modules sans contenu : chip et lignes neutralisés.
html = replaceOnce(
  html,
  'fallback objectif sans chip',
  // `{name}` et non `{nom}` : le §1ter a déjà anglicisé `html`. L'export
  // pristine, lui, dit encore `{nom}` — ne pas s'y fier pour ancrer ici.
  `  lines: [3], code: '{name}',
  hint: "Ce jalon n'est pas encore ouvert.`,
  `  lines: [], code: '',
  hint: "Ce jalon n'est pas encore ouvert.`
);

// ── Lexique et espace de travail : passés à la SOURCE ───────────────────────
// L'export du 09/08 intègre le renommage « Connaissances » → « Lexique », sa
// position en deuxième onglet, et l'espace de travail vidé de outils.py et du
// dossier « données ». Les greffes qui les portaient ont été retirées : garder
// une greffe dont l'ancrage n'existe plus ferait échouer le build à chaque
// nouvel export, pour un changement déjà acquis.

// ── Légendes de démo restées sur l'ancien nom de paramètre ──────────────────
// L'anglicisation a renommé `(nom)` et `{nom}`, mais pas le `nom` isolé cité
// dans les explications : elles désignaient un paramètre qui n'existe plus.
// Minimum et non compte exact, même raison que la table des identifiants : le
// design ajoute des légendes à chaque export. Ce qu'on veut détecter, c'est la
// disparition du motif — signe qu'il a été renommé à la source.
{
  const n = html.split('`nom`').length - 1;
  if (n < 3) {
    throw new Error(`[build-v3] légendes « \`nom\` » : ${n} occurrence(s), au moins 3 attendue(s).`);
  }
  html = html.split('`nom`').join('`name`');
  console.log(`[build-v3] légendes recalées sur le paramètre « name » (${n}).`);
}

// ── La bulle de démo ne masque plus le CODE ─────────────────────────────────
// L'export du 10/08 a repris le sujet et fait mieux que ma greffe sur un
// point : `placeCaption(rect, eviter)` connaît désormais les encadrés
// multiples et se pose à droite du plus avancé d'entre eux.
// Il lui manque l'autre moitié : ces bords sont ceux des SURLIGNAGES, pas
// celui du texte. Sur une ligne courte — un simple `name` en ligne 2 — la
// bulle retombe au-dessus des lignes voisines, plus longues. On ajoute donc
// un plancher : le bord droit du code, calculé avec les constantes de
// l'éditeur (CHAR_W, PAD_L) plutôt que mesuré au DOM.
// Greffé sur la seule ligne des bords : le reste de leur fonction est intact.
html = replaceOnce(
  html,
  'plancher de placement de la bulle (bord droit du code)',
  `    const bords = [rect.left + rect.width, ...(eviter || []).map((e) => e.left + e.width)];`,
  `    const bords = [rect.left + rect.width, ...(eviter || []).map((e) => e.left + e.width)];
    const hote = this.codeHost();
    if (hote) {
      const h = hote.getBoundingClientRect();
      const dansLeCode = rect.left >= h.left && rect.left < h.right && rect.top >= h.top && rect.top < h.bottom;
      if (dansLeCode) {
        const colonnes = String(this.state.code || '').split('\\n').reduce((m, l) => Math.max(m, l.length), 0);
        bords.push(Math.min(h.left + PAD_L + colonnes * CHAR_W, h.right - W - 12 - margin));
      }
    }`
);

// ── Garde de migration sur le changement de langue ──────────────────────────
// Le design régénérait main.py à CHAQUE bascule de langue, sans regarder ce
// qu'il contenait : un élève qui avait déjà écrit voyait son fichier remplacé
// sous ses yeux. Depuis l'anglicisation des identifiants, la régénération n'a
// plus grand-chose à apporter — seuls le commentaire, la docstring et le
// message changent — mais elle reste utile sur un fichier vierge.
// Règle : régénérer si et seulement si main.py est resté intact, c'est-à-dire
// identique au fichier de départ de la langue QUITTÉE. Même garde que la
// préparation de jalon (cf. message d'accueil du mentor dans le pont).
// L'export du 10/08 a introduit une garde d'intégrité pour les fichiers de
// COURS, avec un test plus fin que le mien : « identique au fichier de départ
// d'une des langues », ce qui couvre un fichier déjà régénéré dans une autre
// langue. Mais il exclut explicitement `main.py`, qui reste écrasé sans
// condition — un élève qui a écrit dedans le voit encore changer sous ses
// yeux. On étend leur règle à main.py, avec leur propre idiome.
html = replaceOnce(
  html,
  'garde de migration main.py au changement de langue',
  `        onPick: () => {
          const changed = l.id !== this.state.lang;
          this.setState((p) => {
            const newMain = buildStartCode(l);
            const files = { ...p.files, [p.activeFile]: p.code, 'main.py': newMain };`,
  `        onPick: () => {
          const changed = l.id !== this.state.lang;
          const s0 = this.state;
          const mainCourant = s0.activeFile === 'main.py' ? s0.code : ((s0.files || {})['main.py'] || '');
          const intact = LANGS.some((x) => buildStartCode(x) === mainCourant);
          this.setState((p) => {
            const newMain = buildStartCode(l);
            const files = { ...p.files, [p.activeFile]: p.code };
            if (intact) files['main.py'] = newMain;`
);
// Le second bouton « Créer un compte » n'existe plus : l'export du 09/08 a un
// bouton unique dont le libellé suit `authMode`. Le réaiguillage se fait donc
// sur le handler (greffe signIn), plus sur le libellé.
// Les erreurs d'authentification s'affichent DANS la modale (state.authError),
// à la place du sous-titre, et sont effacées à chaque ouverture.
html = replaceOnce(
  html,
  'authSheetHint avec erreur',
  `      authSheetHint: s.user
        ? "Votre progression est liée à ce compte."
        : (s.authMode === 'up'
          ? "Un e-mail, un mot de passe, et votre progression vous suit partout. Rien d'autre ne vous est demandé."
          : "Pour retrouver votre progression sur tous vos appareils."),`,
  `      authSheetHint: s.authError || (s.user
        ? this.tUi('authLie')
        : (s.authMode === 'up' ? this.tUi('authCreer') : this.tUi('authRetrouver'))),
      authHintColor: s.authError ? 'var(--app-danger, #e5484d)' : 'var(--app-muted)',`
);
html = replaceOnce(
  html,
  'openAuth reset erreur',
  '      openAuth: () => this.setState({ authOpen: true }),',
  "      openAuth: () => this.setState({ authOpen: true, authError: '' }),"
);
// Ne pas afficher « Progression synchronisée » quand le serveur répond 5xx :
// le pont pose s.syncOff (accountRefresh) et le badge dit la vérité.
html = replaceOnce(
  html,
  'badge synchro honnête',
  "      authSub: s.user ? 'Progression synchronisée' : 'Sauvegarder ma progression',",
  "      authSub: s.user ? (s.syncOff ? this.tUi('progLocale') : this.tUi('progSync')) : this.tUi('progSave'),"
);
// Portefeuille : la phrase du design était figée en français ET annonçait un
// quota MENSUEL (« sur 30 ce mois-ci ») à un invité, dont le quota est
// journalier. Une seule interpolation, calculée par le pont (walletLine), qui
// traduit et distingue invité / compte.
html = replaceOnce(
  html,
  'phrase portefeuille traduite et honnête',
  'Formule {{ planLabel }} — il vous reste <strong>{{ balance }}</strong> coups de main sur {{ balanceMonthly }} ce mois-ci.',
  '{{ walletLine }}'
);
html = replaceOnce(
  html,
  'walletLine dans renderVals',
  "      balanceMonthly: s.plan === 'free' ? 30 : 500,",
  "      balanceMonthly: s.plan === 'free' ? 30 : 500,\n      walletLine: this.walletLine ? this.walletLine() : '',"
);
html = replaceOnce(
  html,
  'couleur du hint',
  '<div style="margin-top:5px;font-size:12.5px;line-height:1.5;color:var(--app-muted);text-wrap:pretty">{{ authSheetHint }}',
  '<div style="margin-top:5px;font-size:12.5px;line-height:1.5;color:{{ authHintColor }};text-wrap:pretty">{{ authSheetHint }}'
);
html = replaceOnce(
  html,
  'bouton sendFeedback',
  `      sendFeedback: () => {
        if (!(s.fbText || '').trim()) return;
        this.setState({ fbSent: true, fbText: '' });
      },`,
  '      sendFeedback: () => this.feedbackSubmit(),'
);
html = replaceOnce(
  html,
  'hook componentDidMount',
  'componentDidMount() {',
  'componentDidMount() {\n    this.accountBoot && this.accountBoot();'
);
html = replaceOnce(
  html,
  'hook componentDidUpdate',
  'componentDidUpdate(prevProps, prevState) {',
  // Sans argument : le runtime n'en passe qu'un (support.js:1013), et
  // progressAutoSave compare désormais à son propre instantané.
  'componentDidUpdate(prevProps, prevState) {\n    this.progressAutoSave && this.progressAutoSave();'
);

// ── Responsive du mentor : rester dans la colonne au lieu de basculer en flottant
// Plutôt que de passer en position: fixed avec z-index élevé, le mentor reste
// "docked" (relatif à sa colonne) à toute largeur. Le reste des liaisons de la
// maquette décrivait une fenêtre flottante (largeur figée 360px, coins arrondis,
// décalage right/bottom de 16px) : sur un élément redevenu en flux, ces valeurs
// ne produisaient plus une fenêtre mais un panneau décalé et hors gabarit. Elles
// sont ramenées aux valeurs dockées, la branche mobile — où le mentor est bien
// une feuille appelée depuis la barre d'onglets — restant intacte.
html = replaceOnce(
  html,
  'mentor docked même sous 1600px',
  '      mentorDocked: !s.narrow,',
  '      mentorDocked: true,'
);
html = replaceOnce(
  html,
  'mentor visible tant que la colonne tient',
  '      mentorShown: !s.narrow || !!s.mentorOpen,',
  '      mentorShown: !s.tight || !!s.mentorOpen,'
);
html = replaceOnce(
  html,
  'bouton d’appel du mentor',
  '      mentorBtnShown: !!s.narrow && !s.mobile,',
  '      mentorBtnShown: !!s.tight && !s.mobile,'
);
// Mots-clés : ils ne repassent en pastilles dans l'objectif que si le mentor
// perd sa colonne — sinon ils restent chez lui, où l'élève les cherche.
html = replaceOnce(
  html,
  'mots-clés dockés',
  '      wordsDocked: !s.narrow,\n      wordsChips: !!s.narrow,',
  '      wordsDocked: !s.tight,\n      wordsChips: !!s.tight,'
);
// Largeur : celle du volet (poignée comprise), plus la valeur figée de fenêtre.
html = replaceOnce(
  html,
  'mentor largeur de colonne',
  "      mentorW: s.mobile ? 'calc(100vw - 20px)' : (s.narrow ? '360px' : (s.rightWpx || (s.rightOpen ? s.rightW : 0)) + 'px'),",
  "      mentorW: s.mobile ? 'calc(100vw - 20px)' : (s.rightWpx || (s.rightOpen ? s.rightW : 0)) + 'px',"
);
html = replaceOnce(
  html,
  'mentor hauteur de colonne',
  "      mentorH: s.mobile ? 'min(62vh, 460px)' : (s.narrow ? 'min(470px, 68vh)' : 'auto'),",
  "      mentorH: s.mobile ? 'min(62vh, 460px)' : 'auto',"
);
html = replaceOnce(
  html,
  'mentor hauteur maximale',
  "      mentorMaxH: s.narrow ? 'calc(100vh - ' + ((s.objBottom || 210) + 26) + 'px)' : 'none',",
  // Le plafond « tout sauf la barre d'objectif » n'avait pas de plancher. Sur un
  // écran court la barre occupe une grande part de la hauteur, et le plafond
  // tombait à 180 px : cascade d'écrasement 160 → 24 → 8 → 0, le fil se
  // retrouvait à ZÉRO et son contenu se dessinait hors de sa boîte, par-dessus
  // la zone de saisie — le bouton « Vérifier » du texte à trou devenait
  // inatteignable, et le code disparaissait de l'écran. Mesuré à 390x667.
  // `max()` garde l'intention (ne pas recouvrir l'objectif quand la place le
  // permet) tout en garantissant au fil de quoi exister. Au-dessous, la feuille
  // mord sur la barre d'objectif : c'est voulu — en mode conversationnel le fil
  // est la surface principale, et « Vérifier » y est de toute façon.
  "      mentorMaxH: s.mobile ? 'max(52vh, calc(100vh - ' + ((s.objBottom || 210) + 26) + 'px))' : 'none',"
);
// Décalages d'ancrage d'une fenêtre flottante : sur un élément en flux, `right`
// et `bottom` le déplacent réellement — 16px de dérive vers le haut à gauche.
html = replaceOnce(
  html,
  'mentor ancrage droit',
  "      mentorRight: s.narrow ? '16px' : 'auto',",
  "      mentorRight: 'auto',"
);
html = replaceOnce(
  html,
  'mentor ancrage bas',
  "      mentorBottom: s.narrow ? '16px' : 'auto',",
  "      mentorBottom: 'auto',"
);
html = replaceOnce(
  html,
  'mentor ancrage bas rendu',
  "      mentorBottomPos: s.mobile ? (s.landscapeM ? '56px' : '74px') : (s.narrow ? '16px' : 'auto'),",
  "      mentorBottomPos: s.mobile ? (s.landscapeM ? '56px' : '74px') : 'auto',"
);
html = replaceOnce(
  html,
  'mentor padding docké',
  "      mentorPad: s.narrow ? '10px' : '0',",
  "      mentorPad: s.mobile ? '10px' : '0',"
);
html = replaceOnce(
  html,
  'mentor rayon docké',
  "      mentorRadius: s.narrow ? '22px' : '0',",
  "      mentorRadius: s.mobile ? '22px' : '0',"
);
// Sur téléphone, en revanche, le mentor RESTE la feuille prévue par la
// maquette : appelée depuis la barre d'onglets, posée au-dessus du reste,
// opaque. Docké de force, il se rendait dans le flux à partir du haut de la
// colonne — sa barre de titre chevauchait le logo et le menu, le fond
// transparent laissait lire l'en-tête au travers, et la zone de saisie
// flottait à mi-écran avec 200px de vide en dessous.
html = replaceOnce(
  html,
  'mentor position relative hors mobile',
  '      mentorPos: s.narrow ? \'fixed\' : \'relative\',',
  '      mentorPos: s.mobile ? \'fixed\' : \'relative\','
);
html = replaceOnce(
  html,
  'mentor z-index hors mobile',
  '      mentorZ: s.narrow ? 8200 : 1,',
  '      mentorZ: s.mobile ? 8200 : 1,'
);
html = replaceOnce(
  html,
  'mentor margin hors mobile',
  '      mentorMargin: s.narrow ? \'0\' : \'12px 12px 12px 0\',',
  '      mentorMargin: s.mobile ? \'0\' : \'12px 12px 12px 0\','
);
html = replaceOnce(
  html,
  'mentor fond hors mobile',
  '      mentorBg: s.narrow ? \'var(--app-panel-strong)\' : \'transparent\',',
  '      mentorBg: s.mobile ? \'var(--app-panel-strong)\' : \'transparent\','
);
html = replaceOnce(
  html,
  'mentor flou hors mobile',
  '      mentorBlur: s.narrow ? \'blur(24px)\' : \'none\',',
  '      mentorBlur: s.mobile ? \'blur(24px)\' : \'none\','
);
html = replaceOnce(
  html,
  'mentor ombre hors mobile',
  '      mentorShadow: s.narrow ? \'inset 0 1px 0 rgba(255,255,255,0.14),0 24px 60px rgba(0,0,0,0.55)\' : \'none\',',
  '      mentorShadow: s.mobile ? \'inset 0 1px 0 rgba(255,255,255,0.14),0 24px 60px rgba(0,0,0,0.55)\' : \'none\','
);
// Feuille ancrée sur le bord droit, pas collée : la maquette la posait à 16px
// quand elle flottait. Sur téléphone elle fait 100vw - 20px, donc 10px de
// chaque côté.
html = replaceOnce(
  html,
  'mentor ancrage droit sur mobile',
  "      mentorRight: 'auto',",
  "      mentorRight: s.mobile ? '10px' : 'auto',"
);
// Feuille des étapes : elle partait du haut absolu et recouvrait l'en-tête —
// logo, menu (langue, thème, compte, feedback) inaccessibles tant qu'elle était
// ouverte. Elle commence sous l'en-tête.
html = replaceOnce(
  html,
  'feuille des étapes sous l’en-tête',
  "      leftTop: s.mobile ? '0' : 'auto',",
  "      leftTop: s.mobile ? (s.landscapeM ? '40px' : '48px') : 'auto',"
);

// Config web Firebase (valeurs publiques) : scripts/firebase-web-config.json.
// Absente → null → l'app tourne en mode maquette (compte local factice).
let fbConfig = 'null';
try {
  fbConfig = JSON.stringify(JSON.parse(read('scripts/firebase-web-config.json')));
  console.log('[build-v3] config Firebase web trouvée — comptes cloud activés.');
} catch {
  console.log('[build-v3] pas de scripts/firebase-web-config.json — comptes en mode maquette.');
}
html = replaceOnce(
  html,
  'injection config Firebase',
  '<script src="./support.js"></script>',
  `<script>window.__FB_CONFIG = ${fbConfig};</script>\n<script src="./support.js"></script>`
);

// ── 3quater. i18n — catalogue FR/EN/ES appliqué au template ─────────────────
// Les libellés français du template deviennent des interpolations {{ i_* }} ;
// le pont (i18nVals) sert la bonne langue à chaque rendu. Catalogue :
// scripts/v3-i18n-catalog.json. Les libellés introuvables sont listés (export
// du design qui évolue) sans casser le build.
{
  const catalog = JSON.parse(read('scripts/v3-i18n-catalog.json'));
  // Cas particulier : l'éditeur porte un aria-label qui fige le nom de fichier
  // (« Éditeur de code main.py »). Il est donc à la fois non traduit et faux
  // dès qu'un autre fichier est ouvert. On le ramène à un libellé générique
  // et traduisible.
  html = replaceOnce(
    html,
    'aria-label de l’éditeur de code',
    'aria-label="Éditeur de code main.py"',
    'aria-label="{{ i_a_codeeditor }}"'
  );

  // Placeholder de l'éditeur d'algo : du pseudo-code sur plusieurs lignes, donc
  // hors de portée des motifs mono-ligne de la boucle. C'est du matériel
  // pédagogique — les mots-clés doivent suivre la langue de l'élève.
  html = replaceOnce(
    html,
    'placeholder pseudo-code de l’éditeur d’algo',
    'placeholder="DÉBUT\n  DÉFINIR nom ← …\n  SI … ALORS\n  …\nFIN"',
    'placeholder="{{ i_a_pseudo }}"'
  );

  // État replié du volet gauche, exposé en attribut : le CSS doit pouvoir
  // annuler le fond et le padding quand la largeur tombe à 0, sinon le padding
  // maintient une bande de 20 px (box-sizing: border-box ne descend pas sous
  // ses propres marges internes) et le contenu s'y voit en sliver.
  html = replaceOnce(
    html,
    'attribut de repli du volet gauche',
    // Ancré sur le préfixe : l'export du 10/08 a rendu tout le style du volet
    // dynamique (position, top, left, z-index) pour le responsive.
    '<aside data-demo-target="workspace" style="',
    '<aside data-demo-target="workspace" data-left-fold="{{ leftFoldAttr }}" style="'
  );

  // Carte Objectif repliable : attribut d'état sur la <section> (le repli lui
  // -même est en CSS) et bouton discret, même geste que les volets latéraux.
  // Ancré sur le PRÉFIXE de la balise, pas sur son style complet : l'export du
  // 09/08 a réordonné les propriétés et ajouté une ombre, ce qui suffisait à
  // faire tomber une ancre littérale. Le design retouche cette carte souvent —
  // c'est celle qu'il explore. On ne dépend plus que du nom de la cible.
  {
    html = replaceOnce(
      html,
      'carte Objectif : attributs de repli',
      /<section data-demo-target="objective" style="/g,
      '<section data-demo-target="objective" data-obj-fold="{{ objFoldAttr }}"' +
        ' data-menu-open="{{ objMenuAttr }}" style="{{ objHStyle }}'
    );
    // Bouton de repli et poignée de redimensionnement insérés juste après la
    // balise ouvrante, quel que soit son contenu.
    const debut = html.indexOf('<section data-demo-target="objective"');
    const apresBalise = html.indexOf('>', debut) + 1;
    if (debut < 0 || apresBalise <= 0) {
      throw new Error('[build-v3] balise ouvrante de la carte Objectif introuvable.');
    }
    html =
      html.slice(0, apresBalise) +
      '\n          <button type="button" data-obj-foldbtn="1" onClick="{{ toggleObjFold }}"' +
      ' title="{{ objFoldTitle }}" aria-label="{{ objFoldTitle }}" class="mso">{{ objFoldIcon }}</button>' +
      '\n          <div data-obj-drag="1" onMouseDown="{{ dragObj }}" onDoubleClick="{{ resetObjH }}"' +
      ' title="{{ i_resize }}"></div>' +
      html.slice(apresBalise);

    // Repères pour l'état replié. Le CSS visait ces parties par leur rang
    // (`div:first-of-type`, `div:nth-of-type(2)`) — or les deux éléments
    // insérés ci-dessus décalent ce rang d'un cran : `first-of-type` tombait
    // sur la poignée (sans enfant, donc règle morte) et `nth-of-type(2)` sur
    // toute la rangée de contenu, qu'il effaçait entièrement. D'où la barre
    // vide. On nomme les parties au lieu de les compter.
    html = replaceOnce(
      html,
      'colonne gauche de l’objectif',
      'style="flex:1 1 420px;min-width:260px',
      'data-obj-left="1" style="flex:1 1 420px;min-width:260px'
    );
    html = replaceOnce(
      html,
      'rail droit de l’objectif',
      'style="flex:0 1 186px;min-width:160px',
      'data-obj-rail="1" style="flex:0 1 186px;min-width:160px'
    );
    html = replaceOnce(
      html,
      'bouton Vérifier',
      'onClick="{{ verifyStep }}"',
      'onClick="{{ verifyStep }}" data-obj-verify="1"'
    );
  }

  // Bouton Run : exécution Python RÉELLE au lieu d'une sortie codée en dur.
  // La maquette répondait toujours « Bonjour, Développeur ! », quel que soit
  // le code écrit — un exercice ne pouvait donc rien démontrer, et l'élève ne
  // voyait jamais le résultat de son travail ni ses erreurs.
  html = replaceOnce(
    html,
    'bouton Run branché sur le moteur Python',
    "      runScript: () => {\n" +
      "        this.setState((p) => ({\n" +
      "          outputs: [\n" +
      "            ...p.outputs,\n" +
      "            { id: 'c' + Date.now(), kind: 'command', text: 'python ' + p.activeFile },\n" +
      "            { id: 'o' + Date.now(), kind: 'stdout', text: \"Bonjour, Développeur ! Bienvenue dans l'espace de travail AIssistant.\" },\n" +
      "          ],\n" +
      "        }), () => this.pinTerminal());\n" +
      "      },",
    "      runScript: () => { this.runPythonReal(); },"
  );

  // Modale Formules : les trois cartes étaient écrites en dur, en français,
  // dans renderVals. En anglais, cela donnait un titre traduit au-dessus d'un
  // corps entièrement français — pire qu'une modale non traduite, sur l'écran
  // de conversion. Le bloc entier passe par tPlans(), qui rend aussi visible
  // le barème de crédits du feedback.
  {
    const deb = html.indexOf('      plans: [');
    const fin = html.indexOf('].map((p) => ({ ...p,', deb);
    if (deb < 0 || fin < 0) {
      throw new Error("[build-v3] ancrage « tableau des formules » introuvable — l'export a changé.");
    }
    // `fin + 1` : on saute le crochet fermant du tableau littéral, sinon il
    // reste orphelin devant `.map(` et casse la page entière.
    html = html.slice(0, deb) + '      plans: this.tPlans(s.plan)\n      ' + html.slice(fin + 1);
  }
  html = replaceOnce(
    html,
    'badge « Le plus choisi »',
    "badge: p.id === 'sub' ? 'Le plus choisi' : ''",
    "badge: p.id === 'sub' ? this.tUi('plusChoisi') : ''"
  );
  html = replaceOnce(
    html,
    'libellé de la formule courante',
    "planLabel: s.plan === 'free' ? 'Découverte' : (s.plan === 'sub' ? 'Abonnement' : 'À l\\u2019usage'),",
    "planLabel: (this.tPlans(s.plan).find((p) => p.id === s.plan) || {}).name || '',"
  );

  // Textes restants de la modale Formules et de la barre latérale. Les deux
  // longs paragraphes et les fragments autour de {{ }} échappent au catalogue
  // (qui ne templatise que `>texte<` sans interpolation) : on les passe par
  // des interpolations dédiées.
  {
    const texte = (label, from, cle) =>
      (html = replaceOnce(html, label, '>' + from + '<', '>{{ ' + cle + ' }}<'));
    texte(
      'modale Formules — ce qui est gratuit',
      "L'éditeur, le terminal et les 23 modules sont ouverts sans limite et sans carte bancaire. Seules les réponses du mentor sont décomptées, parce qu'elles coûtent quelque chose à produire.",
      'tPlanLibre'
    );
    texte(
      'modale Formules — ce qui compte pour un coup de main',
      'Une réponse du mentor : une explication, une analyse de votre code, une démonstration guidée ou une phrase lue à voix haute. Écrire, exécuter, valider un jalon et parcourir les modules ne consomment rien.',
      'tPlanCompte'
    );
    // La phrase du solde était découpée en fragments (tSoldeAvant / tSoldeApres
    // / tSoldeFin) pour être traduite. Elle est désormais produite d'un bloc par
    // le pont (walletLine), plus haut dans ce fichier, pour deux raisons :
    //   — un invité y lisait « sur 30 ce mois-ci », alors que son quota est
    //     journalier : la promesse ne tenait pas jusqu'au soir ;
    //   — découper une phrase en fragments impose l'ordre des mots du français
    //     aux deux autres langues, ce que tUiN évite partout ailleurs.
    // Les clés soldeAvant / soldeApres / soldeFin du catalogue ne servent plus.
  }

  // Libellés du compte, construits en JS dans renderVals.
  html = replaceOnce(
    html,
    'libellés du bouton de compte',
    // `authLabel` est désormais traduit à la source (table `ui` de chaque
    // langue, via LU) : il ne reste que l'infobulle, restée en dur.
    "      authTitle: s.user ? 'Mon compte' : 'Se connecter pour synchroniser sa progression',",
    "      authTitle: s.user ? this.tUi('monCompte') : this.tUi('authTitre'),"
  );
  // authSub et authSheetHint sont déjà traduits plus haut, dans les greffes
  // « badge synchro honnête » et « authSheetHint avec erreur » : les retraduire
  // ici ferait doublon, et l'assertion d'ancrage le refuserait.
  html = replaceOnce(
    html,
    'préfixe « Étape N »',
    "'Étape ' + (objIdx + 2) + ' : '",
    "this.tUi('etapeN') + (objIdx + 2) + ' : '"
  );

// Deux libellés du panneau mentor, construits en JS : la portée courante
  // (« Éditeur », « Parcours »…) et la ligne « Je vois : … étape n/N ».
  html = replaceOnce(
    html,
    'portée du mentor',
    "mentorScope: view === 'algo' ? 'Atelier algo' : (view === 'skills' ? 'Parcours' : (view === 'refs' ? 'Fiches' : 'Éditeur')),",
    "mentorScope: this.tUi(view === 'algo' ? 'portAlgo' : (view === 'skills' ? 'portParcours' : (view === 'refs' ? 'portFiches' : 'portEditeur'))),"
  );
  html = replaceOnce(
    html,
    'ligne « Je vois » du mentor',
    "s.activeFile + ' · étape ' + (objIdx + 1) + '/' + milestones.length + ' — ' + obj.title",
    "s.activeFile + this.tUi('voisEtape') + (objIdx + 1) + '/' + milestones.length + ' — ' + obj.title"
  );

  // Barre d'outils de l'atelier Algo : les trois boutons étaient étalés sur
  // toute la largeur (232 px de boutons dans 906 px, en space-between). On
  // les regroupe à droite du libellé, et « Vérifier » prend le vert de la
  // réussite, comme dans l'éditeur.
  html = replaceOnce(
    html,
    'barre d’outils de l’atelier algo',
    '<header style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:11px 13px;background:var(--app-panel-muted)',
    '<header data-algo-barre="1" style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:11px 13px;background:var(--app-panel-muted)'
  );

  // Libellés de l'atelier Algo construits en JS : compteurs, boutons, statut.
  // Le contenu (exercices, étapes, palette, blocs) passe par
  // v3-content-i18n.json ; ceux-ci sont assemblés au rendu.
  {
    const j = (label, from, to) => (html = replaceOnce(html, label, from, to));
    j('compteur d’exercices résolus', "ALGO_EX.length + ' résolus'", "ALGO_EX.length + this.tUi('algoResolus')");
    j('compteur d’étapes', "e.order.length + ' étapes'", "e.order.length + this.tUi('algoEtapes')");
    j('bouton « Montre-moi » de l’atelier',
      `s.algoShow ? "J'écris… (stop)" : "Montre-moi, s'il te plaît"`,
      "s.algoShow ? this.tUi('algoEcrit') : this.tUi('algoMontre')");
    j('statut de l’algorithme',
      "lint.done === 6 ? 'Algorithme complet' : (lint.done === 0 ? 'Rien encore écrit' : 'En cours')",
      "lint.done === 6 ? this.tUi('algoComplet') : (lint.done === 0 ? this.tUi('algoVide') : this.tUi('algoEnCours'))");
    j('repères de l’algorithme', '{{ doneCount }} / 6 repères', '{{ doneCount }}{{ tAlgoReperes }}');
    j('titre de la portée algo',
      `(s.algoTab === 'mine' ? 'Bac à sable · ' + s.mine.length + ' bloc(s)' : 'Exercice « ' + exById(s.algoExId).title + ' » · ' + filledCount + '/' + s.slots.length + ' posées')`,
      `(s.algoTab === 'mine' ? this.tUi('algoBac') + s.mine.length + this.tUi('algoBlocs') : this.tUi('algoExo') + exById(s.algoExId).title + this.tUi('algoExoFin') + filledCount + '/' + s.slots.length + this.tUi('algoPosees'))`);
    // `orderMsg` : le fil de commentaire de l'atelier — huit messages écrits
    // depuis sept endroits. C'est le retour pédagogique du mode « ranger les
    // étapes » ; le vider pour « traduire » l'aurait supprimé. Deux d'entre
    // eux reposent sur ex.goal, déjà traduit par la table algoEx.
    // L'accueil est posé dans l'état INITIAL, où this.tUi n'existe pas encore.
    // On le vide là, et on le rétablit traduit au rendu : tant que l'élève n'a
    // rien fait, `orderMsg` est vide et le message d'accueil s'affiche.
    j('atelier — accueil (état initial)',
      `orderMsg: "Sept étapes à remettre dans l'ordre. Rien n'est bloquant : essaie, vérifie, recommence.",`,
      `orderMsg: '',`);
    j('atelier — accueil (rendu)',
      `      orderMsg: s.orderMsg,`,
      `      orderMsg: s.orderMsg || this.tUi('ordreAccueil'),`);
    j('atelier — ordre attendu',
      `orderMsg: "Voici l'ordre attendu. " + ex.solved + " Remélangez pour l'essayer seul." });`,
      `orderMsg: this.tUi('ordreAttenduAv') + ex.solved + this.tUi('ordreAttenduAp') });`);
    j('atelier — étape posée',
      `orderMsg: "Étape posée. Continue, puis vérifie l'ordre.",`,
      `orderMsg: this.tUi('ordrePosee'),`);
    j('atelier — ordre modifié',
      `orderMsg: "Ordre modifié. Vérifie quand tu veux, rien n'est bloquant.",`,
      `orderMsg: this.tUi('ordreModifie'),`);
    j('atelier — emplacements restants',
      `orderMsg: 'Il reste ' + missing + ' emplacement' + (missing > 1 ? 's' : '') + " à remplir avant de vérifier.",`,
      `orderMsg: this.tUiN(missing > 1 ? 'ordreResteN' : 'ordreReste1', missing),`);
    j('atelier — ordre correct',
      `orderMsg: 'Ordre correct. ' + ex.solved,`,
      `orderMsg: this.tUi('ordreCorrect') + ex.solved,`);
    j('atelier — emplacement attendu',
      `orderMsg: 'Emplacement ' + (first + 1) + ' : on attend plutôt « ' + expected.label + ' ' + expected.text + ' ». ' + (wrong.length > 1 ? (wrong.length - 1) + ' autre(s) étape(s) à revoir ensuite.' : ''),`,
      `orderMsg: this.tUi('ordreSlotAv') + (first + 1) + this.tUi('ordreSlotMi') + expected.label + ' ' + expected.text + this.tUi('ordreSlotAp') + (wrong.length > 1 ? (wrong.length - 1) + this.tUi('ordreAutres') : ''),`);
  }

  // Onglet « Mes propres algorithmes » : masqué, pas supprimé. Le bac à sable
  // reste entièrement en place derrière — c'est un attribut et une règle CSS
  // à retirer pour le faire revenir, après le dépôt.
  html = replaceOnce(
    html,
    'onglet du bac à sable algo',
    '<button type="button" onClick="{{ algoMine }}"',
    '<button type="button" data-onglet-mine="1" onClick="{{ algoMine }}"'
  );

  // Badge de catégorie traduit — sans toucher à la clé de regroupement.
  // `cat` reste français partout (les thèmes filtrent dessus) ; seule la
  // valeur affichée sur la fiche est traduite, ici, au rendu.
  html = replaceOnce(
    html,
    'badge de catégorie traduit',
    '        return {\n          ...c,\n          quizOpen: open && hasQuiz,',
    '        return {\n          ...c,\n          cat: this.libelleCategorie(c.cat),\n          quizOpen: open && hasQuiz,'
  );

  // Honnêteté de la progression : avoir lu la réponse compte pour moitié.
  //
  // 1. Fermer le panneau solution efface la sélection. Sans cela, la bonne
  //    ligne restait cochée et le clic suivant sur « Vérifier » validait sans
  //    geste de l'élève — le même trou que la pré-sélection, par une autre
  //    porte.
  // 2. Ouvrir le panneau marque le jalon comme vu. La validation qui suit
  //    compte pour moitié, comme « Appliquer » le fait déjà.
  //    « Explique-moi » reste NON assisté, à dessein : demander une
  //    explication, c'est apprendre.
  html = replaceOnce(
    html,
    'effacement de la sélection à la fermeture de la solution',
    "closeSolution() { this.setState({ solOpen: false, solMode: 'diff' }); }",
    "closeSolution() { this.setState({ solOpen: false, solMode: 'diff', sel: [] }); }"
  );
  html = replaceOnce(
    html,
    'marquage « solution vue » à l’ouverture du panneau',
    '  openSolution() {\n    const { spec, sol } = this.currentCtx();\n    this.finishDemo();',
    '  openSolution() {\n    const { spec, sol, obj } = this.currentCtx();\n    this.marquerSolutionVue && this.marquerSolutionVue(obj);\n    this.finishDemo();'
  );
  html = replaceOnce(
    html,
    'validation assistée si la solution a été vue',
    '    const ctx0 = this.currentCtx();',
    '    const ctx0 = this.currentCtx();\n    if (this.solutionVue && this.solutionVue(ctx0.obj)) assisted = true;'
  );

  // La réponse ne doit jamais être pré-cochée.
  // « Explique-moi » et la démo de mission posaient `sel: spec.lines`, donc la
  // bonne ligne était déjà sélectionnée : « Explique-moi » puis « Vérifier »
  // validait à 100 % sans que l'élève ait rien désigné. Le design dit lui-même
  // l'intention, dans reproduceSolution : « c'est le clic de l'utilisateur qui
  // doit valider, pas l'état existant ».
  //
  // Effet de bord voulu : referme aussi « Voir le flux », qui reposait une
  // bulle hors bornes dès que `sel` contenait des lignes absentes du fichier.
  //
  // Les démos ne sont pas affectées : elles lisent spec.lines directement,
  // jamais state.sel.
  {
    const enlever = (label, from, to, attendu) => {
      const n = html.split(from).length - 1;
      if (n !== attendu) {
        throw new Error(
          `[build-v3] ancrage « ${label} » : ${n} occurrence(s), ${attendu} attendue(s). ` +
          `L'export a changé — ajuster scripts/build-v3.mjs.`
        );
      }
      html = html.split(from).join(to);
    };
    enlever(
      'pré-sélection de « Explique-moi »',
      "solOpen: false, view: 'ide', sel: spec.lines }",
      "solOpen: false, view: 'ide' }",
      1
    );
    // Deux occurrences : démo de mission, et « Fais-le pour moi » (dont le
    // bouton a été retiré, mais qui ne doit pas pré-cocher s'il revient).
    enlever(
      'pré-sélection des démos',
      'this.setState({ sel: spec.lines });',
      '/* pas de pré-sélection : c’est le clic de l’élève qui valide */',
      2
    );
    console.log('[build-v3] pré-sélection de la réponse : 3 sites neutralisés.');
  }

  // Filet des démonstrations guidées : ne jouer une démo que si le fichier
  // courant est celui pour lequel elle a été écrite. Greffé sur les trois
  // points de lancement — pas dans playStep, qui porte aussi la visite d'UI
  // (étapes sans `line`) et le flux sur sélection (lignes vides légitimes).
  {
    const garde = (label, appel, remplacement) => {
      const n = html.split(appel).length - 1;
      if (n !== 1) {
        throw new Error(
          `[build-v3] ancrage « ${label} » : ${n} occurrence(s), 1 attendue. ` +
          `L'export a changé — ajuster scripts/build-v3.mjs.`
        );
      }
      html = html.split(appel).join(remplacement);
    };
    garde(
      'démo « Explique-moi »',
      "this.later(() => this.runDemo(steps, 'Explication : ' + obj.title), 150);",
      "this.later(() => { if (this.demoJouable(spec, steps)) this.runDemo(steps, 'Explication : ' + obj.title); else this.refuserDemo(); }, 150);"
    );
    garde(
      'démo « Fais-le pour moi »',
      "this.runDemo(steps, 'Je le fais avec vous');",
      "if (this.demoJouable(spec, steps)) this.runDemo(steps, 'Je le fais avec vous'); else this.refuserDemo();"
    );
    garde(
      'démo de mission',
      "this.runDemo(steps, 'Mission : ' + obj.title);",
      "if (this.demoJouable(spec, steps)) this.runDemo(steps, 'Mission : ' + obj.title); else this.refuserDemo();"
    );
    console.log('[build-v3] filet des démos : 3 points de lancement gardés.');
  }

  // Vue par module : ouvrir un module d'algorithmique doit mener à l'atelier
  // Algo, pas rester sur l'éditeur. Quatre handlers de sélection à recâbler —
  // la spec n'en listait que trois, le quatrième aurait laissé un chemin
  // cassé. La table VUE_MODULE vient de v3-content-additions.js.
  {
    const recabler = (label, from, to, attendu) => {
      const n = html.split(from).length - 1;
      if (n !== attendu) {
        throw new Error(
          `[build-v3] ancrage « ${label} » : ${n} occurrence(s), ${attendu} attendue(s). ` +
          `L'export a changé — ajuster scripts/build-v3.mjs.`
        );
      }
      html = html.split(from).join(to);
    };
    recabler(
      'sélection de branche (premier module)',
      '{ branch: b.id, module: b.modules[0], objIndex: 0,',
      "{ branch: b.id, module: b.modules[0], view: VUE_MODULE[b.modules[0]] || this.state.view, objIndex: 0,",
      2
    );
    recabler(
      'sélection de module dans une branche',
      '{ branch: b.id, module: id, objIndex: 0,',
      "{ branch: b.id, module: id, view: VUE_MODULE[id] || this.state.view, objIndex: 0,",
      1
    );
    recabler(
      'sélection de module (liste des axes)',
      '{ module: id, objIndex: 0,',
      "{ module: id, view: VUE_MODULE[id] || this.state.view, objIndex: 0,",
      1
    );
    // Sélecteur de module de la carte Objectif (modPickerGroups → G.items).
    // Chemin bien VIVANT, et le seul des cinq à porter `tier:` — il échappait
    // donc aux motifs ci-dessus. Sans lui, changer de module depuis la carte
    // laissait l'algo sur l'éditeur.
    recabler(
      'sélecteur de module de la carte Objectif',
      '{ branch: b.id, module: id, tier: b.level, objIndex: 0,',
      "{ branch: b.id, module: id, tier: b.level, view: VUE_MODULE[id] || this.state.view, objIndex: 0,",
      1
    );
    console.log('[build-v3] vue par module : 5 handlers recâblés (atelier Algo).');
  }

  // Application des solutions : point d'insertion résistant à la dérive.
  // Le design insère à `sol.line`, un index absolu calculé sur le fichier de
  // départ — mais il insère dans le code COURANT. Dès que l'élève a appliqué
  // une étape précédente, les numéros ont glissé et l'insertion suivante
  // atterrit au mauvais endroit (mesuré : « print("fini") », censé s'exécuter
  // APRÈS l'appel, se retrouvait AVANT lui). Les solutions peuvent désormais
  // porter une ancre textuelle, résolue dans le code réel au moment du clic ;
  // sans ancre, le comportement d'origine est conservé.
  html = replaceOnce(
    html,
    'insertion de solution résistante à la dérive des lignes',
    '      lines.splice(sol.line, sol.del, ...sol.add);',
    '      lines.splice(resoudreInsertion(lines, sol), sol.del, ...sol.add);'
  );

  // Barre d'action de l'Objectif : « Vérifier » devient le bouton principal
  // (vert plein, texte blanc). Les deux icônes qui le suivaient — seuls points
  // d'entrée de « Fais-le pour moi » (doItForMe) et « Je bloque » (askStuck) —
  // ont été retirées PAR LE DESIGN dans l'export du 09/08 ; les greffes qui
  // s'en chargeaient ont donc disparu d'ici. Les handlers survivent côté
  // logique : ces aides restent rebranchables sans les réécrire.
  // Le passage de « Vérifier » en vert plein est lui aussi acquis à la source
  // (background: var(--app-success)) — plus de greffe non plus.

  // Textes courts assemblés en JS dans le rendu (états de jalon, filtre
  // « Tout », libellé d'écoute, messages du mentor). Ni balisage ni donnée
  // structurée : on branche chaque site sur le helper tUi du pont.
  {
    const swap = (label, from, to, expected) => {
      const n = html.split(from).length - 1;
      if (n !== expected) {
        throw new Error(
          `[build-v3] ancrage « ${label} » : ${n} occurrence(s), ${expected} attendue(s). ` +
          `L'export a changé — ajuster scripts/build-v3.mjs.`
        );
      }
      html = html.split(from).join(to);
    };

    swap(
      'états de jalon (fait / assisté)',
      "(assisted ? 'Fait avec l\\u2019IA — à refaire seul' : 'Fait')",
      "(assisted ? this.tUi('assisted') : this.tUi('done'))",
      1
    );
    swap('état de jalon (fait, liste plate)', "state: done ? 'Fait' :", "state: done ? this.tUi('done') :", 1);
    swap("états de jalon (en cours / à faire)", "(current ? 'En cours' : 'À faire')", "(current ? this.tUi('current') : this.tUi('todo'))", 2);
    swap('filtre « Tout » des fiches', "label: 'Tout'", "label: this.tUi('all')", 1);
    // Le message de bascule annonçait « Leçons et fiches seront traduites par
    // le LLM en production » — ce n'est plus vrai, elles le sont maintenant.
    // Deux corrections en plus du texte :
    //  · `l.id` explicite — tUi lit state.lang, encore la langue QUITTÉE ici
    //    (setState n'est pas appliqué), donc la bascule FR→EN annonçait en
    //    français qu'on passait à l'anglais ;
    //  · deux issues depuis la garde de migration : régénéré, ou laissé tel
    //    quel parce que l'élève avait déjà écrit dedans.
    swap(
      'message de bascule de langue',
      "this.say('Interface en ' + l.native + ' : chrome traduit et main.py regénéré — identifiants en anglais (bonne pratique de l\\u2019industrie), commentaires et messages dans votre langue. Leçons et fiches seront traduites par le LLM en production.')",
      "this.say(this.tUi(intact ? 'switched' : 'langueGardee', l.id))",
      1
    );
    /* L'export du 09/08 a séparé le libellé court de son infobulle : deux
       expressions au lieu d'une, donc deux paires de clés. Ordre important —
       la forme longue contient la forme courte, il faut la traiter D'ABORD
       sinon le remplacement court la découperait. */
    swap(
      "infobulle d'écoute",
      `s.listening ? "Écoute active — je propose une aide dès que je vous vois bloquer" : "Écoute passive — je n'interviens que si vous me le demandez"`,
      "s.listening ? this.tUi('listenOn') : this.tUi('listenOffLong')",
      1
    );
    swap(
      "libellé d'écoute",
      `s.listening ? "Écoute active" : "Écoute passive"`,
      "s.listening ? this.tUi('listenOnCourt') : this.tUi('listenOff')",
      1
    );
    /* Deux libellés que l'export du 09/08 a fait passer du balisage au JS :
       le catalogue ne peut plus les atteindre, tUi prend le relais. */
    swap(
      'libellé du thème',
      `themeLabel: s.theme === 'dark' ? 'Clair' : 'Sombre'`,
      "themeLabel: s.theme === 'dark' ? this.tUi('themeClair') : this.tUi('themeSombre')",
      1
    );
    swap(
      'libellé du mot de passe',
      `s.authMode === 'up' ? 'Choisir un mot de passe' : 'Mot de passe'`,
      "s.authMode === 'up' ? this.tUi('passChoisir') : this.tUi('passLabel')",
      1
    );

    /* Nouveautés de l'export du 09/08, assemblées en JS donc hors catalogue.
       Les libellés de ligne portent un NUMÉRO : phrases entières avec {n},
       jamais des fragments — « Voir la ligne » + n donnerait un ordre de mots
       français en anglais. */
    swap(
      'sous-titre de la barre de navigation',
      `      navHint: view === 'ide'
        ? "Écrivez votre code, lancez-le, et validez l'étape en cours."
        : view === 'refs'
          ? "Des fiches courtes : cherchez un mot, lisez l'exemple, testez-le."
          : view === 'algo'
            ? "Posez le plan avant d'écrire : les étapes dans le bon ordre."
            : "Votre carte : ce qui est acquis, et ce qui vient ensuite.",`,
      `      navHint: this.tUi(view === 'ide' ? 'hintIde' : view === 'refs' ? 'hintRefs' : view === 'algo' ? 'hintAlgo' : 'hintSkills'),`,
      1
    );
    // « Voir la ligne N » est traduit à la source depuis l'export du 10/08
    // (table inline par langue). Greffe retirée ; les clés voirLigne/voirLignes
    // restent au pont, sans consommateur, si le design revenait en arrière.
    /* Panneau « les mots de l'étape » : les mots issus d'une fiche du Lexique
       sont déjà traduits (applyContentI18n retouche REF_CARDS en place), mais
       ceux de WORD_EXTRA — bloc, appel, paramètre, indentation, accolades —
       restaient français, titre compris. La clé française ne bouge pas,
       seul l'affichage suit la langue. */
    /* Terminal simulé (commande « python … » tapée à la main) : la sortie
       était en dur en français, alors que main.py imprime dans la langue de
       l'élève. Le résultat affiché contredisait le code affiché. */
    swap(
      'sortie du terminal simulé',
      `          ? "Bonjour, Développeur ! Bienvenue dans l'espace de travail AIssistant."`,
      "          ? this.tUi('termAmorce')",
      1
    );
    // Le TITRE des mots est traduit à la source depuis le 10/08 (table
    // WORD_TR). La DÉFINITION, elle, reste française : WORD_TR ne porte que
    // les libellés. La greffe ci-dessous garde donc sa raison d'être.
    swap(
      'définition d’un mot de l’étape',
      "          desc: (card && card.desc) || WORD_EXTRA[t] || '',",
      "          desc: (card && card.desc) || this.descMot(t, WORD_EXTRA[t]),",
      1
    );
    swap(
      'réponse du mentor sur un mot de l’étape',
      "this.later(() => this.say((card && card.desc) || WORD_EXTRA[t] || '', 'bot', 'Réponse au mot « ' + t + ' » de l\\u2019étape'), 320);",
      "this.later(() => this.say((card && card.desc) || this.descMot(t, WORD_EXTRA[t]), 'bot', this.tUi('reponseMot')), 320);",
      1
    );
    // Les fiches du Lexique passent par ficheTraduite : leur titre, leur
    // description, leur code et leur quiz suivent la langue. Sans cette
    // greffe, les fiches ajoutées par v3-content-additions.js resteraient
    // françaises en EN/ES — applyContentI18n ne retouche que REF_CARDS, et
    // les fiches du Jargon n'y sont pas.
    swap(
      'traduction des fiches du Lexique',
      '        cards: (t.ids ? ALL_CARDS.filter((c) => t.ids.includes(c.id)) : refFiltered.filter((c) => t.cats.includes(c.cat))).map((c) => {',
      '        cards: (t.ids ? ALL_CARDS.filter((c) => t.ids.includes(c.id)) : refFiltered.filter((c) => t.cats.includes(c.cat))).map((brut) => {\n        const c = this.ficheTraduite(brut);',
      1
    );
    swap(
      'libellé de sélection « Ligne N »',
      `selLabel: sel.length > 1 ? 'Lignes ' + (sel[0] + 1) + '–' + (sel[sel.length - 1] + 1) : 'Ligne ' + (sel[0] + 1 || 1),`,
      `selLabel: sel.length > 1 ? this.tUiN('selLignes', (sel[0] + 1) + '–' + (sel[sel.length - 1] + 1)) : this.tUiN('selLigne', sel[0] + 1 || 1),`,
      1
    );
  }

  // Clés posées par une greffe explicite ci-dessus : la boucle ne les trouvera
  // pas comme littéral, c'est normal — les exclure du rapport « introuvables »
  // pour qu'il ne signale que de vraies dérives de l'export.
  // + clés dont la cible a été retirée volontairement de l'interface
  //   (boutons « Fais-le pour moi » et « Je bloque »). Les entrées restent au
  //   catalogue : si ces aides reviennent un jour, leurs traductions sont là.
  const graftedKeys = new Set([
    'i_a_codeeditor',
    'i_a_pseudo',
    'i_doforme',
    'i_stuck',
    'i_a_doitforme',
    // Export du 09/08 : ces quatre cibles n'existent plus dans le balisage.
    // `i_theme` et `i_password` sont passés en JS (themeLabel, passLabel) et
    // sont désormais traduits par tUi ; `i_listen` de même (listenLabel).
    // `i_theme_all`, `i_term_tip` et `i_delfolder` ont été retirés de
    // l'interface. Les entrées restent au catalogue : si ces textes
    // reviennent, leurs traductions sont déjà là.
    'i_theme',
    'i_theme_all',
    'i_term_tip',
    'i_password',
    'i_delfolder',
    'i_listen',
    // Export du 10/08 :
    //  · i_skip → le bouton dit « Passer le guide » (i_skip_guide) ;
    //  · i_flow → le bouton « Voir le flux » a disparu de la barre de
    //    sélection (le handler showFlowOnSelection survit côté logique) ;
    //  · i_your_turn0 → seul « À toi de l'écrire » (i_your_turn1) subsiste ;
    //  · i_words_h → l'en-tête est traduit à la source (tWordsHead).
    'i_skip',
    'i_flow',
    'i_your_turn0',
    'i_words_h',
  ]);

  let hits = 0;
  const missing = [];
  for (const e of catalog) {
    let n = 0;
    // `src` (facultatif) : le texte tel qu'il est dans l'export, quand il
    // diffère de ce qu'on veut afficher en français. Sans lui, allonger la
    // version française d'une entrée casse sa propre correspondance.
    const source = e.src || e.fr;
    for (const [pat, rep] of [
      ['>' + source + '<', '>{{ ' + e.k + ' }}<'],
      ['>' + source + '\n', '>{{ ' + e.k + ' }}\n'], // texte suivi d'un retour ligne (boutons avec icône)
      ['placeholder="' + source + '"', 'placeholder="{{ ' + e.k + ' }}"'],
      ['title="' + source + '"', 'title="{{ ' + e.k + ' }}"'],
      // aria-label : invisible à l'œil, mais c'est ce qu'un lecteur d'écran
      // annonce. Sans cette passe, un utilisateur anglophone ou hispanophone
      // entend l'interface en français.
      ['aria-label="' + source + '"', 'aria-label="{{ ' + e.k + ' }}"'],
    ]) {
      while (html.includes(pat)) {
        html = html.replace(pat, rep);
        n += 1;
      }
    }
    if (n === 0 && !graftedKeys.has(e.k)) missing.push(e.k);
    hits += n;
  }
  console.log(`[build-v3] i18n : ${hits} emplacements templatisés / ${catalog.length} entrées` +
    (missing.length ? ` — introuvables : ${missing.join(', ')}` : ''));
  // Traductions du contenu (données JS du design : modules, branches). Le
  // catalogue ci-dessus ne couvre que le balisage ; celui-ci est appliqué en
  // place par le pont au changement de langue.
  const contentI18n = JSON.parse(read('scripts/v3-content-i18n.json'));
  const contentTables = ['modules', 'branches', 'levels', 'themes', 'phases', 'jargon', 'cards', 'cats', 'algoSteps', 'algoEx'];
  const contentCount = contentTables.reduce(
    (n, t) => n + Object.keys((contentI18n[t] || {}).en || {}).length,
    0
  );
  console.log(`[build-v3] i18n contenu : ${contentCount} entrées EN/ES (${contentTables.join(', ')})`);

  html = replaceOnce(
    html,
    'catalogue i18n runtime',
    '<script>window.__FB_CONFIG',
    '<script>window.__I18N = ' + JSON.stringify(catalog) + ';\n' +
      'window.__CONTENT_I18N = ' + JSON.stringify(contentI18n) + ';</script>\n<script>window.__FB_CONFIG'
  );
  html = replaceOnce(
    html,
    'spread i18n dans renderVals',
    '      authOpen: s.authOpen,',
    '      ...this.i18nVals(),\n' +
      '      tAlgoReperes: this.tUi(\'algoReperes\'),\n' +
      '      tPlanLibre: this.tUi(\'planLibre\'),\n' +
      '      tPlanCompte: this.tUi(\'planCompte\'),\n' +
      '      leftFoldAttr: s.leftOpen ? \'0\' : \'1\',\n' +
      '      mobAttr: s.mobile ? \'1\' : \'0\',\n' +
      // Voile « ouvrez sur ordinateur ». `_forceMobile` (?vue=mobile) en est
      // exempt : c'est le banc d'essai du mode téléphone, il doit rester
      // ouvrable pour démontrer et tester.
      '      ecranTropPetit: !!s.mobile && !this._forceMobile,\n' +
      '      tSolRecopier: this.tUi(\'solRecopier\'),\n' +
      '      tMobTitre: this.tUi(\'mobTitre\'),\n' +
      '      tMobCorps: this.tUi(\'mobCorps\'),\n' +
      '      tMobEnCours: this.tUi(\'mobEnCours\'),\n' +
      '      objMenuAttr: s.showMenuOpen ? \'1\' : \'0\',\n' +
      '      objFoldAttr: s.objFolded ? \'1\' : \'0\',\n' +
      // La maquette avait DEUX états de repli pour la même carte : `objOpen`
      // (mobile, via sc-if) et le nôtre, `objFolded` (chevron + CSS). Le build
      // ayant recâblé le chevron sur `objFolded`, plus rien ne mettait jamais
      // `objOpen` à vrai : sur téléphone, la consigne de l'étape et les boutons
      // « Explique-moi » / « Montre-moi la solution » étaient définitivement
      // hors d'atteinte. Un seul état, donc — le chevron les rouvre.
      '      objFull: !s.objFolded,\n' +
      '      objFoldIcon: s.objFolded ? \'expand_more\' : \'expand_less\',\n' +
      '      objFoldTitle: this.tUi(\'foldObj\'),\n' +
      '      toggleObjFold: () => this.toggleObjFold(),\n' +
      '      objHStyle: (!s.objFolded && s.objH) ? (\'height:\' + s.objH + \'px;overflow:auto;\') : \'\',\n' +
      '      dragObj: (e) => this.dragObj(e),\n' +
      '      resetObjH: () => this.resetObjH(),\n' +
      '      authOpen: s.authOpen,'
  );
}

// ── 3sexies. Boîte à retours (dev uniquement) ───────────────────────────────
// Surcouche d'annotation : François épingle un commentaire à l'endroit exact,
// la capture et l'état de l'app partent avec. Jamais en production —
// `npm run build` pose RETOURS=0, et la surcouche se re-vérifie elle-même en
// refusant de démarrer ailleurs qu'en local.
// `--sans-retours` (posé par `npm run build`) ou RETOURS=0 désactivent la
// surcouche : elle ne doit jamais partir en production.
const sansRetours = process.argv.includes('--sans-retours') || process.env.RETOURS === '0';
if (!sansRetours) {
  const overlay = read('scripts/v3-retours-overlay.js');
  // html-to-image sert à la capture. Vendorisé depuis node_modules : ni CDN,
  // ni dépendance réseau au moment où l'on veut justement signaler un bug.
  const h2iSrc = join(root, 'node_modules/html-to-image/dist/html-to-image.js');
  if (!existsSync(h2iSrc)) {
    throw new Error(
      '[build-v3] html-to-image introuvable dans node_modules — `npm install`, ' +
      'ou construire avec --sans-retours pour se passer de la boîte à retours.'
    );
  }
  mkdirSync(join(root, 'public/v3/vendor'), { recursive: true });
  writeFileSync(join(root, 'public/v3/vendor/html-to-image.js'), readFileSync(h2iSrc));

  html = replaceOnce(
    html,
    'surcouche boîte à retours',
    '</body>',
    '<script src="./vendor/html-to-image.js"></script>\n' +
      '<script>\n' + overlay + '\n</script>\n</body>'
  );
  console.log('[build-v3] boîte à retours : surcouche injectée (dev).');
}

// ── 4. Runtime auto-hébergé (pas de dépendance unpkg en prod) ───────────────
for (const [from, to] of [
  ['https://unpkg.com/react@18.3.1/umd/react.production.min.js', './vendor/react.production.min.js'],
  ['https://unpkg.com/react-dom@18.3.1/umd/react-dom.production.min.js', './vendor/react-dom.production.min.js'],
  ['https://unpkg.com/@babel/standalone@7.29.0/babel.min.js', './vendor/babel.min.js'],
]) {
  support = replaceOnce(support, `URL ${from.slice(20, 44)}…`, from, to);
}

// ── 5. Écrire public/v3/ ────────────────────────────────────────────────────
mkdirSync(join(root, 'public/v3'), { recursive: true });
writeFileSync(join(root, 'public/v3/index.html'), html);
writeFileSync(join(root, 'public/v3/support.js'), support);
console.log('[build-v3] public/v3/index.html + support.js générés (pont API greffé).');
