// ─────────────────────────────────────────────────────────────────────────────
// Comptes, crédits (« coups de main »), progression et feedback — vague 2.
//
// Modèle : le NAVIGATEUR ne touche jamais Firestore. Firebase côté client sert
// uniquement à s'authentifier ; chaque appel API porte un ID token que ce
// module vérifie (firebase-admin). Toutes les données vivent dans Firestore,
// accédées ici avec les identifiants ambiants du service (ADC) :
//   · sur Cloud Run : automatique (même projet, aucun secret à gérer) ;
//   · en local : `gcloud auth application-default login` (sinon mode dégradé).
//
// Mode dégradé : sans identifiants, chaque fonction échoue proprement
// (AccountUnavailable) — les routes renvoient un statut clair et les appels
// mentor passent SANS décompte : la disponibilité de l'app prime.
//
// Barème (aligné sur la modale Formules) :
//   invité        GUEST_DAILY / jour par IP hachée — 15 par défaut, réglable
//                 par la variable d'environnement GUEST_DAILY_LIMIT
//   compte free   10 / JOUR, non cumulables (au jour et pas au mois : l'usage
//                 d'un débutant est en rafales, un plafond mensuel punit la
//                 séance où le mentor sert le plus)
//   crédits payés cumulables, sans expiration (abonnement +1500/mois, pack +300)
//   primes        +20 inscription (e-mail vérifié), +5 premier jalon franchi
//                 seul, +1 note — une fois chacune
//   feedback      +3 par retour utile (LLM), +10 si bug reproductible,
//                 plafond mensuel 30, jamais fondé sur la positivité du ton.
// ─────────────────────────────────────────────────────────────────────────────
import { createHash } from 'node:crypto';
import { generateLiveText, getLiveProvider, parseGeminiJson } from './core.js';

type Firestore = import('firebase-admin/firestore').Firestore;

export class AccountUnavailable extends Error {
  constructor(msg = 'Comptes indisponibles (Firestore/ADC non configurés)') {
    super(msg);
    this.name = 'AccountUnavailable';
  }
}

/** Erreur d'INFRASTRUCTURE (ADC absent, projet indétectable, Firestore
 *  inaccessible) — à distinguer d'un jeton simplement invalide. Source de
 *  vérité unique, partagée avec les routes (server.ts). Piège documenté :
 *  initializeApp/getFirestore ne contactent pas le réseau, l'échec ADC ne
 *  survient qu'au premier vrai appel (ex. verifyIdToken → « Unable to detect
 *  a Project Id ») — il doit devenir un 503, jamais un 401. */
const INFRA_RE = /credential|application default|metadata|UNAUTHENTICATED|PERMISSION_DENIED|could not load|project.?id|GOOGLE_CLOUD_PROJECT|NOT_FOUND|does not exist/i;
export function isInfrastructureError(err: unknown): boolean {
  if (err instanceof AccountUnavailable) return true;
  return INFRA_RE.test(err instanceof Error ? err.message : String(err));
}

// ── Initialisation paresseuse de firebase-admin ─────────────────────────────
let dbPromise: Promise<Firestore> | null = null;
function getDb(): Promise<Firestore> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const { initializeApp, getApps, applicationDefault, cert } = await import('firebase-admin/app');
      const { getFirestore } = await import('firebase-admin/firestore');
      /* Deux chemins d'identification, et l'ordre compte.
       *
       * `applicationDefault()` lit un FICHIER désigné par
       * GOOGLE_APPLICATION_CREDENTIALS : parfait en local et sur Cloud Run, mais
       * une fonction Vercel n'a pas de fichier à désigner. On accepte donc aussi
       * un compte de service passé par variables — le seul moyen d'avoir
       * Firestore en production serverless.
       *
       * La clé privée traverse l'environnement avec ses sauts de ligne
       * échappés : les tableaux de bord ne gardent pas les retours à la ligne
       * bruts. D'où le remplacement, sans lequel l'initialisation échoue sur
       * une erreur de format PEM parfaitement opaque. */
      const projectId = process.env.FIREBASE_PROJECT_ID;
      const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
      const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');
      const credential = projectId && clientEmail && privateKey
        ? cert({ projectId, clientEmail, privateKey })
        : applicationDefault();
      const app = getApps()[0] ?? initializeApp({ credential });
      const db = getFirestore(app);
      db.settings({ ignoreUndefinedProperties: true });
      return db;
    })().catch((err) => {
      dbPromise = null; // retente au prochain appel (ADC peut arriver plus tard)
      throw new AccountUnavailable(err?.message);
    });
  }
  return dbPromise;
}

// ── Vérification du jeton Firebase (Authorization: Bearer <idToken>) ────────
/* `emailVerified` conditionne la prime d'inscription : sans elle, la prime se
 * combine au quota invité pour donner une ferme à comptes jetables. */
export type AuthedUser = { uid: string; email: string | null; emailVerified: boolean };

export async function verifyBearer(authorization?: string): Promise<AuthedUser | null> {
  const m = /^Bearer (.+)$/.exec(authorization || '');
  if (!m) return null;
  try {
    await getDb(); // garantit l'app admin initialisée
    const { getAuth } = await import('firebase-admin/auth');
    const decoded = await getAuth().verifyIdToken(m[1]);
    return { uid: decoded.uid, email: decoded.email ?? null, emailVerified: !!decoded.email_verified };
  } catch (err) {
    // Infrastructure en panne ≠ utilisateur non connecté : rejeter en 503,
    // sinon un porteur de jeton VALIDE reçoit un 401 mensonger.
    if (isInfrastructureError(err)) {
      throw err instanceof AccountUnavailable
        ? err
        : new AccountUnavailable(err instanceof Error ? err.message : String(err));
    }
    return null; // jeton réellement invalide/expiré → non connecté
  }
}

// ── Profil et solde ─────────────────────────────────────────────────────────
/* Quota gratuit au JOUR, pas au mois. L'usage d'un débutant est en rafales :
 * rien pendant une semaine, puis six questions le soir où il bloque. Un
 * plafond mensuel punit exactement la séance où le mentor sert le plus, et
 * l'élève garde de l'app le souvenir qu'elle s'est arrêtée là. Une allocation
 * quotidienne se recharge seule et borne l'abus aussi bien. */
const FREE_DAILY = 10;

/* Quota invité réglable SANS redéploiement du code (variable d'environnement
 * du service). Sert à ouvrir grand pendant la fenêtre du jury : un évaluateur
 * qui explore dix minutes ne doit pas finir sur un mur. */
const GUEST_DAILY = Math.max(1, Number(process.env.GUEST_DAILY_LIMIT) || 15);

/* Plafond technique de l'abonnement, DÉCLARÉ dans la grille tarifaire. Pas
 * « illimité » : annoncer illimité avec une limite cachée est une pratique
 * commerciale trompeuse. Chiffre choisi très au-dessus d'un usage intensif
 * (50/jour tous les jours), donc jamais atteint en pratique. */
const SUB_MONTHLY = 1500;
const PACK_CREDITS = 300;

const FEEDBACK_MONTHLY_CAP = 30;

/* Crédits gagnés. Règle : ne récompenser que ce qu'un robot ne peut pas
 * produire, et chaque prime UNE SEULE FOIS (trace dans doc.bonus). Le chemin
 * le plus rapide vers les crédits doit rester d'apprendre Python, jamais de
 * cliquer — d'où des montants faibles pour les gestes à un clic. */
export const BONUS = {
  signup: 20,          // compte créé ET e-mail vérifié : l'action la plus utile
  firstMilestone: 5,   // premier jalon validé : récompense l'apprentissage
  rating: 1,           // une note, c'est un clic : ça ne vaut pas un retour écrit
} as const;
export type BonusKind = keyof typeof BONUS;

/* ── Accès jury ───────────────────────────────────────────────────────────────
 * Le règlement du concours impose de rendre le produit accessible « free of
 * charge and WITHOUT ANY RESTRICTION » aux organisateurs et aux jurés jusqu'à
 * la fin de la période de jugement (15 septembre 2026). Un quota journalier
 * est une restriction : il faut donc une voie sans compteur.
 *
 * Choix de conception, et il compte : c'est une EXEMPTION NOMMÉE, pas un solde
 * gonflé. Créditer un gros `paidBalance` reviendrait à inscrire des crédits
 * « achetés » qui n'ont jamais été payés — dans les données mêmes qui servent
 * à produire les preuves de revenus du dossier. On ne fabrique pas de faux
 * chiffre d'affaires pour contourner un compteur.
 *
 * Piloté par variable d'environnement : révocable après le jugement sans
 * redéployer, et aucune adresse de juré n'entre dans le dépôt.
 *   gcloud run services update aissistant --region europe-west1 \
 *     --update-env-vars JUDGE_EMAILS=jury@exemple.com
 * ──────────────────────────────────────────────────────────────────────────── */
const normaliserEmail = (e: string | null | undefined): string => (e || '').trim().toLowerCase();

/** Pure et testable : cet e-mail figure-t-il dans la liste d'exemption ? */
export function estJure(email: string | null | undefined, liste: string | undefined): boolean {
  const cible = normaliserEmail(email);
  if (!cible) return false;
  return (liste || '')
    .split(',')
    .map(normaliserEmail)
    .filter(Boolean)
    .includes(cible);
}

export type UserDoc = {
  email: string | null;
  plan: 'free' | 'sub';
  paidBalance: number;      // crédits achetés/abonnement — cumulables
  freeUsed: number;         // consommation du quota gratuit du JOUR
  freeDay: string;          // 'YYYY-MM-DD' du compteur ci-dessus
  fbAwarded: number;        // crédits feedback accordés ce mois
  fbMonth: string;
  bonus?: Partial<Record<BonusKind, number>>; // primes déjà accordées, une fois chacune
  createdAt: number;
  stripeCustomerId?: string; // mapping client Stripe ↔ compte (renouvellements)
  progress?: unknown;
  progressUpdatedAt?: number;
};

const monthKey = () => new Date().toISOString().slice(0, 7);
const dayKey = () => new Date().toISOString().slice(0, 10);

export function freshUser(email: string | null): UserDoc {
  return {
    email,
    plan: 'free',
    paidBalance: 0,
    freeUsed: 0,
    freeDay: dayKey(),
    fbAwarded: 0,
    fbMonth: monthKey(),
    createdAt: Date.now(),
  };
}

/** Remet les compteurs périodiques à zéro : le quota gratuit au changement de
 *  JOUR, le plafond feedback au changement de MOIS. Les crédits payés et les
 *  primes ne bougent jamais.
 *
 *  Migration : les comptes créés sous l'ancien barème mensuel portent
 *  `freeMonth` et pas `freeDay` — la comparaison échoue, le quota du jour
 *  repart donc à zéro. C'est le sens voulu, et c'est généreux dans le bon
 *  sens : personne ne perd de quota au passage. */
export function rollPeriodes(u: UserDoc, dk: string = dayKey(), mk: string = monthKey()): UserDoc {
  if (u.freeDay !== dk) { u.freeDay = dk; u.freeUsed = 0; }
  if (u.fbMonth !== mk) { u.fbMonth = mk; u.fbAwarded = 0; }
  return u;
}

export function balanceOf(u: UserDoc): number {
  return Math.max(0, FREE_DAILY - u.freeUsed) + u.paidBalance;
}

/** Accorde une prime, une seule fois par compte. Pure et testable : renvoie le
 *  montant à créditer (0 si déjà accordée) et marque le document. */
export function appliquerBonus(u: UserDoc, kind: BonusKind): number {
  const deja = (u.bonus || {})[kind];
  if (deja) return 0;
  const montant = BONUS[kind];
  u.bonus = { ...(u.bonus || {}), [kind]: montant };
  u.paidBalance += montant; // cumulable et sans expiration, comme un crédit acheté
  return montant;
}

export async function getProfile(user: AuthedUser) {
  const db = await getDb();
  const ref = db.collection('users').doc(user.uid);
  const snap = await ref.get();
  let doc = (snap.exists ? (snap.data() as UserDoc) : freshUser(user.email));
  doc = rollPeriodes(doc);
  /* Prime d'inscription accordée ici plutôt qu'à la création du compte : c'est
   * le premier endroit où l'on VOIT le jeton, donc où l'on sait si l'e-mail a
   * été vérifié. Un compte créé aujourd'hui et vérifié demain touche sa prime
   * demain, au premier chargement — c'est le comportement voulu. */
  const primeInscription = user.emailVerified ? appliquerBonus(doc, 'signup') : 0;
  await ref.set(doc, { merge: true });
  // Le jury voit un compte sans compteur — et le sait, plutôt que de découvrir
  // un solde qui ne bouge pas et de se demander si l'app est cassée.
  const jure = estJure(user.email, process.env.JUDGE_EMAILS);
  return {
    uid: user.uid,
    email: doc.email,
    plan: jure ? 'judge' : doc.plan,
    judge: jure || undefined,
    balance: balanceOf(doc),
    freeRemaining: Math.max(0, FREE_DAILY - doc.freeUsed),
    paidBalance: doc.paidBalance,
    dailyLimit: FREE_DAILY,
    bonus: doc.bonus || {},
    justAwarded: primeInscription || undefined,
    emailVerified: user.emailVerified,
  };
}

// ── Quota invité ────────────────────────────────────────────────────────────
// Clé du quota : jour + IP hachée (aucune IP en clair en base). UNE seule
// définition, partagée par le décompte et par la lecture : deux calculs
// séparés finissent toujours par diverger, et le solde annoncé porterait
// alors sur une autre clé que celle réellement appliquée.
function guestDocId(ip: string): string {
  const iphash = createHash('sha256').update('aissistant:' + ip).digest('hex').slice(0, 24);
  return `${dayKey()}_${iphash}`;
}

/** Solde d'un invité, EN LECTURE SEULE — ne décompte rien.
 *  Sans cet appel l'interface n'avait aucun moyen de connaître le quota
 *  restant sans en dépenser un : elle affichait donc la valeur de maquette
 *  (27) et refusait au 6e essai. */
export async function guestStatus(ip: string): Promise<{
  plan: 'guest'; guest: true; balance: number; dailyLimit: number;
}> {
  const db = await getDb();
  const snap = await db.collection('guestQuota').doc(guestDocId(ip)).get();
  const used = snap.exists ? Number(snap.data()!.used) || 0 : 0;
  return {
    plan: 'guest',
    guest: true,
    balance: Math.max(0, GUEST_DAILY - used),
    dailyLimit: GUEST_DAILY,
  };
}

// ── Décompte d'un coup de main ──────────────────────────────────────────────
// Renvoie { allowed, balance } ; balance = solde restant APRÈS décompte.
export async function consumeCredit(user: AuthedUser | null, ip: string):
  Promise<{ allowed: boolean; balance: number; reason?: string }> {
  // Jury : aucun décompte, aucune écriture. Placé AVANT toute transaction pour
  // qu'un juré ne laisse aucune trace dans les compteurs — ses essais ne
  // doivent fausser ni les quotas ni les relevés d'usage du dossier.
  if (user && estJure(user.email, process.env.JUDGE_EMAILS)) {
    return { allowed: true, balance: Number.MAX_SAFE_INTEGER };
  }

  const db = await getDb();

  if (!user) {
    // Invité : quota journalier par IP (hachée — pas d'IP en clair en base).
    const ref = db.collection('guestQuota').doc(guestDocId(ip));
    return db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const used = snap.exists ? Number(snap.data()!.used) || 0 : 0;
      if (used >= GUEST_DAILY) {
        return { allowed: false, balance: 0, reason: 'guest-quota' };
      }
      tx.set(ref, { used: used + 1, day: dayKey() }, { merge: true });
      return { allowed: true, balance: GUEST_DAILY - used - 1 };
    });
  }

  const ref = db.collection('users').doc(user.uid);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    let doc = snap.exists ? (snap.data() as UserDoc) : freshUser(user.email);
    doc = rollPeriodes(doc);
    if (doc.freeUsed < FREE_DAILY) {
      doc.freeUsed += 1;
    } else if (doc.paidBalance > 0) {
      doc.paidBalance -= 1;
    } else {
      tx.set(ref, doc, { merge: true });
      return { allowed: false, balance: 0, reason: 'no-credits' };
    }
    tx.set(ref, doc, { merge: true });
    return { allowed: true, balance: balanceOf(doc) };
  });
}

export async function refundCredit(user: AuthedUser | null): Promise<void> {
  // Appel LLM parti en repli hors-ligne → on rend le crédit (best-effort).
  if (!user) return;
  try {
    const db = await getDb();
    const ref = db.collection('users').doc(user.uid);
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) return;
      const doc = rollPeriodes(snap.data() as UserDoc);
      if (doc.freeUsed > 0) doc.freeUsed -= 1;
      else doc.paidBalance += 1;
      tx.set(ref, doc, { merge: true });
    });
  } catch { /* best-effort */ }
}

// ── Progression ─────────────────────────────────────────────────────────────
/** Un jalon validé SEUL, sans l'aide de l'IA, est-il présent ? `doneAssisted`
 *  liste ceux dont l'élève a lu la solution : les primer reviendrait à payer
 *  quelqu'un pour cliquer « Montre-moi la solution ». */
export function premierJalonAtteint(data: unknown): boolean {
  const p = data as { doneIds?: unknown; doneAssisted?: unknown } | null;
  if (!p || !Array.isArray(p.doneIds)) return false;
  const assistes = new Set(Array.isArray(p.doneAssisted) ? p.doneAssisted : []);
  return p.doneIds.some((id) => !assistes.has(id));
}

export async function saveProgress(user: AuthedUser, data: unknown): Promise<number> {
  const raw = JSON.stringify(data ?? {});
  if (raw.length > 64_000) throw new Error('Progression trop volumineuse');
  const db = await getDb();
  const ref = db.collection('users').doc(user.uid);
  const progress = JSON.parse(raw);

  // Prime au premier jalon franchi seul. Dans la même transaction que
  // l'écriture : deux sauvegardes concurrentes ne doivent pas la verser deux
  // fois — `appliquerBonus` est idempotent, la transaction rend le contrôle
  // atomique.
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const doc = snap.exists ? rollPeriodes(snap.data() as UserDoc) : freshUser(user.email);
    const prime = premierJalonAtteint(progress) ? appliquerBonus(doc, 'firstMilestone') : 0;
    tx.set(ref, { ...doc, progress, progressUpdatedAt: Date.now() }, { merge: true });
    return prime;
  });
}

export async function loadProgress(user: AuthedUser): Promise<unknown> {
  const db = await getDb();
  const snap = await db.collection('users').doc(user.uid).get();
  return snap.exists ? (snap.data() as UserDoc).progress ?? null : null;
}

// ── Feedback : stockage + modération LLM + crédits ──────────────────────────
// La règle produit : on récompense L'ACTE de répondre (utile, sincère),
// JAMAIS la positivité — le prompt l'exige explicitement.
export type FeedbackReview = {
  useful: boolean;
  reproducible_bug: boolean;
  abuse: boolean;
  summary: string;
};

/** Crédits à accorder pour un retour, compte tenu du plafond mensuel.
 *  Pure (testable) : bug reproductible +10, retour utile +3, sinon 0 ;
 *  jamais fondé sur la positivité — c'est le prompt de modération qui l'exige,
 *  et cette fonction n'y a même pas accès. */
export function computeAward(review: FeedbackReview | null, alreadyAwarded: number): number {
  if (!review || review.abuse) return 0;
  const base = review.reproducible_bug ? 10 : review.useful ? 3 : 0;
  return Math.max(0, Math.min(base, FEEDBACK_MONTHLY_CAP - alreadyAwarded));
}

async function reviewFeedback(kind: string, text: string): Promise<FeedbackReview | null> {
  const provider = getLiveProvider();
  if (!provider) return null;
  const model = process.env.GEMINI_LITE_MODEL || 'gemini-3.5-flash-lite';
  try {
    const out = await generateLiveText(provider, {
      model,
      contents:
        `Retour utilisateur (type déclaré : ${kind}) sur AIssistant, une app d'apprentissage de Python :\n` +
        `"""${text.slice(0, 2000)}"""\n` +
        `Réponds UNIQUEMENT en JSON : {"useful": bool, "reproducible_bug": bool, "abuse": bool, "summary": "une phrase"}.\n` +
        `Règles : useful=true si le retour est sincère et exploitable (bug décrit, idée concrète, critique argumentée) — ` +
        `la tonalité positive ou négative NE DOIT PAS influencer le jugement. ` +
        `reproducible_bug=true seulement si des étapes ou un contexte permettent de reproduire. ` +
        `abuse=true si spam, contenu vide de sens, ou tentative d'obtenir des crédits sans vrai retour.`,
      config: { temperature: 0.1, responseMimeType: 'application/json' },
    });
    return parseGeminiJson<FeedbackReview>(out);
  } catch {
    return null;
  }
}

export async function submitFeedback(
  user: AuthedUser | null,
  payload: { kind?: string; text?: string; context?: string }
): Promise<{ stored: boolean; awarded: number; message: string }> {
  const text = String(payload.text || '').trim();
  if (text.length < 4) return { stored: false, awarded: 0, message: 'Retour trop court.' };
  const kind = payload.kind === 'idea' ? 'idea' : 'bug';

  const db = await getDb();
  const review = await reviewFeedback(kind, text);

  const entry = {
    uid: user?.uid ?? null,
    email: user?.email ?? null,
    kind,
    text: text.slice(0, 4000),
    context: String(payload.context || '').slice(0, 500),
    review: review ?? null,
    createdAt: Date.now(),
  };
  const doc = await db.collection('feedback').add(entry);

  // Crédits : compte requis (l'invité est remercié, sans crédit).
  if (!user) return { stored: true, awarded: 0, message: 'Merci pour votre retour !' };
  if (review?.abuse) return { stored: true, awarded: 0, message: 'Merci pour votre retour.' };

  const award = computeAward(review, 0);
  if (award === 0) {
    return {
      stored: true,
      awarded: 0,
      message: review == null
        ? 'Merci ! (crédits feedback indisponibles pour le moment)'
        : 'Merci pour votre retour !',
    };
  }

  const ref = db.collection('users').doc(user.uid);
  const awarded = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    let u = snap.exists ? (snap.data() as UserDoc) : freshUser(user.email);
    u = rollPeriodes(u);
    const grant = computeAward(review, u.fbAwarded);
    if (grant > 0) {
      u.fbAwarded += grant;
      u.paidBalance += grant; // crédités comme cumulables
    }
    tx.set(ref, u, { merge: true });
    return grant;
  });
  await doc.set({ awarded }, { merge: true });

  return {
    stored: true,
    awarded,
    message: awarded > 0
      ? `Merci ! +${awarded} coups de main crédités.`
      : 'Merci pour votre retour ! (plafond mensuel de crédits feedback atteint)',
  };
}

// ── Stripe (préparé, gardé derrière la config) ──────────────────────────────
export function stripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}

export async function createCheckout(
  user: AuthedUser,
  plan: 'sub' | 'pack',
  origin: string
): Promise<{ url: string }> {
  if (!stripeConfigured()) throw new Error('Stripe non configuré (STRIPE_SECRET_KEY manquant)');
  const { default: Stripe } = await import('stripe');
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY as string);
  const price = plan === 'sub' ? process.env.STRIPE_PRICE_SUB : process.env.STRIPE_PRICE_PACK;
  if (!price) throw new Error(`Prix Stripe manquant (${plan === 'sub' ? 'STRIPE_PRICE_SUB' : 'STRIPE_PRICE_PACK'})`);
  const session = await stripe.checkout.sessions.create({
    mode: plan === 'sub' ? 'subscription' : 'payment',
    line_items: [{ price, quantity: 1 }],
    success_url: `${origin}/v3/?checkout=success`,
    cancel_url: `${origin}/v3/?checkout=cancel`,
    client_reference_id: user.uid,
    customer_email: user.email ?? undefined,
    metadata: { uid: user.uid },
    // L'uid voyage aussi avec l'abonnement : les invoice.paid des
    // renouvellements savent qui créditer même sans lookup client.
    ...(plan === 'sub' ? { subscription_data: { metadata: { uid: user.uid } } } : {}),
  });
  return { url: session.url as string };
}

// ── Décideur webhook (pur, testé unitairement) ──────────────────────────────
// Règle anti-double-crédit : les +500 de l'abonnement passent UNIQUEMENT par
// invoice.paid (qui couvre la première facture ET les renouvellements) ;
// checkout.session.completed(subscription) ne fait qu'activer le plan.
export type StripeAction =
  | { kind: 'pack'; uid: string; customer: string | null }
  | { kind: 'sub-start'; uid: string; customer: string | null }
  | { kind: 'sub-credit'; customer: string | null; uid: string | null }
  | { kind: 'sub-end'; customer: string }
  | { kind: 'ignore'; reason: string };

export function decideStripeAction(event: { type: string; data: { object: any } }): StripeAction {
  const o = (event.data && event.data.object) || {};
  if (event.type === 'checkout.session.completed') {
    const uid = o.client_reference_id || (o.metadata && o.metadata.uid) || null;
    if (!uid) return { kind: 'ignore', reason: 'checkout sans uid' };
    const customer = typeof o.customer === 'string' ? o.customer : null;
    return o.mode === 'subscription'
      ? { kind: 'sub-start', uid, customer }
      : { kind: 'pack', uid, customer };
  }
  if (event.type === 'invoice.paid') {
    const uid =
      (o.subscription_details && o.subscription_details.metadata && o.subscription_details.metadata.uid) ||
      (o.parent && o.parent.subscription_details && o.parent.subscription_details.metadata && o.parent.subscription_details.metadata.uid) ||
      (o.lines && o.lines.data && o.lines.data[0] && o.lines.data[0].metadata && o.lines.data[0].metadata.uid) ||
      null;
    const customer = typeof o.customer === 'string' ? o.customer : null;
    if (!uid && !customer) return { kind: 'ignore', reason: 'invoice sans uid ni customer' };
    return { kind: 'sub-credit', customer, uid };
  }
  if (event.type === 'customer.subscription.deleted') {
    const customer = typeof o.customer === 'string' ? o.customer : '';
    if (!customer) return { kind: 'ignore', reason: 'subscription sans customer' };
    return { kind: 'sub-end', customer };
  }
  return { kind: 'ignore', reason: event.type };
}

export async function handleStripeWebhook(rawBody: Buffer, signature: string): Promise<void> {
  const { default: Stripe } = await import('stripe');
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY as string);
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) throw new Error('STRIPE_WEBHOOK_SECRET manquant');
  const event = stripe.webhooks.constructEvent(rawBody, signature, secret);
  const db = await getDb();

  // Idempotence : Stripe rejoue les webhooks en cas de doute — un événement
  // ne doit créditer qu'UNE fois. create() échoue si le doc existe déjà.
  try {
    await db.collection('stripeEvents').doc(event.id).create({ type: event.type, at: Date.now() });
  } catch {
    return; // déjà traité
  }

  const action = decideStripeAction(event as { type: string; data: { object: unknown } });
  const byUid = (uid: string) => db.collection('users').doc(uid);
  const refFor = async (uid: string | null, customer: string | null) => {
    if (uid) return byUid(uid);
    if (!customer) return null;
    const snap = await db.collection('users').where('stripeCustomerId', '==', customer).limit(1).get();
    return snap.empty ? null : snap.docs[0].ref;
  };

  switch (action.kind) {
    case 'pack': {
      await db.runTransaction(async (tx) => {
        const ref = byUid(action.uid);
        const snap = await tx.get(ref);
        let u = snap.exists ? (snap.data() as UserDoc) : freshUser(null);
        u = rollPeriodes(u);
        u.paidBalance += PACK_CREDITS;
        if (action.customer) u.stripeCustomerId = action.customer;
        tx.set(ref, u, { merge: true });
      });
      return;
    }
    case 'sub-start': {
      // Active le plan et mémorise le client — les +500 arrivent par invoice.paid.
      await byUid(action.uid).set(
        { plan: 'sub', ...(action.customer ? { stripeCustomerId: action.customer } : {}) },
        { merge: true }
      );
      return;
    }
    case 'sub-credit': {
      const ref = await refFor(action.uid, action.customer);
      if (!ref) {
        console.error('[stripe] invoice.paid sans compte identifiable', action.customer);
        return;
      }
      await db.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        let u = snap.exists ? (snap.data() as UserDoc) : freshUser(null);
        u = rollPeriodes(u);
        u.plan = 'sub';
        u.paidBalance += SUB_MONTHLY;
        if (action.customer) u.stripeCustomerId = action.customer;
        tx.set(ref, u, { merge: true });
      });
      return;
    }
    case 'sub-end': {
      const ref = await refFor(null, action.customer);
      if (ref) await ref.set({ plan: 'free' }, { merge: true });
      return;
    }
    default:
      return;
  }
}
