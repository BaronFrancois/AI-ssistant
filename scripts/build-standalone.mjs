#!/usr/bin/env node
/* ────────────────────────────────────────────────────────────────────────────
 * build-standalone — un SEUL fichier HTML, à déposer n'importe où.
 *
 * `public/v3/index.html` ne se suffit pas à lui-même : il appelle ./support.js
 * (le runtime dc) et ./vendor/*.js (React, ReactDOM, Babel, html-to-image). Le
 * livrer seul donne une page blanche ou, pire, une vieille version restée dans
 * le dossier d'à côté. D'où ce paquet : support.js et html-to-image sont
 * incorporés, React/Babel viennent du CDN (3,1 Mo de Babel n'ont rien à faire
 * dans un fichier qu'on transfère à la main) via le crochet `window.__resources`
 * que support.js consulte avant ses chemins locaux.
 *
 *   node scripts/build-standalone.mjs
 *   → dist-standalone/AIssistant-v3.html
 *
 * Ce qui marche hors serveur : cours, consignes, « Vérifier », progression
 * locale, exécution Python (Pyodide vient du CDN), toute l'interface.
 * Ce qui ne marche pas : le chat du mentor et le compte — ils appellent /api/*,
 * qui n'existe que sur le serveur. Les réponses scriptées de la maquette
 * (« Explique-moi », « Montre-moi la solution ») répondent, elles.
 * ──────────────────────────────────────────────────────────────────────────── */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');

// Le front est reconstruit SANS la boîte à retours : elle refuse de démarrer
// ailleurs qu'en local et n'aurait aucun sens dans un fichier transféré.
execFileSync(process.execPath, [join(root, 'scripts', 'build-v3.mjs'), '--sans-retours'], {
  cwd: root,
  stdio: 'inherit',
});

let html = read('public/v3/index.html');
const support = read('public/v3/support.js');
const htmlToImage = read('public/v3/vendor/html-to-image.js');

function remplaceUneFois(source, label, motif, remplacement) {
  const n = source.split(motif).length - 1;
  if (n !== 1) throw new Error(`[standalone] ancrage « ${label} » trouvé ${n} fois (attendu : 1).`);
  // `$` a un sens dans l'argument de remplacement de String.replace : les
  // fichiers incorporés en contiennent (regex, templates), et un `$&` perdu
  // dupliquerait silencieusement du code. D'où la fonction.
  return source.replace(motif, () => remplacement);
}

// React et Babel viennent du CDN par défaut : 3,2 Mo dans un fichier qu'on
// transfère à la main, c'est un upload lent pour rien. `--tout-incorporer` les
// intègre quand même — pour un environnement qui bloque les scripts externes,
// ou pour un usage hors ligne. Le crochet `window.__resources` accepte les deux :
// support.js y cherche une URL avant de retomber sur ses chemins locaux, et une
// URL `blob:` construite depuis le texte du fichier en est une.
const toutIncorporer = process.argv.includes('--tout-incorporer');
const VENDORS = {
  './vendor/react.production.min.js': 'https://unpkg.com/react@18.3.1/umd/react.production.min.js',
  './vendor/react-dom.production.min.js': 'https://unpkg.com/react-dom@18.3.1/umd/react-dom.production.min.js',
  './vendor/babel.min.js': 'https://unpkg.com/@babel/standalone@7.29.0/babel.min.js',
};

let prelude;
if (toutIncorporer) {
  // Les sources partent en JSON (échappement sûr : `</script>` compris) et
  // deviennent des blobs à l'exécution.
  const sources = {};
  for (const chemin of Object.keys(VENDORS)) sources[chemin] = read('public/v3/' + chemin.replace('./', ''));
  prelude =
    '<script>\n' +
    'window.__resources = (function () {\n' +
    '  var src = ' + JSON.stringify(sources) + ';\n' +
    '  var out = {};\n' +
    '  for (var k in src) out[k] = URL.createObjectURL(new Blob([src[k]], { type: "text/javascript" }));\n' +
    '  return out;\n' +
    '})();\n</script>';
} else {
  prelude = `<script>window.__resources = ${JSON.stringify(VENDORS, null, 2)};</script>`;
}

html = remplaceUneFois(
  html,
  'runtime dc',
  '<script src="./support.js"></script>',
  prelude + '\n<script>\n' + support + '\n</script>'
);

// html-to-image n'accompagne que la boîte à retours, absente de cette
// construction. On l'incorpore si l'ancrage est là, sans l'exiger.
const ancreImage = '<script src="./vendor/html-to-image.js"></script>';
if (html.includes(ancreImage)) {
  html = remplaceUneFois(html, 'html-to-image', ancreImage, '<script>\n' + htmlToImage + '\n</script>');
}

// Tampon de version. Le projet contient plusieurs copies de la maquette
// (l'archive de mai, l'export pristine, la build de dist/) : un outil qui en
// ingère une au hasard sert une vieille version sans rien signaler, et on
// cherche le bug pendant une heure. Le tampon est lisible dans l'onglet et
// dans le bandeau — si la date ne correspond pas, c'est le mauvais fichier.
let sha = 'hors git';
try {
  sha = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: root }).toString().trim();
} catch { /* pas un dépôt : le tampon garde la date */ }
const d = new Date();
const p2 = (n) => String(n).padStart(2, '0');
const tampon = `${p2(d.getDate())}/${p2(d.getMonth() + 1)} ${p2(d.getHours())}:${p2(d.getMinutes())} · ${sha}`;

html = remplaceUneFois(
  html,
  'titre',
  '<title>AIssistant — Apprendre Python avec un mentor IA</title>',
  `<title>AIssistant v3 — build ${tampon}</title>\n<script>window.__BUILD__ = ${JSON.stringify(tampon)};</script>`
);

// Bandeau : sans lui, on croit à un bug quand le mentor ne répond pas.
const bandeau = `
<script>
  window.addEventListener('load', function () {
    if (location.protocol === 'file:' || !window.__AISSISTANT_API__) {
      var d = document.createElement('div');
      d.textContent = 'Copie autonome du ' + (window.__BUILD__ || '?') +
        ' — mentor et compte hors service (ils passent par le serveur). Cours, Vérifier, progression et Python fonctionnent.';
      d.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:8px;z-index:99999;max-width:min(680px,92vw);' +
        'padding:7px 14px;border-radius:999px;background:rgba(20,22,28,0.92);color:#cfd4e0;font:600 11px/1.4 Inter,system-ui,sans-serif;' +
        'text-align:center;box-shadow:0 6px 24px rgba(0,0,0,0.45);cursor:pointer';
      d.title = 'Cliquer pour masquer';
      d.onclick = function () { d.remove(); };
      document.body.appendChild(d);
    }
  });
</script>
`;
html = remplaceUneFois(html, 'fin de page', '</body>', bandeau + '</body>');

const sortie = join(root, 'dist-standalone', toutIncorporer ? 'AIssistant-v3-hors-ligne.html' : 'AIssistant-v3.html');
mkdirSync(dirname(sortie), { recursive: true });
writeFileSync(sortie, html);

// La version locale reste celle du développement (boîte à retours comprise).
execFileSync(process.execPath, [join(root, 'scripts', 'build-v3.mjs')], { cwd: root, stdio: 'inherit' });

console.log(`\n[standalone] ${sortie} — ${(Buffer.byteLength(html) / 1024 / 1024).toFixed(2)} Mo, fichier unique.`);
