# Vidéo de 3 minutes — storyboard chronométré

> Conçue pour être tournée en **une ou deux prises réelles**, sans montage qui
> masque la latence. Le critère du concours dit littéralement : *« la mesure dans
> laquelle l'IA est vivante en production et exécute des décisions clés »*. Une
> prise unique où l'on voit le texte arriver en flux prouve cela ; un montage
> léché prouve qu'on sait monter.
>
> Durée cible : **2 min 50**, pour garder dix secondes de marge sous la limite.

## Décisions à prendre avant de tourner

**La langue.** Le jury est international. Le plus fort : interface **en anglais**,
voix off en français, sous-titres anglais incrustés. Vous démontrez au passage que
le produit est trilingue, sans le dire. Si votre anglais parlé est à l'aise,
narrez directement en anglais et gagnez trente secondes d'attention.

**L'enregistrement.** 1920 × 1080, pas 2560 — le texte doit rester lisible après
la compression de Devpost. Navigateur en profil propre : pas de barre de favoris,
pas d'extensions visibles, notifications coupées. Zoom du navigateur à 110 % pour
que le code se lise. Activez le halo de curseur si votre logiciel le propose.

**Ce qu'on ne coupe jamais.** Les réponses du mentor. Si elle met quatre secondes,
on voit quatre secondes. C'est la preuve.

**Prises de secours.** Tournez deux fois les plans 3 et 4 (le mentor et la
modération) : ce sont les seuls qui dépendent d'un appel réseau. Gardez la
meilleure, sans jamais couper *à l'intérieur* d'une réponse.

---

## Plan 1 · 0:00 → 0:15 — Le problème, incarné

**Écran :** vous, ou un plan fixe sur l'app fermée / la page d'accueil.

**Voix :**
> « [Prénom] a 34 ans, elle est [métier]. Elle a essayé d'apprendre à programmer
> trois fois. Chaque fois, elle a abandonné au même endroit : un message d'erreur
> qu'elle ne savait pas nommer, et personne à qui demander. Les cours en ligne
> supposent qu'on sache déjà poser la question. »

**Note :** une personne réelle, pas une statistique. Si c'est vous, dites-le —
c'est plus fort.

## Plan 2 · 0:15 → 0:35 — Ce que c'est, en une phrase et un geste

**Écran :** l'app s'ouvre, les trois volets, le code à l'écran.

**Voix :**
> « AIssistant est un atelier Python où un mentor IA regarde le même écran que
> l'élève. Pas un chat à côté : il lit le code réel. »

**Geste :** cliquez **Run**. Le vrai résultat s'affiche dans le terminal.

## Plan 3 · 0:35 → 1:10 — Le mentor agit dans le code *(prise réelle, non coupée)*

**Écran :** panneau du mentor, curseur qui tape la question.

**Question à taper** (elle déclenche l'ancrage dans le code affiché) :
> *« What is the difference between print and return here? »*

**Ce qu'on doit voir, sans aucune coupe :** la réponse qui arrive en flux, mot à
mot — puis **les lignes qui se surlignent toutes seules dans l'éditeur**.

**Voix, par-dessus la réponse qui s'écrit :**
> « La réponse n'est pas générique : elle cite sa ligne 5, son code à elle. Et le
> mentor surligne ce dont il parle. Rien n'est pré-écrit, tout arrive de Gemini,
> en direct, en production. »

**Note :** c'est le plan le plus important pour le critère « impact de catégorie ».
Laissez-le respirer.

## Plan 4 · 1:10 → 1:40 — Une IA prend une décision économique *(le plan qui vous distingue)*

**Écran :** bouton Feedback → vous écrivez un vrai retour décrivant un vrai bug →
envoi → le message revient avec les crédits accordés → le solde augmente à l'écran.

**Voix :**
> « Ici, l'IA ne fait pas qu'enseigner : elle décide d'une dépense. Un second
> modèle lit chaque retour d'utilisateur, juge seul s'il est utile, s'il décrit un
> bug reproductible ou s'il relève de l'abus, et attribue les crédits en
> conséquence — jusqu'à trente par mois. Personne ne relit. C'est une décision
> économique prise par une IA, en continu, en production. »

**Note :** préparez à l'avance le texte du retour, et qu'il soit **vrai**. Un bug
réel, reproductible, décrit en deux phrases. Si le modèle accorde +10, on le voit.

## Plan 5 · 1:40 → 2:05 — La preuve que c'est la production

**Écran, en trois vues rapides mais lisibles :**
1. Inspecteur du navigateur, onglet Réseau : la requête, et l'en-tête
   **`X-Mentor-Source: gemini`** en évidence.
2. Console Google Cloud : les journaux du service Cloud Run en train de tourner.
3. AI Studio ou la facturation : la consommation d'API qui monte.

**Voix :**
> « Ce n'est pas une maquette. Le service tourne sur Google Cloud Run, chaque
> réponse porte l'en-tête qui dit d'où elle vient, et la consommation d'API se
> lit dans la console. »

## Plan 6 · 2:05 → 2:35 — L'entreprise

**Écran :** la modale Formules, puis un **vrai paiement Stripe** (carte réelle, mode
réel), le retour dans l'app, le solde qui augmente — puis le tableau de bord
Stripe avec le paiement encaissé.

**Voix :**
> « Le modèle est simple : apprendre est gratuit, seules les réponses du mentor
> sont comptées, parce que ce sont les seules qui coûtent à produire. Trente
> gratuites par mois, ou 5,99 € pour cinq cents. Les crédits non utilisés ne
> meurent pas, et un mois sans usage met l'abonnement en pause tout seul — un
> débutant qui décroche ne doit pas payer pour rien. »

**Note :** filmez un encaissement **réel**. Le paiement de test ne prouve rien, et
le jury demande une preuve de revenus par ailleurs — autant que la vidéo et le
dossier racontent la même chose.

## Plan 7 · 2:35 → 2:50 — La traction et la fin

**Écran :** deux ou trois témoignages d'utilisateurs à l'écran (texte simple sur
fond sombre), puis le logo et l'adresse `aissistant-learn.com`.

**Voix :**
> « [N] personnes l'utilisent depuis [date]. Voici ce qu'elles en disent. Une
> personne seule, en quelques semaines, avec des agents pour construire et une IA
> pour opérer. C'est ça qui a changé. »

**Dernière image :** l'adresse du site, tenue trois secondes, sans musique qui monte.

---

## Ce qu'il faut avoir sous la main avant de lancer l'enregistrement

- Un compte de démonstration **connecté**, avec des crédits et un peu de progression
  déjà faite (un parcours vierge donne l'impression que personne ne s'en sert).
- Le texte du retour utilisateur du plan 4, prêt à coller.
- Une carte bancaire réelle pour le plan 6.
- Les trois onglets du plan 5 déjà ouverts, à la bonne page, prêts à basculer.
- Les témoignages du plan 7 déjà mis en forme.

## Les cinq erreurs qui coûtent des points

1. **Couper pendant une réponse du mentor.** Le seul plan qu'un jury regarde deux
   fois, c'est celui-là. Coupé, il ne prouve plus rien.
2. **Montrer l'interface au lieu des décisions.** Une visite guidée des menus est
   la vidéo que tout le monde livrera.
3. **Dépasser trois minutes.** Le règlement est net.
4. **Un paiement en mode test.** Il se repère, et il contredit la preuve de revenus.
5. **Pas de sous-titres.** Un jury international qui n'entend pas votre français
   ne saura pas ce qu'il regarde.
