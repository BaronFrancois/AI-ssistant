import { describe, expect, it } from 'vitest';
import {
  choiceReplyText,
  enrichAssistantMessage,
  extractInlineChoices,
  type MentorChoice,
  type MentorQuestAction,
  parseMentorMessage,
  polishMentorBody,
  stripStreamingChoiceBlock,
} from './mentorActions';

type AssistantMsg = {
  text: string;
  choices?: MentorChoice[];
  actions?: MentorQuestAction[];
  allowShortGreeting?: boolean;
  parsed?: boolean;
};

describe('extractInlineChoices', () => {
  it('parses free titles with the L\'option marker', () => {
    const text = `Voici des pistes :
1. **Rendre le jeu interactif (L'option "Dialogue")** : Remplacer le nom fixe par input().
2. **Capturer la récompense (L'option "Inventaire")** : Stocker le return dans une variable.`;
    const { choices } = extractInlineChoices(text);
    expect(choices).toHaveLength(2);
    expect(choices[0].label).toContain('Dialogue');
    expect(choices[0].description).toContain('input()');
  });

  it('parses "Option A (…) :" without bold', () => {
    const text = `1. Option A (Interactivité) : ajouter une entrée utilisateur claire.`;
    const { choices } = extractInlineChoices(text);
    expect(choices).toHaveLength(1);
    expect(choices[0].label).toMatch(/^Option A/);
  });

  it('parses a colon inside the bold marker', () => {
    const text = `1. **Afficher un message :** utiliser la fonction print pour le terminal.`;
    const { choices } = extractInlineChoices(text);
    expect(choices).toHaveLength(1);
    expect(choices[0].label).toBe('Afficher un message');
    expect(choices[0].description).toContain('print');
  });

  it('extracts the (Essentiel/Approfondir/Bonus) tier from the description', () => {
    const text = `1. **Boucle simple** : (Essentiel) répéter une action plusieurs fois.
2. **Compréhension de liste** : (Bonus) écrire la boucle en une ligne.`;
    const { choices } = extractInlineChoices(text);
    expect(choices[0].tier).toBe('essential');
    expect(choices[1].tier).toBe('bonus');
    // The tier marker is stripped from the visible description.
    expect(choices[0].description).not.toContain('Essentiel');
  });

  it('keeps prose lines in the body and does not treat them as choices', () => {
    const text = `Le script lit chaque ligne de haut en bas.
1. **Lancer le script** : cliquez sur Run et observez le terminal.`;
    const { body, choices } = extractInlineChoices(text);
    expect(choices).toHaveLength(1);
    expect(body).toContain('de haut en bas');
  });
});

describe('parseMentorMessage', () => {
  it('separates body, choices and quest actions', () => {
    const text = `Tu peux améliorer ton programme.
1. **Saluer l'utilisateur (L'option "Accueil")** : afficher un message de bienvenue.
---
QUÊTES:
- Ajouter un print | Écris print("Bonjour") en bas du fichier.`;
    const parsed = parseMentorMessage(text);
    expect(parsed.choices).toHaveLength(1);
    expect(parsed.actions).toHaveLength(1);
    expect(parsed.actions[0].label).toBe('Ajouter un print');
    expect(parsed.actions[0].task).toContain('print("Bonjour")');
    expect(parsed.body).toContain('améliorer');
    expect(parsed.body).not.toContain('QUÊTES');
  });

  it('strips verbose greetings on a follow-up turn', () => {
    const text = `Bonjour ! Quel plaisir de vous accompagner dans cette magnifique aventure.

Voici la suite du raisonnement.`;
    const parsed = parseMentorMessage(text);
    expect(parsed.body).not.toMatch(/plaisir|magnifique/i);
    expect(parsed.body).toContain('suite du raisonnement');
  });

  it('keeps a single short "Bonjour." on the first turn when allowed', () => {
    const text = `Voici comment démarrer ton script.`;
    const parsed = parseMentorMessage(text, { allowShortGreeting: true });
    expect(parsed.body.startsWith('Bonjour.')).toBe(true);
  });
});

describe('polishMentorBody', () => {
  it('drops the canned "félicitations … impeccable" intro', () => {
    const text = `Félicitations ! Votre premier script est impeccable.

Passons à la suite.`;
    expect(polishMentorBody(text)).not.toMatch(/impeccable/i);
  });
});

describe('stripStreamingChoiceBlock', () => {
  it('hides the choice list while streaming', () => {
    const text = `Analyse en cours.
1. **Première piste** : description suffisamment longue.`;
    const visible = stripStreamingChoiceBlock(text);
    expect(visible).toContain('Analyse en cours');
    expect(visible).not.toContain('Première piste');
  });
});

describe('choiceReplyText', () => {
  it('returns the canonical "Option X" reply when a L\'option marker is present', () => {
    expect(
      choiceReplyText({ label: 'Rendre interactif (L\'option "Dialogue")', description: 'x' })
    ).toBe('Option Dialogue');
  });
});

describe('enrichAssistantMessage', () => {
  it('is a no-op for messages already parsed', () => {
    const msg: AssistantMsg = { text: 'déjà fait', parsed: true };
    expect(enrichAssistantMessage(msg)).toBe(msg);
  });

  it('extracts choices from a raw assistant message', () => {
    const msg: AssistantMsg = {
      text: `Choisis une piste :
1. **Première piste (L'option "Une")** : description assez longue ici.`,
    };
    const out = enrichAssistantMessage(msg);
    expect(out.choices?.length).toBe(1);
    expect(out.parsed).toBe(true);
  });
});
