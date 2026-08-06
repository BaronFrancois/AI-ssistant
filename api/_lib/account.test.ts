// Tests de la logique pure des comptes/crédits (vague 2).
// Les transactions Firestore elles-mêmes sont exercées en intégration ;
// ici on verrouille le barème : solde, roulement mensuel, plafond feedback.
import { describe, expect, it } from 'vitest';
import {
  AccountUnavailable,
  balanceOf,
  computeAward,
  decideStripeAction,
  freshUser,
  isInfrastructureError,
  rollMonth,
  type FeedbackReview,
} from './account.js';

const review = (over: Partial<FeedbackReview> = {}): FeedbackReview => ({
  useful: true,
  reproducible_bug: false,
  abuse: false,
  summary: 'test',
  ...over,
});

describe('balanceOf', () => {
  it('compte 30 coups de main gratuits sur un compte neuf', () => {
    expect(balanceOf(freshUser('a@b.fr'))).toBe(30);
  });

  it('additionne quota gratuit restant et crédits payés', () => {
    const u = { ...freshUser(null), freeUsed: 12, paidBalance: 300 };
    expect(balanceOf(u)).toBe(18 + 300);
  });

  it('ne passe jamais le gratuit en négatif', () => {
    const u = { ...freshUser(null), freeUsed: 45, paidBalance: 7 };
    expect(balanceOf(u)).toBe(7);
  });
});

describe('rollMonth', () => {
  it('ne touche à rien dans le même mois', () => {
    const u = { ...freshUser(null), freeUsed: 9, fbAwarded: 6, freeMonth: '2026-08', fbMonth: '2026-08' };
    const r = rollMonth(u, '2026-08');
    expect(r.freeUsed).toBe(9);
    expect(r.fbAwarded).toBe(6);
  });

  it('remet à zéro le quota gratuit et le plafond feedback au changement de mois', () => {
    const u = { ...freshUser(null), freeUsed: 30, fbAwarded: 30, paidBalance: 120, freeMonth: '2026-08', fbMonth: '2026-08' };
    const r = rollMonth(u, '2026-09');
    expect(r.freeUsed).toBe(0);
    expect(r.fbAwarded).toBe(0);
    expect(r.freeMonth).toBe('2026-09');
    expect(r.paidBalance).toBe(120); // les crédits payés ne expirent pas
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
