/* ────────────────────────────────────────────────────────────────────────────
 * Boîte à retours — surcouche d'annotation (dev uniquement).
 *
 * François teste l'app, voit un problème, épingle un commentaire à l'endroit
 * exact, et envoie. Le paquet part sur le disque avec tout ce qu'il faut pour
 * reproduire : la capture, l'élément visé, l'état de l'app, et le journal des
 * dernières actions. Plus besoin de décrire « où » ni « dans quelles
 * conditions » — c'est enregistré.
 *
 * Deux garde-fous, volontairement redondants :
 *  · le build ne l'injecte pas en production (RETOURS=0) ;
 *  · la surcouche refuse de démarrer ailleurs que sur une machine locale.
 * ──────────────────────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  if (!LOCAL) return; // filet : jamais chez un visiteur

  var MAX_JOURNAL = 40;
  var journal = [];
  var erreurs = [];
  var epingles = [];
  var modeAnnotation = false;
  var cible = null;

  /* ── Journal des actions ────────────────────────────────────────────────
   * On garde les dernières interactions pour que le retour porte son
   * contexte : « ça a cassé APRÈS avoir changé de langue » se lit tout seul. */
  function noter(type, detail) {
    journal.push({ t: new Date().toISOString().slice(11, 19), type: type, detail: String(detail).slice(0, 120) });
    if (journal.length > MAX_JOURNAL) journal.shift();
  }

  function libelle(el) {
    if (!el) return '?';
    var txt = (el.getAttribute('aria-label') || el.getAttribute('title') || el.innerText || '').replace(/\s+/g, ' ').trim();
    return (el.tagName.toLowerCase() + (txt ? ' « ' + txt.slice(0, 40) + ' »' : ''));
  }

  document.addEventListener(
    'click',
    function (e) {
      if (modeAnnotation) return;
      // Nos propres commandes ne sont pas des actions de l'utilisateur dans
      // l'app : elles pollueraient le journal joint au retour.
      if (e.target.closest && e.target.closest('#retours-bulle, #retours-panneau')) return;
      var b = e.target.closest && e.target.closest('button, a, [role="button"]');
      if (b) noter('clic', libelle(b));
    },
    true
  );

  document.addEventListener(
    'keydown',
    function (e) {
      if (e.key === 'Escape' && modeAnnotation) quitterMode();
    },
    true
  );

  var erreurOrigine = console.error;
  console.error = function () {
    try {
      erreurs.push(Array.prototype.map.call(arguments, function (a) { return String(a); }).join(' ').slice(0, 200));
      if (erreurs.length > 12) erreurs.shift();
    } catch (_) {}
    return erreurOrigine.apply(console, arguments);
  };
  window.addEventListener('error', function (e) {
    erreurs.push('window.onerror: ' + (e && e.message));
    if (erreurs.length > 12) erreurs.shift();
  });

  /* ── Chemin d'un élément ────────────────────────────────────────────────
   * Assez stable pour que je le retrouve dans le code : on privilégie les
   * attributs data-* du design, puis on retombe sur la position. */
  function chemin(el) {
    var bouts = [];
    var n = el;
    for (var i = 0; n && n.nodeType === 1 && i < 6; i++) {
      var b = n.tagName.toLowerCase();
      var data = null;
      for (var k = 0; k < n.attributes.length; k++) {
        var a = n.attributes[k];
        if (a.name.indexOf('data-') === 0 && a.value && a.value.length < 40) { data = '[' + a.name + '="' + a.value + '"]'; break; }
      }
      if (data) { bouts.unshift(b + data); break; }
      var p = n.parentElement;
      if (p) {
        var memes = Array.prototype.filter.call(p.children, function (c) { return c.tagName === n.tagName; });
        if (memes.length > 1) b += ':nth-of-type(' + (memes.indexOf(n) + 1) + ')';
      }
      bouts.unshift(b);
      n = n.parentElement;
    }
    return bouts.join(' > ');
  }

  /* ── État courant de l'app ──────────────────────────────────────────────
   * Lu dans le DOM plutôt que dans l'état React, hors de portée d'ici. */
  function contexte() {
    var txt = document.body.innerText;
    var langBtn = document.querySelector('[aria-label*="Langue"], [aria-label*="Language"], [aria-label*="Idioma"]');
    var onglet = Array.prototype.filter.call(document.querySelectorAll('nav button'), function (b) {
      return getComputedStyle(b).boxShadow !== 'none';
    })[0];
    var themeSombre = getComputedStyle(document.body).backgroundColor;
    return {
      url: location.href,
      vue: onglet ? onglet.innerText.replace(/\s+/g, ' ').trim() : '?',
      langue: langBtn ? (langBtn.innerText || '').replace(/\s+/g, ' ').trim().split(' ')[0] : '?',
      fondPage: themeSombre,
      fenetre: window.innerWidth + '×' + window.innerHeight,
      zoom: Math.round(window.devicePixelRatio * 100) + '%',
      fichierActif: (txt.match(/Je vois\s*:\s*([^\n·]+)/) || [])[1] || null,
      etape: (txt.match(/ÉTAPE\s*\d+\s*\/\s*\d+/i) || [])[0] || null,
      erreursConsole: erreurs.slice(),
      journal: journal.slice(),
    };
  }

  /* ── Interface ──────────────────────────────────────────────────────────── */
  var css = document.createElement('style');
  css.textContent = [
    '#retours-bulle{position:fixed;right:16px;bottom:16px;z-index:2147483000;display:flex;align-items:center;gap:8px;height:38px;padding:0 15px;border:0;border-radius:999px;background:#0a84ff;color:#fff;font:700 12px Inter,system-ui,sans-serif;cursor:pointer;box-shadow:0 6px 20px rgba(0,0,0,.4)}',
    '#retours-bulle[data-actif="1"]{background:#e0245e}',
    '#retours-bulle span{display:inline-flex;align-items:center;justify-content:center;min-width:18px;height:18px;padding:0 5px;border-radius:999px;background:rgba(255,255,255,.25);font-size:11px}',
    '#retours-surbrillance{position:fixed;z-index:2147482990;pointer-events:none;border:2px solid #e0245e;border-radius:4px;background:rgba(224,36,94,.10);transition:all .05s linear}',
    '.retours-marque{position:absolute;z-index:2147482995;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:999px;background:#e0245e;color:#fff;font:800 11px Inter,sans-serif;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,.5);pointer-events:none}',
    '#retours-panneau{position:fixed;right:16px;bottom:64px;z-index:2147483000;width:330px;max-height:70vh;overflow:auto;padding:14px;border-radius:16px;background:#171b24;color:#f5f7fa;font:12px/1.5 Inter,system-ui,sans-serif;box-shadow:0 18px 50px rgba(0,0,0,.6)}',
    /* Sous 760 px l'app pose sa propre barre d'onglets en bas : la bulle et
       le panneau se posaient dessus et rendaient la navigation mobile
       intestable. On les remonte au-dessus de cette barre. Outil de
       développement seulement — absent du build de production. */
    '@media (max-width:760px){#retours-bulle{bottom:76px}#retours-panneau{bottom:124px;width:auto;left:12px;right:12px}}',
    '#retours-panneau h3{margin:0 0 4px;font-size:13px;font-weight:800}',
    '#retours-panneau p.aide{margin:0 0 10px;color:#9aa4b2;font-size:11px}',
    '#retours-panneau textarea{width:100%;box-sizing:border-box;min-height:56px;margin:0 0 8px;padding:8px;border:1px solid #2c3442;border-radius:9px;background:#0f1218;color:#f5f7fa;font:12px Inter,sans-serif;resize:vertical}',
    '#retours-panneau .ep{display:flex;gap:8px;align-items:flex-start;padding:7px 0;border-top:1px solid #2c3442}',
    '#retours-panneau .ep b{flex:0 0 18px;height:18px;border-radius:999px;background:#e0245e;color:#fff;font-size:10px;display:flex;align-items:center;justify-content:center}',
    '#retours-panneau .ep i{flex:1;font-style:normal;color:#c9d1dc;word-break:break-word}',
    '#retours-panneau .ep u{cursor:pointer;color:#7b8494;text-decoration:none}',
    '#retours-panneau .actions{display:flex;gap:8px;margin-top:10px}',
    '#retours-panneau button{flex:1;height:32px;border:0;border-radius:999px;font:800 12px Inter,sans-serif;cursor:pointer}',
    '#retours-envoyer{background:#4bde7a;color:#08130c}',
    '#retours-annuler{background:#2c3442;color:#c9d1dc}',
    '#retours-etat{margin-top:8px;color:#9aa4b2;font-size:11px;min-height:14px}',
  ].join('\n');
  document.head.appendChild(css);

  var bulle = document.createElement('button');
  bulle.id = 'retours-bulle';
  bulle.type = 'button';
  bulle.innerHTML = 'Retour <span id="retours-compteur">0</span>';
  document.body.appendChild(bulle);

  var surbrillance = document.createElement('div');
  surbrillance.id = 'retours-surbrillance';
  surbrillance.style.display = 'none';
  document.body.appendChild(surbrillance);

  var panneau = null;

  function majCompteur() {
    document.getElementById('retours-compteur').textContent = String(epingles.length);
  }

  function entrerMode() {
    modeAnnotation = true;
    bulle.setAttribute('data-actif', '1');
    bulle.firstChild.textContent = 'Cliquez la zone — Échap pour finir ';
    surbrillance.style.display = 'block';
    document.addEventListener('mousemove', suivre, true);
    document.addEventListener('click', epingler, true);
  }

  function quitterMode() {
    modeAnnotation = false;
    bulle.setAttribute('data-actif', '0');
    bulle.firstChild.textContent = 'Retour ';
    surbrillance.style.display = 'none';
    cible = null;
    document.removeEventListener('mousemove', suivre, true);
    document.removeEventListener('click', epingler, true);
    ouvrirPanneau();
  }

  function suivre(e) {
    var el = document.elementFromPoint(e.clientX, e.clientY);
    if (!el || el.id === 'retours-surbrillance' || el.closest('#retours-bulle, #retours-panneau')) return;
    cible = el;
    var r = el.getBoundingClientRect();
    surbrillance.style.left = r.left + 'px';
    surbrillance.style.top = r.top + 'px';
    surbrillance.style.width = r.width + 'px';
    surbrillance.style.height = r.height + 'px';
  }

  function epingler(e) {
    if (e.target.closest && e.target.closest('#retours-bulle, #retours-panneau')) return;
    e.preventDefault();
    e.stopPropagation();
    var el = cible || e.target;
    var r = el.getBoundingClientRect();
    var commentaire = window.prompt('Que se passe-t-il ici ?', '');
    if (commentaire === null) return; // annulé : on n'épingle pas
    var n = epingles.length + 1;
    var marque = document.createElement('div');
    marque.className = 'retours-marque';
    marque.textContent = String(n);
    marque.style.left = e.clientX + window.scrollX + 'px';
    marque.style.top = e.clientY + window.scrollY + 'px';
    document.body.appendChild(marque);
    epingles.push({
      n: n,
      commentaire: commentaire,
      element: libelle(el),
      chemin: chemin(el),
      rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
      clic: { x: Math.round(e.clientX), y: Math.round(e.clientY) },
      marque: marque,
    });
    noter('épingle', '#' + n + ' ' + commentaire.slice(0, 40));
    majCompteur();
  }

  function ouvrirPanneau() {
    if (panneau) panneau.remove();
    panneau = document.createElement('div');
    panneau.id = 'retours-panneau';
    panneau.innerHTML =
      '<h3>Retour en préparation</h3>' +
      '<p class="aide">La capture, la vue, la langue, le thème et vos dernières actions sont joints automatiquement.</p>' +
      '<textarea id="retours-general" placeholder="Ce qui ne va pas, en général (facultatif si vous avez épinglé)"></textarea>' +
      '<div id="retours-liste"></div>' +
      '<div class="actions"><button id="retours-envoyer">Envoyer</button><button id="retours-annuler">Tout effacer</button></div>' +
      '<div id="retours-etat"></div>';
    document.body.appendChild(panneau);
    dessinerListe();
    document.getElementById('retours-envoyer').onclick = envoyer;
    document.getElementById('retours-annuler').onclick = toutEffacer;
  }

  function dessinerListe() {
    var l = document.getElementById('retours-liste');
    if (!l) return;
    l.innerHTML = epingles.length ? '' : '<p class="aide">Aucune épingle — le retour portera sur l’écran entier.</p>';
    epingles.forEach(function (ep) {
      var d = document.createElement('div');
      d.className = 'ep';
      d.innerHTML = '<b>' + ep.n + '</b><i>' + ep.commentaire.replace(/</g, '&lt;') + '<br><span style="color:#7b8494">' + ep.element.replace(/</g, '&lt;') + '</span></i><u>✕</u>';
      d.querySelector('u').onclick = function () {
        ep.marque.remove();
        epingles = epingles.filter(function (x) { return x !== ep; });
        epingles.forEach(function (x, i) { x.n = i + 1; x.marque.textContent = String(i + 1); });
        majCompteur();
        dessinerListe();
      };
      l.appendChild(d);
    });
  }

  function toutEffacer() {
    epingles.forEach(function (ep) { ep.marque.remove(); });
    epingles = [];
    majCompteur();
    if (panneau) { panneau.remove(); panneau = null; }
  }

  function etat(msg) {
    var e = document.getElementById('retours-etat');
    if (e) e.textContent = msg;
  }

  /* ── Capture ────────────────────────────────────────────────────────────
   * On masque nos propres éléments : la capture doit montrer l'app telle que
   * François la voit, pas la surcouche. */
  function capturer() {
    if (!window.htmlToImage) return Promise.resolve(null);
    var miens = [bulle, surbrillance, panneau].filter(Boolean);
    miens.forEach(function (e) { e.style.visibility = 'hidden'; });
    // JPEG plutôt que PNG : une capture pleine page en PNG dépassait la limite
    // du parseur et se faisait rejeter (413). Ici ~160 Ko.
    //
    // On NE met PAS skipFonts : sans la police d'icônes, les noms de ligatures
    // s'affichent en toutes lettres et se superposent aux libellés — capture
    // illisible. html-to-image se plaint de ne pas pouvoir lire les CSS Google
    // Fonts (cross-origin), mais retombe correctement : on étouffe ce bruit
    // pendant la capture pour ne pas polluer le journal joint au retour.
    var erreurPendantCapture = console.error;
    console.error = function () {};
    return window.htmlToImage
      .toJpeg(document.body, { quality: 0.82, pixelRatio: 1, backgroundColor: getComputedStyle(document.body).backgroundColor })
      .catch(function () { return null; })
      .then(function (r) { console.error = erreurPendantCapture; return r; })
      .then(function (url) {
        miens.forEach(function (e) { e.style.visibility = ''; });
        return url;
      });
  }

  function envoyer() {
    var general = (document.getElementById('retours-general') || {}).value || '';
    if (!general.trim() && !epingles.length) { etat('Écrivez un mot, ou épinglez une zone.'); return; }
    etat('Capture en cours…');
    capturer().then(function (imageDataUrl) {
      etat('Envoi…');
      return fetch('/api/retours', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          general: general,
          epingles: epingles.map(function (e) {
            return { n: e.n, commentaire: e.commentaire, element: e.element, chemin: e.chemin, rect: e.rect, clic: e.clic };
          }),
          contexte: contexte(),
          image: imageDataUrl,
        }),
      });
    }).then(function (r) {
      return r.json().catch(function () { return {}; });
    }).then(function (d) {
      if (d && d.dossier) {
        etat('Enregistré : ' + d.dossier);
        setTimeout(toutEffacer, 1400);
      } else {
        etat('Échec : ' + ((d && d.error) || 'réponse inattendue'));
      }
    }).catch(function (err) {
      etat('Échec réseau : ' + err.message);
    });
  }

  bulle.onclick = function () {
    if (modeAnnotation) { quitterMode(); return; }
    if (panneau) { panneau.remove(); panneau = null; entrerMode(); return; }
    entrerMode();
  };

  noter('démarrage', location.pathname);
})();
