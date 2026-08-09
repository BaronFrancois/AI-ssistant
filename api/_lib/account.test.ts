// Tests de la logique pure des comptes/crédits (vague 2).
// Les transactions Firestore elles-mêmes sont exercées en intégration ;
// ici on verrouille le barème : solde, roulement des périodes, primes,
// plafond feedback.
import { describe, expect, it } from 'vitest';
import {
  AccountUnavailable,
  appliquerBonus,
  balanceOf,
  BONUS,
  computeAward,
  decideStripeAction,
  estJure,
  freshUser,
  isInfrastructureError,
  premierJalonAtteint,
  rollPeriodes,
  type FeedbackReview,
  type UserDoc,
} from './account.js';

const review = (over: Partial<FeedbackReview> = {}): FeedbackReview => ({
  useful: true,
  reproducible_bug: false,
  abuse: false,
  summary: 'test',
  ...over,
});

describe('balanceOf', () => {
  it('compte 10 coups de main gratuits par jour sur un compte neuf', () => {
    expect(balanceOf(freshUser('a@b.fr'))).toBe(10);
  });

  it('additionne quota gratuit restant et crédits payés', () => {
    const u = { ...freshUser(null), freeUsed: 4, paidBalance: 300 };
    expect(balanceOf(u)).toBe(6 + 300);
  });

  it('ne passe jamais le gratuit en négatif', () => {
    const u = { ...freshUser(null), freeUsed: 45, paidBalance: 7 };
    expect(balanceOf(u)).toBe(7);
  });
});

describe('rollPeriodes', () => {
  it('ne touche à rien dans le même jour et le même mois', () => {
    const u = { ...freshUser(null), freeUsed: 9, fbAwarded: 6, freeDay: '2026-08-09', fbMonth: '2026-08' };
    const r = rollPeriodes(u, '2026-08-09', '2026-08');
    expect(r.freeUsed).toBe(9);
    expect(r.fbAwarded).toBe(6);
  });

  it('remet le quota gratuit à zéro au changement de JOUR, sans toucher au feedback', () => {
    const u = { ...freshUser(null), freeUsed: 10, fbAwarded: 12, paidBalance: 120, freeDay: '2026-08-09', fbMonth: '2026-08' };
    const r = rollPeriodes(u, '2026-08-10', '2026-08');
    expect(r.freeUsed).toBe(0);
    expect(r.freeDay).toBe('2026-08-10');
    expect(r.fbAwarded).toBe(12);   // plafond feedback : mensuel, pas quotidien
    expect(r.paidBalance).toBe(120); // les crédits payés n'expirent pas
  });

  it('remet le plafond feedback à zéro au changement de MOIS', () => {
    const u = { ...freshUser(null), fbAwarded: 30, freeDay: '2026-08-31', fbMonth: '2026-08' };
    const r = rollPeriodes(u, '2026-09-01', '2026-09');
    expect(r.fbAwarded).toBe(0);
  });

  it('migre un compte de l’ancien barème mensuel sans lui faire perdre de quota', () => {
    // Document d'avant : `freeMonth`, pas de `freeDay`.
    const ancien = { ...freshUser(null), freeUsed: 30, fbMonth: '2026-08' } as UserDoc;
    delete (ancien as Partial<UserDoc>).freeDay;
    const r = rollPeriodes(ancien, '2026-08-10', '2026-08');
    expect(r.freeUsed).toBe(0);
    expect(r.freeDay).toBe('2026-08-10');
  });
});

describe('appliquerBonus — chaque prime une seule fois', () => {
  it('crédite le montant du barème et le marque', () => {
    const u = freshUser('a@b.fr');
    expect(appliquerBonus(u, 'signup')).toBe(BONUS.signup);
    expect(u.paidBalance).toBe(BONUS.signup);
    expect(u.bonus?.signup).toBe(BONUS.signup);
  });

  it('ne recrédite jamais la même prime', () => {
    const u = freshUser('a@b.fr');
    appliquerBonus(u, 'signup');
    expect(appliquerBonus(u, 'signup')).toBe(0);
    expect(u.paidBalance).toBe(BONUS.signup);
  });

  it('les primes sont indépendantes les unes des autres', () => {
    const u = freshUser('a@b.fr');
    appliquerBonus(u, 'signup');
    expect(appliquerBonus(u, 'firstMilestone')).toBe(BONUS.firstMilestone);
    expect(u.paidBalance).toBe(BONUS.signup + BONUS.firstMilestone);
  });

  it('la prime survit au roulement de période — ce n’est pas un quota', () => {
    const u = freshUser('a@b.fr');
    appliquerBonus(u, 'signup');
    const r = rollPeriodes(u, '2026-12-25', '2026-12');
    expect(r.paidBalance).toBe(BONUS.signup);
    expect(r.bonus?.signup).toBe(BONUS.signup);
  });
});

describe('estJure — exemption nommée pour l’évaluation', () => {
  it('faux sans liste ou sans e-mail', () => {
    expect(estJure('a@b.fr', undefined)).toBe(false);
    expect(estJure('a@b.fr', '')).toBe(false);
    expect(estJure(null, 'a@b.fr')).toBe(false);
    expect(estJure('', 'a@b.fr')).toBe(false);
  });

  it('vrai pour une adresse listée, insensible à la casse et aux espaces', () => {
    expect(estJure('Jury@Exemple.com', ' jury@exemple.com ')).toBe(true);
    expect(estJure('jury@exemple.com', 'a@b.fr, JURY@EXEMPLE.COM ,c@d.fr')).toBe(true);
  });

  it('faux pour une adresse absente — pas de correspondance partielle', () => {
    expect(estJure('autre@exemple.com', 'jury@exemple.com')).toBe(false);
    expect(estJure('jury@exemple.com.attaquant.fr', 'jury@exemple.com')).toBe(false);
    expect(estJure('ury@exemple.com', 'jury@exemple.com')).toBe(false);
  });

  it('ignore les entrées vides de la liste', () => {
    expect(estJure('a@b.fr', ',, ,')).toBe(false);
    expect(estJure('a@b.fr', 'a@b.fr,,')).toBe(true);
  });
});

describe('premierJalonAtteint — ne prime que le travail fait seul', () => {
  it('faux sans progression', () => {
    expect(premierJalonAtteint(null)).toBe(false);
    expect(premierJalonAtteint({})).toBe(false);
    expect(premierJalonAtteint({ doneIds: [] })).toBe(false);
  });

  it('vrai dès un jalon validé sans aide', () => {
    expect(premierJalonAtteint({ doneIds: ['a'], doneAssisted: [] })).toBe(true);
  });

  it('faux si le seul jalon fait l’a été en lisant la solution', () => {
    expect(premierJalonAtteint({ doneIds: ['a'], doneAssisted: ['a'] })).toBe(false);
  });

  it('vrai si au moins un jalon sur plusieurs a été fait seul', () => {
    expect(premierJalonAtteint({ doneIds: ['a', 'b'], doneAssisted: ['a'] })).toBe(true);
  });
});

describe('isInfrastructureError — 503 vs 401', () => {
  it('ADC absent (« Unable to detect a Project Id ») → infrastructure', () => {
    expect(isInfrastructureError(new Error('Unable to detect a Project Id in the current environment.'))).toBe(true);
  });

  it('identifiants par défaut introuvables → infrastructure', () => {
    expect(isInfrastructureError(new Error('Could not load the default credentials'))).toBe(true);
  });

  it('AccountUnavailable → infrastructure', () => {
    expect(isInfrastructureError(new AccountUnavailable())).toBe(true);
  });

  it('jeton expiré → PAS infrastructure (doit rester un 401)', () => {
    expect(isInfrastructureError(new Error('Firebase ID token has expired. Get a fresh ID token and try again.'))).toBe(false);
  });

  it('jeton mal formé → PAS infrastructure', () => {
    expect(isInfrastructureError(new Error('Decoding Firebase ID token failed. Make sure you passed the entire string.'))).toBe(false);
  });
});

describe('decideStripeAction — pas de double crédit', () => {
  const ev = (type: string, object: Record<string, unknown>) => ({ type, data: { object } });

  it('pack payé → +300 pour le uid du checkout', () => {
    const a = decideStripeAction(ev('checkout.session.completed', { mode: 'payment', client_reference_id: 'u1', customer: 'cus_1' }));
    expect(a).toEqual({ kind: 'pack', uid: 'u1', customer: 'cus_1' });
  });

  it('checkout abonnement → active le plan SANS créditer (invoice.paid s\'en charge)', () => {
    const a = decideStripeAction(ev('checkout.session.completed', { mode: 'subscription', client_reference_id: 'u1', customer: 'cus_1' }));
    expect(a.kind).toBe('sub-start');
  });

  it('invoice.paid → +500 via l\'uid des métadonnées d\'abonnement', () => {
    const a = decideStripeAction(ev('invoice.paid', { customer: 'cus_1', subscription_details: { metadata: { uid: 'u1' } } }));
    expect(a).toEqual({ kind: 'sub-credit', customer: 'cus_1', uid: 'u1' });
  });

  it('invoice.paid sans métadonnées → retombe sur le customer', () => {
    const a = decideStripeAction(ev('invoice.paid', { customer: 'cus_9' }));
    expect(a).toEqual({ kind: 'sub-credit', customer: 'cus_9', uid: null });
  });

  it('abonnement résilié → retour au plan gratuit', () => {
    const a = decideStripeAction(ev('customer.subscription.deleted', { customer: 'cus_1' }));
    expect(a).toEqual({ kind: 'sub-end', customer: 'cus_1' });
  });

  it('checkout sans uid ou événement inconnu → ignoré', () => {
    expect(decideStripeAction(ev('checkout.session.completed', { mode: 'payment' })).kind).toBe('ignore');
    expect(decideStripeAction(ev('charge.refunded', {})).kind).toBe('ignore');
  });
});

describe('computeAward — barème feedback', () => {
  it('modération indisponible → aucun crédit', () => {
    expect(computeAward(null, 0)).toBe(0);
  });

  it('abus → aucun crédit, même si « utile »', () => {
    expect(computeAward(review({ abuse: true }), 0)).toBe(0);
  });

  it('retour utile → +3', () => {
    expect(computeAward(review(), 0)).toBe(3);
  });

  it('bug reproductible → +10 (prime sur le +3)', () => {
    expect(computeAward(review({ reproducible_bug: true }), 0)).toBe(10);
  });

  it('retour ni utile ni reproductible → 0', () => {
    expect(computeAward(review({ useful: false }), 0)).toBe(0);
  });

  it('plafond mensuel : écrête à ce qui reste', () => {
    expect(computeAward(review({ reproducible_bug: true }), 28)).toBe(2);
  });

  it('plafond atteint → 0', () => {
    expect(computeAward(review(), 30)).toBe(0);
  });
});
