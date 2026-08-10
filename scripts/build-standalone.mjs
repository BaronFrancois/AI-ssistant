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

// Redirection des dépendances lourdes vers le CDN, avant le chargement du
// runtime qui les demandera.
const CDN = {
  './vendor/react.production.min.js': 'https://unpkg.com/react@18.3.1/umd/react.production.min.js',
  './vendor/react-dom.production.min.js': 'https://unpkg.com/react-dom@18.3.1/umd/react-dom.production.min.js',
  './vendor/babel.min.js': 'https://unpkg.com/@babel/standalone@7.29.0/babel.min.js',
};

html = remplaceUneFois(
  html,
  'runtime dc',
  '<script src="./support.js"></script>',
  `<script>window.__resources = ${JSON.stringify(CDN, null, 2)};</script>\n` +
    '<script>\n' + support + '\n</script>'
);

// html-to-image n'accompagne que la boîte à retours, absente de cette
// construction. On l'incorpore si l'ancrage est là, sans l'exiger.
const ancreImage = '<script src="./vendor/html-to-image.js"></script>';
if (html.includes(ancreImage)) {
  html = remplaceUneFois(html, 'html-to-image', ancreImage, '<script>\n' + htmlToImage + '\n</script>');
}

// Bandeau : sans lui, on croit à un bug quand le mentor ne répond pas.
const bandeau = `
<script>
  window.addEventListener('load', function () {
    if (location.protocol === 'file:' || !window.__AISSISTANT_API__) {
      var d = document.createElement('div');
      d.textContent = 'Copie autonome — mentor et compte hors service (ils passent par le serveur). Cours, Vérifier, progression et Python fonctionnent.';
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

const sortie = join(root, 'dist-standalone', 'AIssistant-v3.html');
mkdirSync(dirname(sortie), { recursive: true });
writeFileSync(sortie, html);

// La version locale reste celle du développement (boîte à retours comprise).
execFileSync(process.execPath, [join(root, 'scripts', 'build-v3.mjs')], { cwd: root, stdio: 'inherit' });

console.log(`\n[standalone] ${sortie} — ${(Buffer.byteLength(html) / 1024 / 1024).toFixed(2)} Mo, fichier unique.`);
