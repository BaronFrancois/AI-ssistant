/* ────────────────────────────────────────────────────────────────────────────
 * Pont v3 → API Gemini (vague 1).
 *
 * Ce fichier contient des MÉTHODES DE CLASSE (pas un module) injectées par
 * scripts/build-v3.mjs dans la classe logique de la maquette
 * (design/v3/AIssistant.dc.html → public/v3/index.html).
 *
 * Périmètre vague 1 : le chat libre du mentor appelle POST /api/gemini/explain
 * (streaming). Les branches locales de la maquette sont conservées :
 *  - visite guidée de l'UI (UI_RE) et détection « utilisateur perdu »
 *    (LOST_RE) restent instantanées et gratuites ;
 *  - si l'appel réseau échoue (fichier ouvert en double-clic, API coupée),
 *    on retombe sur la réponse scriptée d'origine.
 * Le serveur, lui, a déjà ses propres replis (X-Mentor-Source: offline/fallback).
 * ──────────────────────────────────────────────────────────────────────────── */

  /** Préfixe d'API (même origine par défaut ; surchargable pour un test local). */
  apiUrl(p) { return (window.__AISSISTANT_API__ || '') + p; }

  /** Markdown → texte lisible dans les bulles de la maquette (pas de rendu MD).
   *  Le bloc « QUETES: » du prompt serveur est retiré : il deviendra des
   *  chips cliquables en vague 2 (sortie structurée), pas du texte brut. */
  mdLight(t) {
    return String(t || '')
      .replace(/\n-{3,}\s*\nQU[EÊ]TES\s*:[\s\S]*$/i, '')
      .replace(/\n[-\s]*LIGNES?\s*:\s*[0-9,\-\s]+\s*$/i, '')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/\*\(([^)]*)\)\*/g, '($1)')
      .replace(/(^|\n)#{1,4}\s+/g, '$1')
      .replace(/`{3}[a-z]*\n?/g, '')
      .replace(/`([^`]+)`/g, '$1')
      .trim();
  }

  /** Marqueur « LIGNES: 5-6 » en fin de réponse mentor → lignes 0-indexées.
   *  C'est ainsi que le mentor Gemini surligne le code de l'élève : le
   *  marqueur est retiré de l'affichage (mdLight) et appliqué à `sel`. */
  mentorParseLines(fullText) {
    const m = /\n[-\s]*LIGNES?\s*:\s*([0-9,\-\s]+)\s*$/i.exec(String(fullText || ''));
    if (!m) return null;
    const out = [];
    for (const part of m[1].split(',')) {
      const p = part.trim();
      const range = /^(\d+)\s*-\s*(\d+)$/.exec(p);
      if (range) {
        const a = Number(range[1]), b = Number(range[2]);
        for (let i = Math.min(a, b); i <= Math.max(a, b) && out.length < 40; i++) out.push(i - 1);
      } else if (/^\d+$/.test(p)) {
        out.push(Number(p) - 1);
      }
    }
    const lineCount = String(this.state.code || '').split('\n').length;
    const valid = out.filter((n) => n >= 0 && n < lineCount);
    return valid.length ? valid : null;
  }

  /** Réponse scriptée d'origine de la maquette — sert de repli hors-ligne. */
  mentorScriptedReply() {
    const { obj } = this.currentCtx();
    return "Bonne question — je garde votre écran sous les yeux (étape « " + obj.title + " »). Sélectionnez la ligne concernée dans l'éditeur puis cliquez « Voir le flux » : je vous la désigne et j'explique au fur et à mesure.";
  }

  /** Ouvre une bulle mentor « en cours de frappe » et renvoie son updater. */
  mentorThinkStart() {
    const id = 'live-' + (this._liveSeq = (this._liveSeq || 0) + 1);
    this.setState((s) => ({ thread: [...s.thread, { role: 'bot', text: '…', liveId: id }] }));
    return (text, done, ctx) => {
      this.setState((s) => {
        const thread = s.thread.map((m) =>
          m.liveId === id
            ? Object.assign({}, m, { text: text || '…', ctx: ctx || m.ctx, liveId: done ? undefined : id })
            : m
        );
        return { thread };
      });
      this.pinTerminal && this.pinTerminal();
    };
  }

  /** Question libre → mentor Gemini (streaming), avec contexte d'interface.
   *  opts.noHighlight : ignorer un éventuel marqueur LIGNES (ex. Bac d'essai,
   *  dont le code n'est pas celui de l'éditeur principal). */
  async mentorAsk(q, opts) {
    const s = this.state;
    const ctx = this.currentCtx();
    const turn = s.thread.filter((m) => m.role === 'user').length;
    const update = this.mentorThinkStart();
    const question =
      'Contexte interface : fichier ' + s.activeFile +
      ', étape ' + (ctx.objIdx + 1) + '/' + ctx.milestones.length +
      ' « ' + ctx.obj.title + ' » (consigne : ' + ctx.obj.instruction + ').\n' +
      "Question de l'élève : " + q;
    try {
      const res = await this.apiFetch('/api/gemini/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: s.files[s.activeFile] != null ? s.files[s.activeFile] : s.code,
          level: Number(this.props.helpLevel || 3),
          concept: 'Chat mentor — ' + ctx.obj.title,
          userQuestion: question,
          conversationTurn: turn,
          // Langue de l'interface : sans elle le serveur retombe sur le
          // français et le mentor répond en décalé avec le reste de l'app.
          lang: s.lang || 'fr',
          stream: true,
        }),
      });
      if (res.status === 402) {
        const data = await res.json().catch(() => null);
        // Le serveur ne parle que français ; le message affiché suit la langue
        // de l'interface, et retombe sur le texte serveur si la clé manque.
        const invite = !this._fbUser;
        const msg = this.tUi(invite ? 'quotaInvite' : 'quotaCompte')
          || (data && data.error) || 'Plus de coups de main disponibles.';
        update(msg, true, this.tUi('quotaTitre') || 'Coups de main épuisés');
        // Un invité ne PEUT pas acheter : /api/billing/checkout lui répond 401.
        // Lui ouvrir la fenêtre des tarifs était une impasse ; on lui ouvre la
        // création de compte, qui est la seule suite possible pour lui.
        this.setState(invite ? { authOpen: true, authError: '' } : { billingOpen: true });
        return;
      }
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const source = res.headers.get('x-mentor-source') || '';
      const srcCtx = source === 'offline' || source === 'fallback' ? 'Mode hors-ligne — réponse locale' : undefined;
      const type = res.headers.get('content-type') || '';
      if (type.indexOf('application/json') >= 0) {
        const data = await res.json();
        update(this.mdLight(data.text || data.error || ''), true, srcCtx);
        return;
      }
      const reader = res.body && res.body.getReader ? res.body.getReader() : null;
      if (!reader) { update(this.mdLight(await res.text()), true, srcCtx); return; }
      const decoder = new TextDecoder();
      let full = '';
      for (;;) {
        const r = await reader.read();
        if (r.done) break;
        full += decoder.decode(r.value, { stream: true });
        update(this.mdLight(full), false, srcCtx);
      }
      full += decoder.decode();
      update(this.mdLight(full) || this.mentorScriptedReply(), true, srcCtx);
      if (!(opts && opts.noHighlight)) this.mentorApplyLines(full);
    } catch (err) {
      update(this.mentorScriptedReply(), true, 'Mode hors-ligne — réponse locale');
    }
  }

  /** Applique le surlignage demandé par le mentor : sélection + défilement. */
  mentorApplyLines(fullText) {
    const lines = this.mentorParseLines(fullText);
    if (!lines) return;
    this.setState({ view: 'ide', sel: lines });
    this.later(() => { try { this.ensureVisible(lines[0], 0, 60); } catch (e) {} }, 120);
  }

/* ── Vague 2 : compte, crédits, progression, feedback ─────────────────────── */

  /** fetch avec jeton Firebase (si connecté) + synchronisation du solde. */
  async apiFetch(path, init) {
    const headers = Object.assign({}, (init && init.headers) || {});
    if (this._fbUser) {
      try { headers.Authorization = 'Bearer ' + (await this._fbUser.getIdToken()); } catch (e) {}
    }
    const res = await fetch(this.apiUrl(path), Object.assign({}, init, { headers }));
    const bal = res.headers.get('x-credits-balance');
    if (bal != null && bal !== '' && !isNaN(Number(bal))) this.setState({ balance: Number(bal) });
    return res;
  }

  /** Charge le SDK Firebase Auth à la demande (window.__FB_CONFIG requis). */
  async fbAuth() {
    if (!window.__FB_CONFIG) return null;
    if (this._fbAuthApi) return this._fbAuthApi;
    const base = 'https://www.gstatic.com/firebasejs/11.6.0/';
    const appMod = await import(base + 'firebase-app.js');
    const authMod = await import(base + 'firebase-auth.js');
    const app = appMod.getApps().length ? appMod.getApps()[0] : appMod.initializeApp(window.__FB_CONFIG);
    this._fbAuthApi = { auth: authMod.getAuth(app), m: authMod };
    return this._fbAuthApi;
  }

  /** Affiche une erreur DANS la modale (via authSheetHint patché). */
  authFail(msg) { this.setState({ authError: msg }); }

  /** Suite commune après authentification réussie. */
  authSuccess(cred, welcome) {
    this._fbUser = cred.user;
    this.setState({
      user: cred.user.email || this.state.authEmail,
      authPass: '',
      authOpen: false,
      authError: '',
    });
    this.accountRefresh();
    this.progressPull();
    this.say(welcome, 'bot', 'Compte');
  }

  /** « Se connecter » : connexion UNIQUEMENT — ne crée jamais de compte.
   *  Une faute de frappe dans l'email ne doit pas ouvrir un compte fantôme ;
   *  la création passe par le bouton « Créer un compte » (authCreate).
   *  Sans config Firebase : comportement maquette d'origine (compte factice). */
  async authSubmit() {
    const s = this.state;
    const email = (s.authEmail || '').trim();
    if (!email.includes('@')) return;
    if (!window.__FB_CONFIG) { this.setState({ user: email, authPass: '', authError: '' }); return; }
    try {
      const fb = await this.fbAuth();
      const cred = await fb.m.signInWithEmailAndPassword(fb.auth, email, s.authPass);
      this.authSuccess(cred, 'Compte connecté — votre progression est maintenant sauvegardée.');
    } catch (err) {
      const code = (err && err.code) || '';
      // invalid-credential couvre aussi « mot de passe erroné » dans les SDK
      // récents (protection anti-énumération) : impossible de distinguer.
      const msg =
        code === 'auth/invalid-credential' || code === 'auth/user-not-found' || code === 'auth/wrong-password'
          ? 'E-mail ou mot de passe incorrect. Premier passage ici ? Cliquez « Créer un compte ».'
          : code === 'auth/invalid-email' ? 'Adresse e-mail invalide.'
          : code === 'auth/too-many-requests' ? 'Trop de tentatives — patientez quelques minutes.'
          : 'Connexion impossible (' + (code || 'erreur réseau') + '). Réessayez.';
      this.authFail(msg);
    }
  }

  /** « Créer un compte » : création EXPLICITE uniquement. */
  async authCreate() {
    const s = this.state;
    const email = (s.authEmail || '').trim();
    if (!email.includes('@')) { this.authFail('Entrez une adresse e-mail valide.'); return; }
    if ((s.authPass || '').length < 6) { this.authFail('Mot de passe : 6 caractères minimum.'); return; }
    if (!window.__FB_CONFIG) { this.setState({ user: email, authPass: '', authError: '' }); return; }
    try {
      const fb = await this.fbAuth();
      const cred = await fb.m.createUserWithEmailAndPassword(fb.auth, email, s.authPass);
      this.authSuccess(cred, 'Compte créé — bienvenue ! Votre progression est maintenant sauvegardée.');
    } catch (err) {
      const code = (err && err.code) || '';
      const msg =
        code === 'auth/email-already-in-use' ? 'Ce compte existe déjà — utilisez « Se connecter ».'
        : code === 'auth/weak-password' ? 'Mot de passe : 6 caractères minimum.'
        : code === 'auth/invalid-email' ? 'Adresse e-mail invalide.'
        : 'Création impossible (' + (code || 'erreur réseau') + '). Réessayez.';
      this.authFail(msg);
    }
  }

  authSignOut() {
    if (this._fbAuthApi) { try { this._fbAuthApi.m.signOut(this._fbAuthApi.auth); } catch (e) {} }
    this._fbUser = null;
    this.setState({ user: null });
  }

  /** Au chargement : retour de paiement éventuel + reprise de session Firebase. */
  accountBoot() {
    this.billingReturn();
    // Invité compris. /api/me répond désormais aux visiteurs sans compte, et
    // c'est la SEULE façon d'afficher un solde vrai avant la première question :
    // sans cet appel le badge gardait la valeur de maquette du design (27).
    this.accountRefresh();
    if (!window.__FB_CONFIG) return;
    this.fbAuth().then((fb) => {
      fb.m.onAuthStateChanged(fb.auth, (u) => {
        this._fbUser = u || null;
        if (u) {
          this.setState({ user: u.email || 'compte' });
          this.accountRefresh();
          this.progressPull();
        }
      });
    }).catch(function () {});
  }

  accountRefresh() {
    this.apiFetch('/api/me').then(async (r) => {
      if (!r.ok) {
        // Serveur incapable de servir le compte (ADC/Firestore hors service) :
        // on l'AFFICHE au lieu de promettre une synchro qui n'a pas lieu.
        if (r.status >= 500) {
          this.setState({ syncOff: true });
          // Message réservé aux comptes : un invité n'attend aucune synchro,
          // lui parler de sauvegarde serveur ne ferait que l'inquiéter.
          if (this._fbUser && !this._saidSyncOff) {
            this._saidSyncOff = true;
            this.say(this.tUi('accountLocal'), 'bot', 'Compte');
          }
        }
        return;
      }
      this.setState({ syncOff: false });
      const d = await r.json().catch(() => null);
      if (d && typeof d.balance === 'number') this.setState({ balance: d.balance });
      // Invité : on retient la limite du JOUR pour que le portefeuille cesse
      // d'annoncer un quota mensuel qui ne le concerne pas.
      if (d && d.guest) this.setState({ guestDaily: Number(d.dailyLimit) || 5 });
      // Compte : la limite du jour vient aussi du serveur, pour que le
      // portefeuille n'ait aucune constante recopiée à maintenir.
      if (d && !d.guest) this.setState({ plan: d.plan || 'free', dailyLimit: Number(d.dailyLimit) || 10 });
      // Prime d'inscription : le serveur ne la renvoie qu'au tour où il la
      // verse. On l'annonce, sinon un crédit tombe en silence et n'encourage
      // rien.
      if (d && d.justAwarded) {
        this.say(this.tUiN('primeInscription', d.justAwarded), 'bot', this.tUi('monCompte'));
      }
    }).catch(function () {});
  }

  /* ── Progression ── */
  collectProgress() {
    const s = this.state;
    return {
      objIndex: s.objIndex, doneIds: s.doneIds, doneAssisted: s.doneAssisted,
      persoDone: s.persoDone, persoObjIndex: s.persoObjIndex,
      module: s.module, branch: s.branch, algoSolved: s.algoSolved,
      wsMode: s.wsMode, lang: s.lang, theme: s.theme,
    };
  }

  applyProgress(p) {
    if (!p || typeof p !== 'object') return;
    const allow = ['objIndex', 'doneIds', 'doneAssisted', 'persoDone', 'persoObjIndex', 'module', 'branch', 'algoSolved', 'wsMode', 'lang', 'theme'];
    const patch = {};
    for (const k of allow) if (p[k] != null) patch[k] = p[k];
    if (Object.keys(patch).length) this.setState(patch);
  }

  progressPull() {
    this.apiFetch('/api/progress').then(async (r) => {
      if (!r.ok) return;
      const d = await r.json().catch(() => null);
      if (d) this.applyProgress(d.progress);
    }).catch(function () {});
  }

  /** Branché sur componentDidUpdate : sauvegarde débouncée (4 s) des jalons.
   *
   *  Le runtime du design appelle `componentDidUpdate(prevProps)` avec UN SEUL
   *  argument (design/v3/support.js:1013). On recevait donc toujours
   *  `prevState === undefined`, la garde sortait à chaque fois, et AUCUNE
   *  progression n'a jamais été envoyée — le minuteur n'était même pas posé.
   *  On compare désormais à un instantané gardé sur l'instance, sans dépendre
   *  de la signature du runtime. */
  progressAutoSave() {
    if (!this._fbUser) return;
    const keys = ['objIndex', 'doneIds', 'doneAssisted', 'persoDone', 'persoObjIndex', 'module', 'branch', 'algoSolved', 'wsMode', 'lang', 'theme'];
    // Sérialisé : doneIds & co sont des tableaux, une comparaison de
    // références les aurait ratés même en passant par prevState.
    const empreinte = JSON.stringify(keys.map((k) => this.state[k]));
    if (this._progressEmpreinte === undefined) { this._progressEmpreinte = empreinte; return; }
    if (this._progressEmpreinte === empreinte) return;
    this._progressEmpreinte = empreinte;
    clearTimeout(this._progressTimer);
    this._progressTimer = setTimeout(() => {
      this.apiFetch('/api/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ progress: this.collectProgress() }),
      }).then(async (r) => {
        // Prime du premier jalon franchi SEUL. Le serveur ne la renvoie qu'au
        // tour où il la verse ; les sauvegardes suivantes rendent 0.
        if (!r || !r.ok) return;
        const d = await r.json().catch(() => null);
        if (d && d.awarded) {
          this.say(this.tUiN('primeJalon', d.awarded), 'bot', this.tUi('monCompte'));
          this.accountRefresh();
        }
      }).catch(function () {});
    }, 4000);
  }

  /* ── Feedback réel (modéré côté serveur, crédits plafonnés) ── */
  feedbackSubmit() {
    const s = this.state;
    const text = (s.fbText || '').trim();
    if (!text) return;
    const context = 'Fichier ' + s.activeFile + ' — vue ' + s.view + ' — étape ' + (s.objIndex + 1);
    this.setState({ fbSent: true, fbText: '' }); // le template affiche son merci
    this.apiFetch('/api/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: s.fbKind, text, context }),
    }).then(async (r) => {
      const d = await r.json().catch(() => null);
      if (d && d.stored) {
        // Toujours relayer la phrase du serveur (merci simple, plafond atteint,
        // crédits indisponibles…) — c'est elle qui porte le contexte.
        if (d.message) this.say(d.message, 'bot', 'Feedback');
        if (d.awarded > 0) this.accountRefresh();
      } else {
        this.say("Votre retour n'a pas pu être envoyé (serveur indisponible) — réessayez plus tard.", 'bot', 'Feedback');
      }
    }).catch(() => {
      this.say("Votre retour n'a pas pu être envoyé (hors ligne).", 'bot', 'Feedback');
    });
  }

  /* ── Bac d'essai : « Demander au mentor » ───────────────────────────────
   * Le bac promettait « Fermez le bac et demandez au mentor, il voit votre
   * essai » — voici le geste : fermeture + question contextuelle avec le code
   * du bac et sa sortie. Pas de surlignage (le code du bac n'est pas main.py).
   */
  playAskMentor() {
    const s = this.state;
    const code = String(s.playCode || '').trim();
    const outs = (s.playOut || []).map((o) => (o && o.text) || '').filter(Boolean).join('\n');
    this.setState({ playOpen: false });
    this.say('Je bloque dans le Bac d’essai « ' + (s.playTitle || 'essai') + ' » — peux-tu m’aider ?', 'user');
    const q =
      'CONTEXTE : l’élève travaille dans le « Bac d’essai » de la fiche « ' + (s.playTitle || '') + ' » — un mini-éditeur jetable, distinct de main.py.\n' +
      'Son code d’essai :\n```python\n' + (code || '# (vide)') + '\n```\n' +
      (outs ? 'Dernière sortie du terminal simulé :\n' + outs + '\n' : '') +
      'Les défis du bac : 1) modifier une valeur et prédire la sortie avant de relancer ; 2) provoquer volontairement une erreur, lire sa dernière ligne, la corriger.\n' +
      'Aide-le à comprendre et à avancer PAS À PAS sans faire les défis à sa place. IMPORTANT : ne cite pas de numéros de lignes de main.py et ne termine pas par un marqueur LIGNES — ce code n’est pas dans l’éditeur principal.';
    this.mentorAsk(q, { noHighlight: true });
  }

  /* ── i18n : sert le catalogue FR/EN/ES aux interpolations {{ i_* }} ──────
   * Catalogue injecté par build-v3 (window.__I18N). Repli : français.
   * Mémoïsé par langue — renderVals tourne à chaque frappe. */
  i18nVals() {
    const lang = this.state.lang || 'fr';
    if (this._i18nLang === lang && this._i18nCache) return this._i18nCache;
    const out = {};
    for (const e of window.__I18N || []) {
      out[e.k] = (lang === 'en' && e.en) || (lang === 'es' && e.es) || e.fr;
    }
    this.applyContentI18n(lang);
    this._i18nLang = lang;
    this._i18nCache = out;
    return out;
  }

  /* ── Exécution Python réelle ─────────────────────────────────────────────
   * La maquette affichait une sortie CODÉE EN DUR : quel que soit le code
   * écrit, le terminal répondait toujours « Bonjour, Développeur ! ». Un
   * exercice ne pouvait donc rien démontrer, et l'élève ne voyait jamais le
   * résultat de son propre travail — ni ses erreurs.
   *
   * On branche Pyodide (CPython compilé en WebAssembly), même moteur que
   * l'ancienne interface (src/lib/pythonRuntime.ts). Chargement paresseux au
   * premier Run. Si le moteur ne peut pas être chargé, on le DIT — jamais de
   * fausse réussite : c'est ce qui érode la confiance d'un débutant.
   * ──────────────────────────────────────────────────────────────────────── */
  pyLoad() {
    if (this._pyPromise) return this._pyPromise;
    const base = 'https://cdn.jsdelivr.net/pyodide/v0.27.2/full/';
    this._pyPromise = new Promise((resolve, reject) => {
      if (window.loadPyodide) return resolve(window.loadPyodide({ indexURL: base }));
      const s = document.createElement('script');
      s.src = base + 'pyodide.js';
      s.onload = () => {
        if (!window.loadPyodide) return reject(new Error('pyodide.js chargé mais loadPyodide absent'));
        resolve(window.loadPyodide({ indexURL: base }));
      };
      s.onerror = () => reject(new Error('téléchargement du moteur impossible'));
      document.head.appendChild(s);
    }).then((py) => {
      this._py = py;
      return py;
    }).catch((err) => {
      this._pyPromise = null; // re-tentable : la connexion peut revenir
      throw err;
    });
    return this._pyPromise;
  }

  pushOut(entries) {
    this.setState(
      (p) => ({ outputs: [...p.outputs, ...entries] }),
      () => this.pinTerminal && this.pinTerminal()
    );
  }

  async runPythonReal() {
    // Verrou : Pyodide est une instance UNIQUE et partagée. Deux exécutions
    // qui se chevauchent réécrivent les capteurs de sortie l'une de l'autre
    // (les lignes du premier run atterrissent dans le second) et se marchent
    // dessus dans l'interpréteur. Un double-clic sur Run suffisait.
    if (this._pyEnCours) {
      this.pushOut([{ id: 'b' + (this._pySeq = (this._pySeq || 0) + 1), kind: 'stderr', text: this.tUi('pyBusy') }]);
      return;
    }
    this._pyEnCours = true;
    try {
      await this.runPythonInterne();
    } finally {
      this._pyEnCours = false;
    }
  }

  async runPythonInterne() {
    const s = this.state;
    const fichier = s.activeFile;
    // `s.code` est le tampon vivant de l'éditeur — c'est lui que le design
    // utilise pour vérifier les exercices. `s.files[...]` n'est resynchronisé
    // qu'au changement de fichier : on y lisait une version périmée, donc on
    // exécutait l'ancien code.
    const code = s.code;
    // Compteur plutôt que Date.now() : deux exécutions dans la même
    // milliseconde produiraient des identifiants en double, et React ne sait
    // plus réconcilier la liste.
    const tag = 'r' + (this._pySeq = (this._pySeq || 0) + 1);
    this.pushOut([{ id: 'c' + tag, kind: 'command', text: 'python ' + fichier }]);

    let py;
    try {
      if (!this._py) this.pushOut([{ id: 'l' + tag, kind: 'stdout', text: this.tUi('pyLoading') }]);
      py = await this.pyLoad();
    } catch (err) {
      this.pushOut([{ id: 'e' + tag, kind: 'stderr', text: this.tUi('pyUnavailable') }]);
      return;
    }

    const lignes = [];
    try {
      py.setStdout({ batched: (t) => lignes.push({ kind: 'stdout', text: t }) });
      py.setStderr({ batched: (t) => lignes.push({ kind: 'stderr', text: t }) });
      await py.runPythonAsync(code);
    } catch (err) {
      // Traceback Python : on garde les dernières lignes, les plus utiles —
      // c'est là que se trouve le type d'erreur et le message.
      const brut = String((err && err.message) || err);
      const utiles = brut.split('\n').filter((l) => l.trim()).slice(-3);
      lignes.push(...utiles.map((text) => ({ kind: 'stderr', text })));
    }
    if (!lignes.length) lignes.push({ kind: 'stdout', text: this.tUi('pyNoOutput') });
    this.pushOut(lignes.map((l, i) => ({ id: 'o' + tag + '-' + i, kind: l.kind, text: l.text })));
  }

  /* ── Modale Formules ─────────────────────────────────────────────────────
   * Les trois formules étaient construites en dur, en français, dans
   * renderVals. Résultat en anglais : un titre traduit au-dessus d'un corps
   * entièrement français. Une modale mi-traduite est pire qu'une modale non
   * traduite — le débutant croit que le site est cassé, et c'est l'écran de
   * conversion.
   *
   * Le barème de crédits est aussi rendu visible ici : il existait côté
   * serveur (+3 retour utile, +10 bug reproductible, 30/mois maximum) sans que
   * rien ne le dise à l'élève. On l'annonce, sans y toucher.
   * ──────────────────────────────────────────────────────────────────────── */
  tPlans(planActuel) {
    const lang = (this.state && this.state.lang) || 'fr';
    const T = {
      fr: {
        free: { name: 'Découverte', price: 'Gratuit', per: 'pour toujours', qty: '10 coups de main par jour',
          lines: ['Éditeur, terminal et jalons sans aucune limite', 'Les 23 modules ouverts, aucun verrou', 'Le compteur se recharge chaque matin', '+20 à la création du compte, +5 au premier jalon réussi seul', 'Un retour utile rapporte 3 coups de main, un bug reproductible 10'],
          cta: 'Revenir à Découverte' },
        sub: { name: 'Abonnement', price: '5,99 €', per: 'par mois, résiliable à tout moment', qty: 'Le mentor sans compteur',
          lines: ['Tout Découverte, sans jamais compter ses questions', 'Plafond technique 1 500 par mois — hors de portée d’un usage normal', "Le solde non utilisé s'accumule, sans expirer", 'Mise en pause automatique après un mois sans usage'],
          cta: 'Choisir l’abonnement' },
        payg: { name: 'À l’usage', price: '5 €', per: 'une fois, sans prélèvement', qty: '300 coups de main',
          lines: ['Aucun engagement, aucune carte enregistrée', "Les coups de main n'expirent jamais", 'Rechargeable quand vous voulez'],
          cta: 'Prendre un pack' },
        vôtre: 'Votre formule',
      },
      en: {
        free: { name: 'Discovery', price: 'Free', per: 'forever', qty: '10 helping hands a day',
          lines: ['Editor, terminal and milestones with no limit', 'All 23 modules open, nothing locked', 'The counter refills every morning', '+20 when you create your account, +5 on your first milestone solved alone', 'A useful report earns 3 helping hands, a reproducible bug 10'],
          cta: 'Back to Discovery' },
        sub: { name: 'Subscription', price: '€5.99', per: 'per month, cancel any time', qty: 'The mentor, uncounted',
          lines: ['Everything in Discovery, without ever counting your questions', 'Technical ceiling 1,500 a month — out of reach of normal use', 'Unused balance carries over and never expires', 'Pauses itself automatically after a month without use'],
          cta: 'Choose the subscription' },
        payg: { name: 'Pay as you go', price: '€5', per: 'once, no recurring charge', qty: '300 helping hands',
          lines: ['No commitment, no card stored', 'Helping hands never expire', 'Top up whenever you want'],
          cta: 'Get a pack' },
        vôtre: 'Your plan',
      },
      es: {
        free: { name: 'Descubrimiento', price: 'Gratis', per: 'para siempre', qty: '10 ayudas al día',
          lines: ['Editor, terminal y jalones sin ningún límite', 'Los 23 módulos abiertos, nada bloqueado', 'El contador se recarga cada mañana', '+20 al crear la cuenta, +5 al primer jalón superado en solitario', 'Un comentario útil da 3 ayudas; un fallo reproducible, 10'],
          cta: 'Volver a Descubrimiento' },
        sub: { name: 'Suscripción', price: '5,99 €', per: 'al mes, cancelable cuando quieras', qty: 'El mentor sin contador',
          lines: ['Todo Descubrimiento, sin contar nunca tus preguntas', 'Tope técnico de 1500 al mes: fuera del alcance de un uso normal', 'El saldo no usado se acumula y no caduca', 'Se pausa sola tras un mes sin uso'],
          cta: 'Elegir la suscripción' },
        payg: { name: 'De uso puntual', price: '5 €', per: 'una vez, sin cargo recurrente', qty: '300 ayudas',
          lines: ['Sin compromiso, sin tarjeta guardada', 'Las ayudas no caducan nunca', 'Recargable cuando quieras'],
          cta: 'Comprar un paquete' },
        vôtre: 'Tu plan',
      },
    };
    const t = T[lang] || T.fr;
    return ['free', 'sub', 'payg'].map((id) => ({
      id,
      name: t[id].name,
      price: t[id].price,
      per: t[id].per,
      qty: t[id].qty,
      lines: t[id].lines,
      cta: planActuel === id ? t['vôtre'] : t[id].cta,
    }));
  }

  /** Libellé AFFICHÉ d'une catégorie de fiche. La valeur stockée (`cat`) reste
   *  française : c'est la clé de regroupement des thèmes, elle ne doit jamais
   *  être traduite. Seul ce libellé l'est, au moment du rendu. */
  libelleCategorie(cat) {
    const lang = (this.state && this.state.lang) || 'fr';
    if (lang === 'fr') return cat;
    const table = ((window.__CONTENT_I18N || {}).cats || {})[lang];
    return table && table[cat] != null ? table[cat] : cat;
  }

  /** Panneau « les mots de l'étape ». Même règle que les catégories : le mot
   *  français est la CLÉ (OBJ_WORDS et WORD_EXTRA s'y réfèrent), seul
   *  l'affichage est traduit. Les mots qui viennent d'une fiche du Lexique
   *  (`f-string`, `Variables`…) sont déjà traduits par applyContentI18n :
   *  cette table ne couvre que ceux définis dans WORD_EXTRA. */
  motEtape(cle) {
    const lang = (this.state && this.state.lang) || 'fr';
    if (lang === 'fr') return null;
    const table = ((window.__CONTENT_I18N || {}).mots || {})[lang];
    return (table && table[cle]) || null;
  }

  /** Titre affiché d'un mot de l'étape. */
  libelleMot(cle) {
    const t = this.motEtape(cle);
    return t && t.l ? t.l : cle;
  }

  /** Définition d'un mot de l'étape, quand elle ne vient pas d'une fiche. */
  descMot(cle, secours) {
    const t = this.motEtape(cle);
    return t && t.d ? t.d : (secours || '');
  }

  /* Le repère visuel d'une catégorie : teinte et pictogramme. Sans lui, toutes
     les fiches se ressemblent et la grille devient illisible. */
  repereCategorie(cat) {
    const T = {
      'Bases': { c: 'var(--app-accent)', i: 'foundation' },
      'Structures': { c: 'var(--acc-violet)', i: 'data_object' },
      'Fonctions': { c: 'var(--acc-orange)', i: 'function' },
      'Contrôle': { c: 'var(--acc-teal)', i: 'alt_route' },
      'Jargon': { c: 'var(--app-success)', i: 'menu_book' },
      'Erreurs': { c: 'var(--app-danger)', i: 'error' },
    };
    return T[cat] || { c: 'var(--app-accent)', i: 'article' };
  }

  /* Une fiche du Lexique dans la langue courante. Sans traduction disponible,
     on rend la fiche française telle quelle plutôt qu'un trou. */
  ficheTraduite(c) {
    const lang = this.state && this.state.lang;
    if (!lang || lang === 'fr') return c;
    const t = ((FICHE_TR[lang] || {})[c.id]) || null;
    if (!t) return c;
    const quiz = c.quiz && t.quiz
      ? { ...c.quiz, q: t.quiz.q || c.quiz.q, opts: t.quiz.opts || c.quiz.opts, why: t.quiz.why || c.quiz.why }
      : c.quiz;
    return { ...c, title: t.title || c.title, desc: t.desc || c.desc, code: t.code || c.code, quiz };
  }

  /* ── Fil conversationnel sur téléphone ───────────────────────────────────
   * Sur 390 px, l'atelier complet ne tient pas : on rétrécit un IDE au lieu
   * d'offrir une prise. Le fil, lui, est nativement vertical — et il porte
   * déjà les actions (offerHelp pose des messages à boutons depuis le début).
   * Le fil devient donc la surface principale, l'éditeur le volet qu'on ouvre.
   *
   * RÈGLE : le modèle n'est JAMAIS le passage obligé de la progression.
   * L'ouverture énumère les jalons DEPUIS LES DONNÉES. Le mentor peut être
   * muet — quota épuisé, ou copie autonome sans /api — et la leçon doit rester
   * praticable. Le modèle enrichit le fil ; il ne le conditionne pas.
   * ──────────────────────────────────────────────────────────────────────── */
  titreJalon(j) {
    const lang = (this.state && this.state.lang) || 'fr';
    return (((typeof OBJ_I18N !== 'undefined' && OBJ_I18N[lang]) || {})[j.id] || {}).t || j.title;
  }

  /* Ce qu'il y a à faire dans cette leçon, posé une seule fois à l'entrée.
     La garde évite qu'un pivot d'écran ou un re-rendu ne réempile le message. */
  ouvrirFilLecon() {
    if (this._filOuvert) return;
    let ctx = null;
    try { ctx = this.currentCtx(); } catch (e) { return; }
    if (!ctx || !ctx.milestones || !ctx.milestones.length) return;
    this._filOuvert = true;
    const { milestones, objIdx } = ctx;
    const lignes = milestones.map((j, i) =>
      (i < objIdx ? '✓ ' : (i === objIdx ? '▸ ' : '· ')) + this.titreJalon(j)
    );
    const text = this.tUi('filOuverture').replace('{n}', String(milestones.length))
      + '\n\n' + lignes.join('\n');
    this.setState(
      (s) => ({ thread: [...s.thread, { role: 'bot', text, actions: true }] }),
      () => { if (!this.poserExoTrous()) this.calerFilEnBas(); }
    );
  }

  /* Le fil se cale sur son dernier message. Sans cela, l'ouverture s'empile
     SOUS le message d'accueil et la rangée d'actions tombe hors du pli : sur
     390 px le fil montre 174 px pour 333 px de contenu, donc « Explique »,
     « Solution » et « Vérifier » — la commande principale du mode
     conversationnel — sont invisibles à l'arrivée.
     Le conteneur qui défile n'a pas d'attribut stable dans l'export
     (data-dc-tpl est un index généré : il bouge au moindre changement de
     gabarit). On le retrouve donc en remontant depuis la rangée d'actions,
     qui, elle, porte notre marqueur. */
  /* Le conteneur qui défile, retrouvé depuis un élément qu'il contient.
     Il porte data-fil, mais on remonte quand même : c'est vrai aussi des
     messages posés avant que la greffe du marqueur n'existe. */
  filDefilant(depuis) {
    if (!depuis) return null;
    /* Le marqueur d'abord. Chercher « le premier ancêtre qui défile » se trompe
       de cible dès qu'un enfant défile lui aussi : le bloc de code porte
       overflow-x:auto pour ses longues lignes, et CSS fait alors passer son
       overflow-y de `visible` à `auto`. Le bloc se désignait donc lui-même, et
       on calait un conteneur qui n'a rien à faire défiler verticalement. */
    if (depuis.closest) {
      const marque = depuis.closest('[data-fil]');
      if (marque) return marque;
    }
    for (let n = depuis; n && n !== document.body; n = n.parentElement) {
      const flot = window.getComputedStyle(n).overflowY;
      if (flot === 'auto' || flot === 'scroll') return n;
    }
    return null;
  }

  /* L'exercice à trous ne se cale PAS en bas : le fil finirait sur les boutons
     et les champs à remplir seraient hors champ au-dessus. On amène le début du
     bloc en haut de la zone visible — la consigne d'abord, puis le premier trou. */
  calerFilSurExo() {
    const geste = () => {
      const bloc = document.querySelector('[data-trous-bloc]');
      if (!bloc) return;
      const fil = this.filDefilant(bloc);
      if (!fil) return;
      const message = bloc.parentElement || bloc;
      const r = message.getBoundingClientRect();
      const c = fil.getBoundingClientRect();
      fil.scrollTop = Math.max(0, fil.scrollTop + (r.top - c.top) - 8);
    };
    /* DEUX rAF, pas un. Le rappel de setState court avant que le bloc fraîchement
       rendu ne soit mis en page : au premier passage `[data-trous-bloc]` est
       encore absent, la fonction sort, et le fil reste en haut — mesuré,
       scrollTop à 0 au lieu de 341. La seconde trame voit la mise en page faite. */
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => requestAnimationFrame(geste));
    else geste();
  }

  calerFilEnBas() {
    const geste = () => {
      const rangee = document.querySelector('[data-fil-actions]');
      const n = this.filDefilant(rangee);
      if (n && n.scrollHeight > n.clientHeight) n.scrollTop = n.scrollHeight;
    };
    // Le rappel de setState court avant que la mise en page ne soit calculée :
    // scrollHeight y vaudrait encore l'ancienne valeur.
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(geste);
    else geste();
  }

  /* ── Texte à trou dans le fil ─────────────────────────────────────────────
   * Taper du Python au doigt est le vrai obstacle du mobile — pas la place.
   * Le trou fait écrire LE JETON QUI COMPTE au lieu de la ligne entière : on
   * garde l'acte d'écrire, on retire la corvée de saisie.
   *
   * Les champs ne sont PAS liés à l'état, et c'est délibéré. Le fil vit dans
   * state.thread : un setState par frappe le re-rendrait en entier et le focus
   * sauterait — startRename doit déjà le remettre à la main pour UN champ
   * (this.setState(..., () => i.focus())). Avec quatre trous il faudrait
   * restaurer focus ET position du curseur à chaque caractère. On laisse donc
   * le DOM porter le texte et on ne lit qu'au moment du « Vérifier ».
   *
   * L'exercice est DÉRIVÉ de START_CODE, pas recopié : si le code de départ
   * change, les trous suivent au lieu de désigner des lignes disparues.
   * ──────────────────────────────────────────────────────────────────────── */
  motsATrouer() {
    /* Les quatre mots-clés qu'un débutant doit s'approprier en premier. `f`
       porte une parenthèse fermante en aval : on l'ancre sur le guillemet qui
       suit, sinon la lettre f de n'importe quel mot ferait l'affaire. */
    return [
      { mot: 'def', re: /\bdef\b/ },
      { mot: 'f', re: /\bf(?=")/ },
      { mot: 'print', re: /\bprint\b/ },
      { mot: 'return', re: /\breturn\b/ },
    ];
  }

  construireExoTrous() {
    const source = String(typeof START_CODE === 'string' ? START_CODE : '').split('\n');
    const cibles = this.motsATrouer();
    const reponses = [];
    /* Le NUMÉRO DE LIGNE de chaque trou, indexé comme les réponses. Sans lui on
       annonce « ligne 3 » pour le troisième trou alors qu'il est ligne 5 — et
       la ligne 3 désignée n'a même pas de champ. */
    const lignesTrous = [];
    const lignes = [];
    let prochaine = 0;
    source.forEach((texte, i) => {
      const segments = [];
      let reste = texte;
      /* Un seul trou par ligne : deux champs sur la même ligne à 390 px se
         chevauchent, et la ligne devient illisible. */
      const cible = cibles[prochaine];
      const m = cible ? reste.match(cible.re) : null;
      if (m) {
        const coupe = reste.indexOf(m[0]);
        if (coupe > 0) segments.push({ texte: reste.slice(0, coupe), estTexte: true });
        segments.push({ estTrou: true, idx: prochaine, taille: Math.max(4, cible.mot.length + 2) });
        reponses.push(cible.mot);
        lignesTrous.push(i + 1);
        prochaine += 1;
        reste = reste.slice(coupe + m[0].length);
      }
      if (reste.length || !segments.length) segments.push({ texte: reste, estTexte: true });
      lignes.push({ no: String(i + 1), segments });
    });
    return { lignes, reponses, lignesTrous };
  }

  /* Pose l'exercice dans le fil. Un seul à la fois : le poser deux fois
     laisserait deux jeux de champs portant les mêmes index. */
  /* Rend `true` si un exercice a été posé. L'appelant s'en sert pour NE PAS
     caler le fil en bas : les deux calages se disputeraient le même conteneur,
     et celui de l'ouverture gagnait — l'élève atterrissait sur les boutons,
     les champs à remplir hors champ au-dessus. Mesuré : scrollTop à 708 au lieu
     de 341. On supprime la course au lieu de la temporiser. */
  poserExoTrous() {
    if (this.state.exoTrous && this.state.exoTrous.pose) return false;
    /* L'exercice RECONSTRUIT le fichier de départ : le proposer à quelqu'un qui
       a déjà écrit dedans effacerait son travail à la validation. On ne le pose
       donc que sur un fichier intact. */
    const s = this.state;
    if (typeof START_CODE !== 'string') return false;
    if (String(s.code || '').trim() !== START_CODE.trim()) return false;
    const exo = this.construireExoTrous();
    if (!exo.reponses.length) return false;
    this.setState(
      (s) => ({
        exoTrous: { pose: true, valide: false, reponses: exo.reponses, lignesTrous: exo.lignesTrous, lignes: exo.lignes, faux: [] },
        thread: [...s.thread, { role: 'bot', text: this.tUi('trouIntro'), trous: true }],
      }),
      () => this.calerFilSurExo()
    );
    return true;
  }

  /* Lecture des champs au moment du contrôle. Normalisation minimale : on
     pardonne les espaces et la casse d'un clavier mobile qui met une majuscule
     malgré autoCapitalize, mais rien de plus — `Print` doit devenir `print`,
     pas être accepté tel quel dans le fichier écrit. */
  lireTrous() {
    const champs = Array.from(document.querySelectorAll('[data-trou]'));
    const out = [];
    champs.forEach((c) => { out[Number(c.getAttribute('data-trou'))] = String(c.value || '').trim().toLowerCase(); });
    return out;
  }

  verifierTrous() {
    const etat = this.state.exoTrous;
    if (!etat || !etat.pose) return;
    const saisies = this.lireTrous();
    const vides = [];
    const faux = [];
    /* `faux` porte les INDEX de trou (le balisage colore par index) ; les
       messages, eux, parlent en numéros de ligne — c'est ce que l'élève voit. */
    const ligneDe = (i) => (etat.lignesTrous && etat.lignesTrous[i]) || (i + 1);
    etat.reponses.forEach((attendu, i) => {
      const v = saisies[i] || '';
      if (!v) vides.push(ligneDe(i));
      else if (v !== attendu.toLowerCase()) faux.push(i);
    });
    /* Un champ vide n'est pas une erreur : dire « faux » à quelqu'un qui n'a
       pas encore répondu est décourageant et faux. */
    if (vides.length) {
      this.say(this.tUi('trouVide').replace('{n}', vides.join(', ')), 'bot');
      return this.calerFilEnBas();
    }
    if (faux.length) {
      /* Le compteur d'essais fait apparaître « Solution ». Le verrou « suite
         débloquée après validation » serait un piège sans issue : un élève
         coincé doit toujours pouvoir avancer. On ne montre l'échappatoire
         qu'après un premier essai — l'offrir d'emblée invite à la prendre. */
      this.setState({ exoTrous: { ...etat, faux, essais: (etat.essais || 0) + 1 } });
      this.say(this.tUi('trouFaux').replace('{n}', faux.map(ligneDe).join(', ')), 'bot');
      return this.calerFilEnBas();
    }
    this.appliquerExoTrous(etat);
  }

  /* Le programme assemblé part dans le fichier et s'exécute : sans cela on
     aurait fabriqué un questionnaire, pas un cours de code. */
  appliquerExoTrous(etat) {
    const code = etat.lignes.map((L) =>
      L.segments.map((s) => (s.estTrou ? etat.reponses[s.idx] : s.texte)).join('')
    ).join('\n');
    this.setState(
      (s) => ({
        exoTrous: { ...etat, valide: true, faux: [] },
        code,
        files: { ...s.files, [s.activeFile]: code },
        thread: [...s.thread, { role: 'bot', text: this.tUi('trouJuste'), actions: true }],
      }),
      () => {
        this.calerFilEnBas();
        /* Exécution réelle (Pyodide) : la récompense est de voir SA sortie. */
        try { this.runPythonReal(); } catch (e) { /* hors ligne : le fil reste juste */ }
      }
    );
  }

  indiceTrous() {
    const etat = this.state.exoTrous;
    if (!etat || !etat.pose) return;
    this.say(this.tUi('trouIndice'), 'bot');
    this.calerFilEnBas();
  }

  /* Échappatoire : « Montre-moi la solution » remplit les champs et déverrouille
     la suite. Sans elle, un élève coincé sur un trou n'a plus d'issue — le
     verrou deviendrait un piège. */
  solutionTrous() {
    const etat = this.state.exoTrous;
    if (!etat || !etat.pose) return;
    document.querySelectorAll('[data-trou]').forEach((c) => {
      c.value = etat.reponses[Number(c.getAttribute('data-trou'))] || '';
    });
    this.marquerSolutionVue({ id: 'exo-trous' });
    this.appliquerExoTrous(etat);
  }

  /* « Vérifier » depuis le fil : exactement le chemin du bouton de la barre
     d'objectif — déterministe, aucun appel au modèle. La distinction perso /
     cursus reprend celle de currentCtx, sinon le fil validerait le mauvais
     jalon dans un espace de travail personnel. */
  verifierDepuisLeFil() {
    const s = this.state;
    const perso = s.wsMode === 'perso'
      && Array.isArray(s.persoFiles)
      && s.persoFiles.some((n) => s.files[n] != null);
    if (perso) {
      const idx = Math.max(0, Math.min(s.persoObjIndex || 0, PERSO_ALL_JALONS.length - 1));
      return this.persoValidate(idx);
    }
    return this.verifyObjective();
  }

  /* ── Honnêteté de la progression ─────────────────────────────────────────
   * Afficher 100 % sur un jalon dont l'élève a lu la réponse, c'est lui mentir
   * sur ce qu'il sait faire. On retient donc l'ouverture du panneau solution,
   * et la validation qui suit compte pour moitié.
   *
   * La distinction est volontaire :
   *  · « Explique-moi » → PAS assisté. Demander une explication, c'est
   *    apprendre ; le pénaliser découragerait exactement ce qu'on veut voir
   *    chez un débutant.
   *  · « Montre-moi la solution » → assisté, même sans appliquer. Le panneau
   *    montre la réponse ; l'avoir vue suffit.
   * ──────────────────────────────────────────────────────────────────────── */
  marquerSolutionVue(obj) {
    if (!obj || !obj.id) return;
    (this._solutionsVues = this._solutionsVues || {})[obj.id] = true;
  }

  solutionVue(obj) {
    return !!(obj && obj.id && this._solutionsVues && this._solutionsVues[obj.id]);
  }

  /* ── Filet des démonstrations guidées ────────────────────────────────────
   * Une bulle ne doit pas seulement tomber DANS le fichier : elle doit tomber
   * sur le fichier ATTENDU. Se contenter des bornes remplacerait « bulle dans
   * le vide + avertissement » par « bulle sur le mauvais code + silence », ce
   * qui est pire : mesuré, la démo d'un jalon se posait sur le code du jalon
   * précédent en annonçant « deux paramètres » sur une fonction qui n'en a
   * qu'un.
   *
   * Deux conditions, toutes deux nécessaires :
   *  1. chaque ancre tombe dans le fichier courant ;
   *  2. si le jalon sait se vérifier (spec.test), sa démo a été écrite pour
   *     l'état où il est vérifiable — donc on exige que ce test passe.
   *
   * Les 10 jalons d'origine du design n'ont pas de spec.test : ils valident
   * par sélection de ligne et leurs démos sont écrites pour le fichier de
   * départ. La condition 1 suffit pour eux, la 2 ne s'applique pas.
   * ──────────────────────────────────────────────────────────────────────── */
  demoJouable(spec, steps) {
    if (!spec) return false;
    const nbLignes = String(this.state.code || '').split('\n').length;
    const horsBornes = (steps || []).some(
      (s) => s && s.line != null && (s.line < 0 || s.line >= nbLignes)
    );
    if (horsBornes) return false;
    if (typeof spec.test === 'function' && !spec.test(this.state.code)) return false;
    return true;
  }

  /** Refus explicite : on dit pourquoi, et quoi faire ensuite. Une démo qui
   *  ne se lance pas sans un mot laisserait croire à une panne. */
  refuserDemo() {
    this.say(this.tUi('demoPasPrete'), 'bot', 'Démo');
  }

  /* ── Repli de la carte Objectif ──────────────────────────────────────────
   * Même geste que les volets latéraux : un bouton discret, et un chevron
   * indicateur au centre du bord. Replié, on garde le fil d'Ariane et le
   * titre — on ne doit jamais perdre de vue sur quoi on travaille — et on
   * masque la consigne, les boutons et la ligne « Ensuite ».
   * Le design a déjà un mode `compact` piloté par la hauteur d'écran : il
   * reste indépendant, celui-ci est un choix de l'utilisateur. */
  toggleObjFold() {
    this.setState({ objFolded: !this.state.objFolded });
  }

  /** Redimensionnement vertical de la carte Objectif, même patron que
   *  dragPanel du design : on suit la souris, on borne, et un double-clic
   *  rend la hauteur automatique. Replier annule la hauteur imposée pour que
   *  les deux gestes ne se contredisent pas. */
  dragObj(e) {
    e.preventDefault();
    const sec = e.currentTarget && e.currentTarget.closest
      ? e.currentTarget.closest('section[data-obj-fold]')
      : document.querySelector('section[data-obj-fold]');
    if (!sec) return;
    const startY = e.clientY;
    const start = sec.getBoundingClientRect().height;
    const move = (ev) => {
      const h = Math.max(64, Math.min(420, start + (ev.clientY - startY)));
      this.setState({ objH: Math.round(h), objFolded: false });
    };
    const up = () => {
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', up);
    };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
  }

  /** Double-clic sur la poignée : retour à la hauteur naturelle. */
  resetObjH() {
    this.setState({ objH: 0 });
  }

  /* ── Textes courts construits en JS (états, filtres, messages) ───────────
   * Ceux-là ne sont ni du balisage (donc hors catalogue) ni de la donnée
   * structurée (donc hors applyContentI18n) : ils sont assemblés à la volée
   * dans le rendu. Un helper suffit, appelé depuis des greffes ciblées. */
  tUi(key, langue) {
    const L = {
      done:      { fr: 'Fait',       en: 'Done',        es: 'Hecho' },
      assisted:  { fr: 'Fait avec l’IA — à refaire seul', en: 'Done with the AI — redo it alone', es: 'Hecho con la IA — repítelo solo' },
      current:   { fr: 'En cours',   en: 'In progress', es: 'En curso' },
      todo:      { fr: 'À faire',    en: 'To do',       es: 'Por hacer' },
      all:       { fr: 'Tout',       en: 'All',         es: 'Todo' },
      plusChoisi: { fr: 'Le plus choisi', en: 'Most chosen', es: 'El más elegido' },
      planLibre: {
        fr: "L'éditeur, le terminal et les 23 modules sont ouverts sans limite et sans carte bancaire. Seules les réponses du mentor sont décomptées, parce qu'elles coûtent quelque chose à produire.",
        en: 'The editor, the terminal and all 23 modules are open with no limit and no card. Only the mentor’s replies are counted, because they cost something to produce.',
        es: 'El editor, el terminal y los 23 módulos están abiertos sin límite y sin tarjeta. Solo se descuentan las respuestas del mentor, porque cuestan algo producirlas.',
      },
      planCompte: {
        fr: 'Une réponse du mentor : une explication, une analyse de votre code, une démonstration guidée ou une phrase lue à voix haute. Écrire, exécuter, valider un jalon et parcourir les modules ne consomment rien.',
        en: 'One mentor reply: an explanation, an analysis of your code, a guided walkthrough or a sentence read aloud. Writing, running, validating a milestone and browsing the modules cost nothing.',
        es: 'Una respuesta del mentor: una explicación, un análisis de tu código, una demostración guiada o una frase leída en voz alta. Escribir, ejecutar, validar un jalón y recorrer los módulos no consumen nada.',
      },
      soldeAvant: { fr: ' — il vous reste ', en: ' — you have ', es: ' — te quedan ' },
      soldeApres: { fr: ' coups de main sur ', en: ' helping hands out of ', es: ' ayudas de ' },
      soldeFin:   { fr: ' ce mois-ci.', en: ' this month.', es: ' este mes.' },
      progSync:   { fr: 'Progression synchronisée', en: 'Progress synced', es: 'Progreso sincronizado' },
      progSave:   { fr: 'Sauvegarder ma progression', en: 'Save my progress', es: 'Guardar mi progreso' },
      progLocale: { fr: 'Progression locale — serveur indisponible', en: 'Progress kept locally — server unavailable', es: 'Progreso local: servidor no disponible' },
      authLie:    { fr: 'Votre progression est liée à ce compte.', en: 'Your progress is tied to this account.', es: 'Tu progreso está vinculado a esta cuenta.' },
      authRetrouver: { fr: 'Pour retrouver votre progression sur tous vos appareils.', en: 'So you find your progress again on all your devices.', es: 'Para recuperar tu progreso en todos tus dispositivos.' },
      /* Mode « création » du formulaire (authMode === 'up') : la promesse
         n'est pas la même qu'à la connexion, le sous-titre non plus. */
      authCreer: {
        fr: "Un e-mail, un mot de passe, et votre progression vous suit partout. Rien d'autre ne vous est demandé.",
        en: 'An email, a password, and your progress follows you everywhere. Nothing else is asked of you.',
        es: 'Un correo, una contraseña, y tu progreso te sigue a todas partes. No se te pide nada más.',
      },
      monCompte:  { fr: 'Mon compte', en: 'My account', es: 'Mi cuenta' },
      seConnecter:{ fr: 'Connexion', en: 'Sign in', es: 'Iniciar sesión' },
      authTitre:  { fr: 'Se connecter pour synchroniser sa progression', en: 'Sign in to sync your progress', es: 'Inicia sesión para sincronizar tu progreso' },
      etapeN:     { fr: 'Étape ', en: 'Step ', es: 'Paso ' },
      voisEtape:  { fr: ' · étape ', en: ' · step ', es: ' · paso ' },
      portAlgo:     { fr: 'Atelier algo', en: 'Algo workshop', es: 'Taller de algoritmos' },
      portParcours: { fr: 'Parcours',     en: 'Path',          es: 'Ruta' },
      portFiches:   { fr: 'Fiches',       en: 'Cards',         es: 'Fichas' },
      portEditeur:  { fr: 'Éditeur',      en: 'Editor',        es: 'Editor' },
      algoResolus:  { fr: ' résolus',     en: ' solved',       es: ' resueltos' },
      algoEtapes:   { fr: ' étapes',      en: ' steps',        es: ' pasos' },
      algoReperes:  { fr: ' / 6 repères', en: ' / 6 checks',   es: ' / 6 puntos' },
      algoMontre:   { fr: "Montre-moi, s'il te plaît", en: 'Show me, please', es: 'Muéstrame, por favor' },
      algoEcrit:    { fr: 'J’écris… (stop)', en: 'Writing… (stop)', es: 'Escribiendo… (parar)' },
      algoComplet:  { fr: 'Algorithme complet', en: 'Algorithm complete', es: 'Algoritmo completo' },
      algoVide:     { fr: 'Rien encore écrit', en: 'Nothing written yet', es: 'Nada escrito todavía' },
      algoEnCours:  { fr: 'En cours',     en: 'In progress',   es: 'En curso' },
      algoExo:      { fr: 'Exercice « ',  en: 'Exercise “',    es: 'Ejercicio «' },
      algoExoFin:   { fr: ' » · ',        en: '” · ',          es: '» · ' },
      algoPosees:   { fr: ' posées',      en: ' placed',       es: ' colocados' },
      algoBac:      { fr: 'Bac à sable · ', en: 'Sandbox · ',  es: 'Espacio de pruebas · ' },
      /* Changement de langue, deuxième issue : main.py a déjà été écrit, on
         le laisse tel quel — et on le dit, plutôt que de ne rien faire en
         silence. La première issue (fichier vierge, régénéré) est portée par
         `switched`, plus bas. */
      /* Auto-référentiel comme `switched` : la phrase nomme sa propre langue,
         pas de {lang} à interpoler — un gabarit à trous imposerait l'ordre des
         mots du français. */
      langueGardee: {
        fr: "Interface en français. Votre main.py n'a pas été touché : vous y avez déjà écrit, il reste tel quel. Les identifiants Python sont les mêmes dans toutes les langues.",
        en: 'Interface in English. Your main.py was left untouched: you have already written in it, so it stays as is. Python identifiers are the same in every language.',
        es: 'Interfaz en español. No se ha tocado tu main.py: ya has escrito en él, así que se queda igual. Los identificadores de Python son los mismos en todos los idiomas.',
      },
      algoBlocs:    { fr: ' bloc(s)',     en: ' block(s)',     es: ' bloque(s)' },
      /* Fil de commentaire de l'atelier : c'est le retour pédagogique du
         mode « ranger les étapes ». Huit messages, écrits depuis sept
         endroits — d'où les fragments, qui se recollent autour de valeurs
         calculées (nombre d'emplacements restants, étape attendue). */
      ordreAccueil: {
        fr: "Sept étapes à remettre dans l'ordre. Rien n'est bloquant : essaie, vérifie, recommence.",
        en: 'Seven steps to put back in order. Nothing is blocking: try, check, start again.',
        es: 'Siete pasos para reordenar. Nada bloquea: prueba, comprueba, vuelve a empezar.',
      },
      ordreAttenduAv: { fr: "Voici l'ordre attendu. ", en: 'Here is the expected order. ', es: 'Este es el orden esperado. ' },
      ordreAttenduAp: { fr: " Remélangez pour l'essayer seul.", en: ' Shuffle again to try it on your own.', es: ' Vuelve a mezclar para intentarlo tú solo.' },
      ordrePosee:   { fr: "Étape posée. Continue, puis vérifie l'ordre.", en: 'Step placed. Keep going, then check the order.', es: 'Paso colocado. Sigue y luego comprueba el orden.' },
      ordreModifie: { fr: "Ordre modifié. Vérifie quand tu veux, rien n'est bloquant.", en: 'Order changed. Check whenever you like, nothing is blocking.', es: 'Orden modificado. Comprueba cuando quieras, nada bloquea.' },
      /* Phrases ENTIÈRES, pas des fragments : découper « Il reste N
         emplacements à remplir » en morceaux impose l'ordre des mots du
         français, et l'anglais sortait en « There 7 slots are left ». */
      ordreReste1: {
        fr: 'Il reste 1 emplacement à remplir avant de vérifier.',
        en: '1 slot left to fill before checking.',
        es: 'Queda 1 hueco por rellenar antes de comprobar.',
      },
      ordreResteN: {
        fr: 'Il reste {n} emplacements à remplir avant de vérifier.',
        en: '{n} slots left to fill before checking.',
        es: 'Quedan {n} huecos por rellenar antes de comprobar.',
      },
      ordreCorrect: { fr: 'Ordre correct. ', en: 'Order is correct. ', es: 'El orden es correcto. ' },
      ordreSlotAv:  { fr: 'Emplacement ', en: 'Slot ', es: 'Hueco ' },
      ordreSlotMi:  { fr: ' : on attend plutôt « ', en: ': the expected one is “', es: ': se espera más bien «' },
      ordreSlotAp:  { fr: ' ». ', en: '”. ', es: '». ' },
      ordreAutres:  { fr: ' autre(s) étape(s) à revoir ensuite.', en: ' other step(s) to review next.', es: ' otro(s) paso(s) que revisar después.' },
      foldObj:   { fr: "Réduire / ouvrir l'objectif", en: 'Collapse / open the goal', es: 'Contraer / abrir el objetivo' },
      demoPasPrete: {
        fr: "Cette démonstration est écrite pour le script d'entraînement de cette étape, et votre fichier ne le contient pas encore. Ouvrez « Montre-moi » → « Montre-moi la solution », appliquez, puis relancez la démonstration.",
        en: 'This walkthrough is written for this step’s practice script, and your file does not contain it yet. Open “Show me” → “Show me the solution”, apply it, then start the walkthrough again.',
        es: 'Esta demostración está escrita para el script de práctica de este paso, y tu archivo aún no lo contiene. Abre «Muéstrame» → «Muéstrame la solución», aplícalo y vuelve a lanzar la demostración.',
      },
      pyLoading: {
        fr: 'Démarrage du moteur Python… (quelques secondes la première fois)',
        en: 'Starting the Python engine… (a few seconds the first time)',
        es: 'Arrancando el motor de Python… (unos segundos la primera vez)',
      },
      pyUnavailable: {
        fr: "Moteur Python indisponible (hors ligne ?). Rien n'a été exécuté — votre code n'est pas en cause.",
        en: 'Python engine unavailable (offline?). Nothing was run — your code is not at fault.',
        es: 'Motor de Python no disponible (¿sin conexión?). No se ejecutó nada: tu código no tiene la culpa.',
      },
      pyBusy: {
        fr: 'Un script tourne déjà — patientez la fin avant de relancer.',
        en: 'A script is already running — wait for it to finish before running again.',
        es: 'Ya hay un script en ejecución: espera a que termine antes de volver a lanzarlo.',
      },
      pyNoOutput: {
        fr: '(le script s’est exécuté sans rien afficher — ajoutez un print pour voir un résultat)',
        en: '(the script ran without printing anything — add a print to see a result)',
        es: '(el script se ejecutó sin mostrar nada: añade un print para ver un resultado)',
      },
      listenOn:  { fr: 'Écoute active — je propose une aide dès que je vous vois bloquer', en: 'Active listening — I offer help as soon as I see you stuck', es: 'Escucha activa: te propongo ayuda en cuanto te vea atascado' },
      listenOff: { fr: 'Écoute passive', en: 'Passive listening', es: 'Escucha pasiva' },
      /* Depuis l'export du 09/08 le bouton porte un libellé court et une
         infobulle longue : quatre états au lieu de deux. */
      listenOnCourt: { fr: 'Écoute active', en: 'Active listening', es: 'Escucha activa' },
      /* Libellés passés du balisage au JS dans le même export : le catalogue
         ne les atteint plus, tUi les reprend. Le bouton de thème annonce la
         DESTINATION (« Clair » = passer en clair), pas l'état courant. */
      themeClair:  { fr: 'Clair', en: 'Light', es: 'Claro' },
      themeSombre: { fr: 'Sombre', en: 'Dark', es: 'Oscuro' },
      passLabel:   { fr: 'Mot de passe', en: 'Password', es: 'Contraseña' },
      passChoisir: { fr: 'Choisir un mot de passe', en: 'Choose a password', es: 'Elige una contraseña' },
      /* Sous-titre de la barre : une phrase par onglet, ce qu'on y fait. */
      hintIde: {
        fr: "Écrivez votre code, lancez-le, et validez l'étape en cours.",
        en: 'Write your code, run it, and validate the current step.',
        es: 'Escribe tu código, ejecútalo y valida el paso en curso.',
      },
      hintRefs: {
        fr: "Des fiches courtes : cherchez un mot, lisez l'exemple, testez-le.",
        en: 'Short cards: search a word, read the example, try it out.',
        es: 'Fichas breves: busca una palabra, lee el ejemplo, pruébalo.',
      },
      hintAlgo: {
        fr: "Posez le plan avant d'écrire : les étapes dans le bon ordre.",
        en: 'Lay out the plan before writing: the steps in the right order.',
        es: 'Plantea el plan antes de escribir: los pasos en el orden correcto.',
      },
      hintSkills: {
        fr: 'Votre carte : ce qui est acquis, et ce qui vient ensuite.',
        en: 'Your map: what you have mastered, and what comes next.',
        es: 'Tu mapa: lo que ya dominas y lo que viene después.',
      },
      /* Numéros de ligne : phrases ENTIÈRES avec {n}. Découpées en fragments,
         elles imposeraient l'ordre des mots du français. */
      voirLigne:  { fr: 'Voir la ligne {n}', en: 'Go to line {n}', es: 'Ver la línea {n}' },
      voirLignes: { fr: 'Voir les lignes {n}', en: 'Go to lines {n}', es: 'Ver las líneas {n}' },
      reponseMot: { fr: "Réponse au mot de l'étape", en: 'Answer about the step word', es: 'Respuesta sobre la palabra del paso' },
      /* La question porte le mot TEL QU'AFFICHÉ : en anglais, l'élève doit lire
         sa propre question dans sa langue, pas la clé française. */
      motQuestion:  { fr: 'C’est quoi « {m} » ?', en: 'What is “{m}”?', es: '¿Qué es «{m}»?' },
      motVersFiche: { fr: 'Ouvrir la fiche du Lexique', en: 'Open the glossary card', es: 'Abrir la ficha del glosario' },
      motVersMentor:{ fr: 'Pas de fiche au Lexique : le mentor répond', en: 'No glossary card: the mentor answers', es: 'Sin ficha en el glosario: responde el mentor' },
      /* Ouverture du fil sur téléphone. Écrite sans promesse d'une réponse du
         mentor : ce message part même quand le modèle est hors service. */
      filOuverture: {
        fr: 'Cette leçon tient en {n} étapes. Voici où vous en êtes :',
        en: 'This lesson has {n} steps. Here is where you stand:',
        es: 'Esta lección tiene {n} pasos. Esto es lo que llevas:',
      },
      /* Texte à trou. Les messages nomment le NUMÉRO DE LIGNE fautif : sur un
         téléphone, « c'est faux » sans dire où oblige à tout relire. */
      trouIntro: {
        fr: 'Complétez les trous pour reconstruire le programme. Remplissez chaque zone vide directement dans le code.',
        en: 'Fill in the blanks to rebuild the program. Type straight into each empty box in the code.',
        es: 'Completa los huecos para reconstruir el programa. Escribe directamente en cada casilla vacía del código.',
      },
      trouAide: {
        fr: 'Complétez les mots-clés manquants, puis validez.',
        en: 'Fill in the missing keywords, then check.',
        es: 'Completa las palabras clave que faltan y valida.',
      },
      trouIndice: {
        fr: 'Quatre mots-clés de Python : celui qui DÉFINIT une fonction, la lettre qui ouvre une chaîne à trous, celui qui AFFICHE, et celui qui REND une valeur à l’appelant.',
        en: 'Four Python keywords: the one that DEFINES a function, the letter that opens a formatted string, the one that PRINTS, and the one that RETURNS a value to the caller.',
        es: 'Cuatro palabras clave de Python: la que DEFINE una función, la letra que abre una cadena formateada, la que MUESTRA y la que DEVUELVE un valor.',
      },
      trouVide: {
        fr: 'Il reste des zones vides : ligne(s) {n}. Remplissez-les avant de valider.',
        en: 'Some boxes are still empty: line(s) {n}. Fill them in before checking.',
        es: 'Aún hay casillas vacías: línea(s) {n}. Complétalas antes de validar.',
      },
      trouFaux: {
        fr: 'Presque : la ou les lignes {n} ne sont pas encore le bon mot-clé. Un indice est disponible.',
        en: 'Almost: line(s) {n} do not have the right keyword yet. A hint is available.',
        es: 'Casi: la(s) línea(s) {n} aún no tienen la palabra clave correcta. Hay una pista disponible.',
      },
      trouJuste: {
        fr: 'C’est le bon programme. Il est écrit dans votre fichier et vient de s’exécuter — la sortie est dans le terminal.',
        en: 'That is the right program. It has been written to your file and just ran — the output is in the terminal.',
        es: 'Ese es el programa correcto. Se ha escrito en tu archivo y acaba de ejecutarse: la salida está en la terminal.',
      },
      trouVerrou: {
        fr: 'Suite débloquée après validation',
        en: 'Next step unlocks after checking',
        es: 'El siguiente paso se desbloquea al validar',
      },
      /* Écran trop petit. Message assumé plutôt qu'une mise en page rétrécie
         qui donnerait une mauvaise première impression : l'atelier demande un
         clavier et de la largeur. Le mode conversationnel mobile existe dans le
         code (fil, texte à trou) mais n'est pas fini — on ne le montre pas au
         hasard d'un visiteur ; ?vue=mobile l'ouvre pour qui veut le voir. */
      mobTitre: {
        fr: 'AIssistant s’ouvre sur ordinateur',
        en: 'AIssistant needs a computer',
        es: 'AIssistant se abre en ordenador',
      },
      mobCorps: {
        fr: 'L’atelier réunit un éditeur de code, un terminal et le mentor côte à côte : il lui faut un clavier et de la largeur. Ouvrez cette même adresse sur un ordinateur.',
        en: 'The workshop puts a code editor, a terminal and the mentor side by side: it needs a keyboard and room. Open this same address on a computer.',
        es: 'El taller reúne un editor de código, una terminal y el mentor uno al lado del otro: necesita teclado y anchura. Abre esta misma dirección en un ordenador.',
      },
      mobEnCours: {
        fr: 'Une version téléphone est en préparation.',
        en: 'A phone version is on the way.',
        es: 'Estamos preparando una versión para móvil.',
      },
      /* Sans repère de position : le panneau flotte au-dessus du code, il n'est
         ni « à gauche » ni « à droite ». */
      solRecopier: { fr: 'à recopier dans l’éditeur', en: 'copy it into the editor', es: 'cópialo en el editor' },
      trouVerifier: { fr: 'Vérifier', en: 'Check', es: 'Validar' },
      trouIndiceBtn: { fr: 'Indice', en: 'Hint', es: 'Pista' },
      /* N'apparaît qu'après un essai raté : le verrou ne doit jamais enfermer,
         mais offrir la sortie d'emblée invite à la prendre. */
      trouSolutionBtn: { fr: 'Donner la réponse', en: 'Give me the answer', es: 'Dame la respuesta' },
      /* Doit reproduire mot pour mot la sortie de buildStartCode dans la même
         langue : c'est censé être le résultat du main.py affiché. */
      termAmorce: {
        fr: "Bonjour, Développeur ! Bienvenue dans l'espace de travail AIssistant.",
        en: 'Hello, Developer! Welcome to the AIssistant workspace.',
        es: 'Hola, Desarrollador ! Bienvenido al espacio de trabajo AIssistant.',
      },
      selLigne:   { fr: 'Ligne {n}', en: 'Line {n}', es: 'Línea {n}' },
      selLignes:  { fr: 'Lignes {n}', en: 'Lines {n}', es: 'Líneas {n}' },
      listenOffLong: {
        fr: "Écoute passive — je n'interviens que si vous me le demandez",
        en: 'Passive listening — I only step in if you ask me to',
        es: 'Escucha pasiva: solo intervengo si me lo pides',
      },
      /* Ni « à gauche » ni « avec ma souris » : sur téléphone l'éditeur est
         AU-DESSUS du fil, et il n'y a pas de souris. Une formulation qui ne
         nomme pas la position est juste dans les deux mises en page — plutôt
         qu'une phrase exacte sur l'une et fausse sur l'autre. */
      mentorHello: {
        fr: 'Je suis votre mentor. Sélectionnez une ligne dans l’éditeur puis demandez-moi de la montrer — je vous guide pas à pas.',
        en: 'I am your mentor. Select a line in the editor, then ask me to point at it — I will guide you step by step.',
        es: 'Soy tu mentor. Selecciona una línea en el editor y pídeme que te la señale: te guío paso a paso.',
      },
      switched: {
        fr: 'Interface en français : le chrome, les modules, les fiches et le mentor suivent. main.py est régénéré avec des identifiants anglais — la convention du métier.',
        en: 'Interface in English: the chrome, modules, cards and mentor all follow. main.py is regenerated with English identifiers — the industry convention.',
        es: 'Interfaz en español: el chrome, los módulos, las fichas y el mentor lo siguen. main.py se regenera con identificadores en inglés — la convención del sector.',
      },
      accountLocal: {
        fr: 'Compte connecté, mais la sauvegarde serveur est indisponible pour le moment — votre progression reste locale.',
        en: 'Signed in, but server saving is unavailable right now — your progress stays local.',
        es: 'Sesión iniciada, pero el guardado en el servidor no está disponible ahora — tu progreso queda local.',
      },
      quotaTitre: { fr: 'Coups de main épuisés', en: 'Out of mentor answers', es: 'Sin ayudas disponibles' },
      /* Aucun chiffre dans ces deux phrases. Elles en contenaient (« 30 par
       * mois »), le barème est passé au jour, et l'application s'est mise à
       * promettre autre chose que ce qu'elle donne — au moment précis où elle
       * demande une inscription. Le nombre exact vit dans le solde, qui vient
       * du serveur ; ces textes ne disent que ce qui reste vrai. */
      quotaInvite: {
        fr: 'Vous avez utilisé vos coups de main découverte de la journée : ils reviennent demain. Un compte gratuit vous relance tout de suite, garde votre progression d’un appareil à l’autre, et vous fait gagner des coups de main quand vous nous signalez ce qui cloche. Écrire, exécuter et valider restent illimités.',
        en: 'You have used today’s trial answers — they come back tomorrow. A free account starts you again right away, keeps your progress across devices, and earns you answers when you report what is broken. Writing, running and validating stay unlimited.',
        es: 'Has usado tus ayudas de prueba de hoy: vuelven mañana. Una cuenta gratuita te reactiva ahora mismo, guarda tu progreso entre dispositivos y te da ayudas cuando nos avisas de lo que falla. Escribir, ejecutar y validar siguen sin límite.',
      },
      quotaCompte: {
        fr: 'Vous avez utilisé vos coups de main du jour : ils reviennent demain. Pour continuer maintenant, rechargez depuis la fenêtre Formules — ou envoyez-nous un retour utile, il en rapporte.',
        en: 'You have used today’s mentor answers — they come back tomorrow. To carry on now, top up from the Plans window, or send us useful feedback: it earns some back.',
        es: 'Has usado tus ayudas de hoy: vuelven mañana. Para seguir ahora, recarga desde la ventana Planes, o envíanos un comentario útil: también da ayudas.',
      },
      walletInvite: {
        fr: 'Mode découverte — il vous reste {n} coups de main sur {max} pour aujourd’hui.',
        en: 'Trial mode — {n} of {max} mentor answers left for today.',
        es: 'Modo prueba: te quedan {n} de {max} ayudas para hoy.',
      },
      /* Formule gratuite : quota JOURNALIER. Annoncer « ce mois-ci » à
         quelqu'un qu'on recharge demain matin lui cache la bonne nouvelle. */
      walletCompte: {
        fr: 'Formule {plan} — il vous reste {n} coups de main sur {max} aujourd’hui. Le compteur repart demain matin.',
        en: 'Plan {plan} — {n} of {max} mentor answers left today. The counter refills tomorrow morning.',
        es: 'Plan {plan} — te quedan {n} de {max} ayudas hoy. El contador se recarga mañana por la mañana.',
      },
      /* Compte d'évaluation. Sans ce message, un juré voit un solde qui ne
         bouge pas et se demande si le décompte est cassé. */
      walletJury: {
        fr: 'Accès évaluation — aucun décompte. Posez autant de questions que nécessaire.',
        en: 'Evaluation access — nothing is counted. Ask as many questions as you need.',
        es: 'Acceso de evaluación: no se descuenta nada. Pregunta cuanto necesites.',
      },
      walletInconnu: {
        fr: 'Solde indisponible : le serveur de comptes ne répond pas. Vous pouvez continuer à écrire, exécuter et valider — seules les réponses du mentor sont concernées.',
        en: 'Balance unavailable: the account server is not responding. You can keep writing, running and validating — only mentor replies are affected.',
        es: 'Saldo no disponible: el servidor de cuentas no responde. Puedes seguir escribiendo, ejecutando y validando; solo afecta a las respuestas del mentor.',
      },
      walletAbo: {
        fr: 'Formule {plan} — le mentor répond sans compteur. Solde technique : {n}.',
        en: 'Plan {plan} — the mentor answers uncounted. Technical balance: {n}.',
        es: 'Plan {plan} — el mentor responde sin contador. Saldo técnico: {n}.',
      },
      /* Primes. Annoncées par le mentor au moment où elles tombent : un crédit
         qui arrive en silence n'encourage rien. */
      primeInscription: {
        fr: 'Compte créé et e-mail vérifié : +{n} coups de main, offerts une fois. Votre progression est maintenant sauvegardée d’un appareil à l’autre.',
        en: 'Account created and email verified: +{n} mentor answers, a one-off gift. Your progress is now saved across devices.',
        es: 'Cuenta creada y correo verificado: +{n} ayudas, una sola vez. Tu progreso ya se guarda entre dispositivos.',
      },
      primeJalon: {
        fr: 'Premier jalon réussi sans l’aide de la solution : +{n} coups de main. C’est le travail qui les rapporte, pas les clics.',
        en: 'First milestone solved without reading the answer: +{n} mentor answers. It is the work that earns them, not the clicks.',
        es: 'Primer jalón superado sin leer la solución: +{n} ayudas. Lo que las gana es el trabajo, no los clics.',
      },
      planFree: { fr: 'Découverte', en: 'Free', es: 'Gratuita' },
      planSub:  { fr: 'Abonnement', en: 'Subscription', es: 'Suscripción' },
      planPack: { fr: 'À l’usage', en: 'Pay as you go', es: 'De pago por uso' },
    };
    /* `langue` force la langue au lieu de lire l'état : appelé depuis le
       changement de langue, où setState n'a pas encore été appliqué et où
       state.lang désigne encore la langue QUITTÉE. */
    const lang = langue || (this.state && this.state.lang) || 'fr';
    const e = L[key];
    return e ? (e[lang] || e.fr) : '';
  }

  /** Comme tUi, avec un nombre à insérer. Les phrases restent entières dans
   *  chaque langue : les découper en fragments imposerait l'ordre des mots du
   *  français. */
  tUiN(key, n) {
    return String(this.tUi(key)).replace('{n}', String(n));
  }

  /** Nom de la formule en cours, traduit. Le design le figeait en français. */
  planLabel() {
    const p = (this.state && this.state.plan) || 'free';
    return this.tUi(p === 'sub' ? 'planSub' : (p === 'pack' ? 'planPack' : 'planFree'));
  }

  /** Phrase du portefeuille (fenêtre Formules).
   *  Deux raisons de la calculer ici plutôt que dans le gabarit : le français
   *  y était figé — donc jamais traduit — et surtout elle annonçait « sur 30
   *  ce mois-ci » à un invité, dont le quota est journalier. Un visiteur à qui
   *  l'on promet un mois et que l'on coupe le jour même ne revient pas. */
  walletLine() {
    const s = this.state || {};
    const invite = !s.user && s.guestDaily;
    /* Le maximum vient du SERVEUR (dailyLimit), jamais d'une constante
       recopiée ici : le quota invité est réglable par variable
       d'environnement, et le gratuit peut bouger. Une valeur en dur
       finirait par annoncer autre chose que ce que le serveur applique. */
    const max = invite ? s.guestDaily : (s.plan === 'sub' ? 1500 : (s.dailyLimit || 10));
    /* Serveur de comptes injoignable : le solde affiché est encore celui de la
       maquette (27). L'annoncer donnerait « il vous reste 27 coups de main sur
       10 » — un chiffre faux ET incohérent. On dit plutôt qu'on ne sait pas. */
    if (s.syncOff && !invite) return this.tUi('walletInconnu');
    if (s.plan === 'judge') return this.tUi('walletJury');
    const cle = invite ? 'walletInvite' : (s.plan === 'sub' ? 'walletAbo' : 'walletCompte');
    /* Borne de sûreté : le solde ne peut pas dépasser le maximum du jour.
       Sans elle, tout écart entre l'état local et le serveur produit une
       phrase absurde. */
    const reste = Math.max(0, Math.min(s.balance == null ? 0 : s.balance, max));
    return String(this.tUi(cle))
      .replace('{n}', String(cle === 'walletAbo' ? (s.balance == null ? 0 : s.balance) : reste))
      .replace('{max}', String(max))
      .replace('{plan}', this.planLabel());
  }

  /* ── i18n du CONTENU (données JS du design) ──────────────────────────────
   * MODULES et BRANCHES sont lus depuis une dizaine d'endroits chacun ; les
   * greffer un par un serait fragile. On traduit donc la donnée elle-même,
   * en place, au changement de langue — un seul point d'accroche.
   * Le français d'origine est mis de côté au premier passage et sert de repli
   * pour toute clé absente du fichier de traductions : aucune chaîne ne peut
   * disparaître, au pire elle reste en français. */
  applyContentI18n(lang) {
    const data = window.__CONTENT_I18N;
    if (!data) return;
    if (this._contentI18nLang === lang) return;

    const patch = (store, table, fields, keyField) => {
      if (!store) return;
      // Sauvegarde du français d'origine, une seule fois.
      if (!this._contentFr) this._contentFr = {};
      const key = keyField || 'id';
      const entries = Array.isArray(store)
        ? store.map((o) => [o && o[key], o])
        : Object.entries(store);
      for (const [id, obj] of entries) {
        if (!obj || !id) continue;
        const key = table + ':' + id;
        if (!this._contentFr[key]) {
          const snap = {};
          for (const f of fields) snap[f] = obj[f];
          this._contentFr[key] = snap;
        }
        const src = lang === 'fr' ? this._contentFr[key] : ((data[table] || {})[lang] || {})[id];
        for (const f of fields) {
          const v = src && src[f];
          obj[f] = v != null ? v : this._contentFr[key][f];
        }
      }
    };

    try {
      patch(typeof MODULES !== 'undefined' ? MODULES : null, 'modules', ['title', 'goal']);
      patch(typeof BRANCHES !== 'undefined' ? BRANCHES : null, 'branches', ['title', 'subtitle', 'summary']);
      patch(typeof LEVELS !== 'undefined' ? LEVELS : null, 'levels', ['label', 'hint']);
      patch(typeof REF_THEMES !== 'undefined' ? REF_THEMES : null, 'themes', ['label', 'sub']);
      patch(typeof PHASES !== 'undefined' ? PHASES : null, 'phases', ['label', 'short', 'help']);
      // `code` inclus : les commentaires des extraits sont du matériel
      // pédagogique, ils doivent suivre la langue comme le reste.
      patch(typeof JARGON_CARDS !== 'undefined' ? JARGON_CARDS : null, 'jargon', ['title', 'desc', 'code']);
      // Les fiches de référence n'ont pas d'id : leur titre est technique
      // (print(), .split()…), donc stable — il sert de clé.
      // `cat` volontairement absent : c'est la clé de regroupement (voir plus bas).
      patch(typeof REF_CARDS !== 'undefined' ? REF_CARDS : null, 'cards', ['desc'], 'title');

      // La catégorie (`cat`) n'est PAS traduite : c'est la clé de regroupement,
      // les thèmes filtrent les fiches par `t.cats.includes(c.cat)`. Elle reste
      // en français partout. Seul le badge affiché est traduit, au rendu, par
      // libelleCategorie() — voir la greffe « badge de catégorie traduit ».
      //
      // Traduire la clé avait fait disparaître 19 fiches sur 32 hors français :
      // ALL_CARDS est construit une fois au chargement et COPIE les REF_CARDS
      // (`...REF_CARDS.map((c) => ({ ...c }))`), alors qu'il partage les
      // références des JARGON_CARDS. Muter REF_CARDS n'atteignait donc jamais
      // les fiches rendues : leur `cat` restait français pendant que les thèmes
      // passaient en anglais. Seul « Jargon » survivait — le seul mot identique
      // dans les deux langues.

      /* ── Atelier Algo ────────────────────────────────────────────────────
       * Exercices, étapes, palette et blocs sont des DONNÉES, pas du
       * balisage : elles échappaient au catalogue et restaient en français
       * sous un en-tête traduit. Le pseudo-code est du matériel pédagogique —
       * ses mots-clés suivent la langue, comme le placeholder de l'éditeur
       * d'algo (BEGIN / INICIO). */
      patch(typeof EX_STEPS !== 'undefined' ? EX_STEPS : null, 'algoSteps', ['label', 'text']);

      // Palette et blocs sont indexés par position : aucun identifiant.
      const parIndex = (store, table, champs) => {
        const liste = ((data[table] || {})[lang]) || null;
        if (!Array.isArray(store)) return;
        if (!this._contentFr) this._contentFr = {};
        store.forEach((obj, i) => {
          if (!obj) return;
          const cle = table + ':' + i;
          if (!this._contentFr[cle]) {
            const snap = {};
            for (const f of champs) snap[f] = obj[f];
            this._contentFr[cle] = snap;
          }
          const src = lang === 'fr' ? this._contentFr[cle] : (liste ? liste[i] : null);
          for (const f of champs) {
            const v = src && src[f];
            obj[f] = v != null ? v : this._contentFr[cle][f];
          }
        });
      };
      parIndex(typeof PALETTE !== 'undefined' ? PALETTE : null, 'palette', ['label', 'hint']);
      parIndex(typeof MY_BLOCKS !== 'undefined' ? MY_BLOCKS : null, 'myBlocks', ['label', 'hint']);

      if (typeof ALGO_EX !== 'undefined' && Array.isArray(ALGO_EX)) {
        patch(ALGO_EX, 'algoEx', ['title', 'goal', 'solved']);
        // Les étapes propres à un exercice (celles qui ne sont pas EX_STEPS,
        // déjà traduit au-dessus) suivent la même clé, par position.
        for (const ex of ALGO_EX) {
          if (!ex || !Array.isArray(ex.steps)) continue;
          if (typeof EX_STEPS !== 'undefined' && ex.steps === EX_STEPS) continue;
          const tr = (((data.algoEx || {})[lang] || {})[ex.id] || {}).steps;
          if (!this._algoStepsFr) this._algoStepsFr = {};
          if (!this._algoStepsFr[ex.id]) {
            this._algoStepsFr[ex.id] = ex.steps.map((s) => ({ label: s.label, text: s.text }));
          }
          ex.steps.forEach((s, i) => {
            const src = lang === 'fr' ? this._algoStepsFr[ex.id][i] : (tr ? tr[i] : null);
            s.label = (src && src.label) != null ? src.label : this._algoStepsFr[ex.id][i].label;
            s.text = (src && src.text) != null ? src.text : this._algoStepsFr[ex.id][i].text;
          });
        }
      }

      // Message d'accueil du mentor : posé dans l'état initial, donc figé en
      // français au chargement. On ne le retraduit que s'il est resté intact
      // — jamais question d'écraser une vraie conversation.
      if (this.state && Array.isArray(this.state.thread) && this.state.thread.length) {
        const first = this.state.thread[0];
        if (!this._helloFr && first && first.role === 'bot') this._helloFr = first.text;
        if (first && first.role === 'bot' && this._helloFr && first.text === this._helloFr) {
          const translated = this.tUi('mentorHello');
          if (translated && translated !== first.text) {
            const thread = this.state.thread.slice();
            thread[0] = Object.assign({}, first, { text: translated });
            this._helloFr = translated;
            setTimeout(() => this.setState({ thread }), 0);
          }
        }
      }

      // Amorce du terminal : même situation, même garde. On ne la retraduit
      // que si l'élève n'a encore rien exécuté — sa présence seule (deux
      // entrées, la seconde d'id 'o0') suffit à le dire. Sinon on réécrirait
      // une sortie qu'il a vraiment produite.
      if (this.state && Array.isArray(this.state.outputs) && this.state.outputs.length === 2) {
        const amorce = this.state.outputs[1];
        if (amorce && amorce.id === 'o0' && amorce.kind === 'stdout') {
          const traduite = this.tUi('termAmorce');
          if (traduite && traduite !== amorce.text) {
            const outputs = this.state.outputs.slice();
            outputs[1] = Object.assign({}, amorce, { text: traduite });
            setTimeout(() => this.setState({ outputs }), 0);
          }
        }
      }

      // Jalons : OBJ_I18N contient déjà leurs traductions, mais le design ne
      // les appliquait qu'à la carte Objectif — la liste Compétences lisait
      // obj.title brut. On traduit la donnée elle-même : toutes les vues
      // suivent, sans greffer chaque point de rendu.
      if (typeof OBJ_I18N !== 'undefined' && OBJ_I18N) {
        const lists = [];
        if (typeof MILESTONES !== 'undefined' && MILESTONES) lists.push(...Object.values(MILESTONES));
        if (typeof DEFAULT_MILESTONES !== 'undefined') lists.push(DEFAULT_MILESTONES);
        if (typeof PERSO_ALL_JALONS !== 'undefined') lists.push(PERSO_ALL_JALONS);
        if (!this._objFr) this._objFr = {};
        const tr = lang === 'fr' ? null : (OBJ_I18N[lang] || {});
        for (const list of lists) {
          if (!Array.isArray(list)) continue;
          for (const j of list) {
            if (!j || !j.id) continue;
            if (!this._objFr[j.id]) this._objFr[j.id] = { t: j.title, i: j.instruction };
            const e = tr && tr[j.id];
            j.title = (e && e.t) != null ? e.t : this._objFr[j.id].t;
            j.instruction = (e && e.i) != null ? e.i : this._objFr[j.id].i;
          }
        }
      }

      // TIER_LABEL est une table plate id → texte : forme différente des
      // objets ci-dessus, on la traite à part depuis les mêmes traductions.
      if (typeof TIER_LABEL !== 'undefined' && TIER_LABEL) {
        if (!this._tierFr) this._tierFr = Object.assign({}, TIER_LABEL);
        const lv = lang === 'fr' ? null : (data.levels || {})[lang];
        for (const id of Object.keys(this._tierFr)) {
          const t = lv && lv[id] && lv[id].label;
          TIER_LABEL[id] = t != null ? t : this._tierFr[id];
        }
      }
    } catch (e) {
      // Traduction de contenu indisponible : l'interface reste utilisable en
      // français plutôt que de casser le rendu.
      console.warn('[i18n contenu] application impossible :', e);
    }
    this._contentI18nLang = lang;
  }

  /* ── Stripe : la modale Formules devient un vrai tunnel d'achat ──────────
   * Achat = compte requis (le crédit doit atterrir quelque part). Sans config
   * Stripe côté serveur : 501 → message honnête, rien ne casse. */
  billingPick(planId) {
    if (planId === 'free') { this.setState({ billingOpen: false }); return; }
    const plan = planId === 'sub' ? 'sub' : 'pack';
    if (!this._fbUser) {
      this.setState({
        billingOpen: false,
        authOpen: true,
        authError: 'Connectez-vous (ou créez un compte gratuit) pour acheter des coups de main — ils seront liés à votre compte.',
      });
      return;
    }
    this.apiFetch('/api/billing/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan }),
    }).then(async (r) => {
      const d = await r.json().catch(() => null);
      if (r.ok && d && d.url) { window.location.href = d.url; return; }
      this.setState({ billingOpen: false });
      this.say((d && d.error) || 'Paiement indisponible pour le moment — réessayez un peu plus tard.', 'bot', 'Formules');
    }).catch(() => {
      this.setState({ billingOpen: false });
      this.say('Paiement indisponible (hors ligne).', 'bot', 'Formules');
    });
  }

  /** Retour de Stripe Checkout (?checkout=success|cancel) : message + solde.
   *  Le webhook crédite en asynchrone → on rafraîchit le solde en douceur. */
  billingReturn() {
    let q = null;
    try { q = new URLSearchParams(window.location.search).get('checkout'); } catch (e) { return; }
    if (!q) return;
    try { history.replaceState(null, '', window.location.pathname); } catch (e) {}
    if (q === 'success') {
      this.say('Merci pour votre achat ! Vos coups de main arrivent — le solde se met à jour dans quelques secondes.', 'bot', 'Formules');
      let tries = 0;
      const poll = () => { this.accountRefresh(); if ((tries += 1) < 5) this.later(poll, 2500); };
      this.later(poll, 1500);
    } else if (q === 'cancel') {
      this.say("Paiement annulé — rien n'a été débité. La formule gratuite continue, tranquillement.", 'bot', 'Formules');
    }
  }
