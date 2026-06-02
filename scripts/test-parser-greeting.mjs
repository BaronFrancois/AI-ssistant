import { parseMentorMessage } from '../src/lib/mentorActions.ts';

const t = `Bonjour ! Quel plaisir de vous accompagner dans cette magnifique aventure.

Tout d'abord, félicitations ! Votre premier script est impeccable.

Voici des pistes :
1. **Rendre le jeu interactif (L'option "Dialogue")** : Remplacer le nom fixe par input().
2. **Capturer la récompense (L'option "Inventaire")** : Stocker le return dans une variable.
3. **Multiplier les salutations (L'option "Multi-joueurs")** : Appeler plusieurs fois.`;

const r = parseMentorMessage(t, { allowShortGreeting: true });
console.log('choices:', r.choices.length);
r.choices.forEach((c) => console.log(' -', c.label.slice(0, 50)));
console.log('body start:', JSON.stringify(r.body.slice(0, 100)));
console.log('has verbose greeting:', /plaisir|félicitations|magnifique/i.test(r.body));
