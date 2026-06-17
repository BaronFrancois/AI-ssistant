# Audit fonctionnel UI/UX - AIssistant

Date : 2026-06-17

## Intention produit

AIssistant ne doit pas etre un IDE avec un chatbot colle sur le cote. Le produit
vise un apprenant grand debutant qui ne sait pas encore transformer une notion
comprise en geste de code. La promesse centrale est donc :

> Faire le pont entre theorie, lecture du code, action dans l'editeur et
> autonomie progressive, sans changer d'environnement.

L'interface doit se comporter comme un tuteur de jeu video discret : elle montre
quand l'eleve bloque, explique le flux quand il est invisible, puis retire les
rails quand l'autonomie augmente.

## Etat recent

Les dernieres modifications vont dans le bon sens :

- La zone droite est recentree sur le mentor.
- Le menu flottant devient une entree "Demander a AIssistant", moins prescriptive.
- La selection de code ouvre maintenant une question libre contextualisee au lieu
  d'imposer un decoupage mot a mot.
- Les prompts LLM priorisent la vraie question de l'eleve et limitent les options
  interactives aux cas utiles.
- Les phrases de presence remplacent le simple chargement technique par une
  micro-reponse contextuelle, avec option de masquage.

## Audit fonctionnel

### 1. Interaction mentor

**Constat.** Le produit a plusieurs surfaces d'aide : chat droit, bulle de ligne,
flux pas-a-pas, aides de mission, quetes, curriculum. Elles sont utiles, mais
elles risquent de donner a un debutant l'impression que l'app attend le bon
bouton plutot que sa vraie question.

**Risque.** Les presets peuvent etre hors champ : l'utilisateur demande "je ne
comprends pas pourquoi ca retourne None" et l'UI pousse "voir le flux" ou
"question sur la ligne" sans clarifier l'intention.

**Direction.** Passer a une logique "intention libre d'abord, raccourcis ensuite".
Les boutons doivent etre des accelerateurs, jamais des rails.

Priorites :

- Ajouter un bouton de feedback sur les reponses : "ce n'est pas ma question",
  "trop complique", "montre dans le code".
- Faire produire par le LLM une reponse structuree : reponse texte, intention
  detectee, actions UI proposees, lignes a surligner, concept travaille.
- Ne montrer que 0 a 2 actions contextuelles apres la reponse, pas avant.

### 2. Questions complexes Python

**Constat.** Les questions simples sont bien couvertes : ligne, selection, flux,
erreur. Les questions avancees vont vite exiger plus que le fichier actif :
imports, fonctions appelees ailleurs, classes, exceptions, tests, frameworks.

**Risque.** Le mentor peut repondre correctement sur une ligne isolee mais se
tromper sur le comportement global. C'est dangereux pedagogiquement : l'eleve
apprend une explication plausible mais fausse.

**Direction.** Creer un paquet de contexte avant chaque appel LLM :

- fichier actif, selection, ligne courante ;
- fichiers voisins ouverts ou importes ;
- table des symboles : fonctions, classes, imports, variables globales ;
- dernier stdout/stderr ;
- historique court des actions recentes ;
- niveau invisible de l'apprenant.

Priorites :

- Construire un index Python local minimal par AST quand c'est possible.
- Generer un graphe "appel -> definition -> retour -> effet" multi-fichier.
- Distinguer "je sais" de "j'infere" dans les reponses du mentor.

### 3. Syndrome de la page blanche

**Constat.** Le helper de page vide existe, et les bulles non invasives sont une
bonne direction.

**Risque.** Trop d'aide trop tot transforme l'app en tutoriel lineaire. Pas assez
d'aide laisse l'utilisateur seul devant l'editeur.

**Direction.** L'app doit detecter une hesitation, pas la supposer.

Signaux utiles :

- fichier vide ou quasi vide pendant plusieurs minutes ;
- beaucoup de focus dans l'editeur sans frappe ;
- suppressions repetees ;
- question vague dans le chat ;
- execution sans modification ;
- erreurs repetees de meme famille.

Priorites :

- Proposer une seule micro-action : "ecrire un commentaire objectif", "lancer le
  script", "choisir une entree".
- Toujours permettre "pas maintenant".
- Memoriser le refus pour ne pas repeter la meme aide.

### 4. Flux et visualisation

**Constat.** Le flux pas-a-pas est une brique centrale, surtout pour expliquer
definition de fonction, appel, parametres, retour et communication entre fichiers.

**Risque.** Si le flux est trop lineaire, il ne couvre pas les vrais cas Python :
branches, boucles, appels imbriques, imports, exceptions, objets.

**Direction.** Garder la visualisation simple, mais enrichir le modele dessous.
Une couleur doit toujours signifier la meme chose.

Convention proposee :

- bleu : definition ;
- vert : execution active ;
- violet : valeur transmise ;
- orange : erreur ou point d'attention ;
- gris : contexte non execute.

Priorites :

- Ajouter une vue "trajet global" en plus de l'etape courante.
- Permettre "pourquoi on saute ici ?" sur les branches conditionnelles.
- Lier chaque etape a une phrase courte + une analogie optionnelle.

### 5. Quetes et suivi invisible

**Constat.** L'idee de quete est forte : elle donne une direction sans couper le
workflow. Le score invisible est pertinent pour adapter le mentor.

**Risque.** Des quetes fixes ou trop frequentes peuvent infantiliser ou sortir
l'utilisateur de son objectif.

**Direction.** Les quetes doivent etre contextuelles, rares, acceptables ou
declinables.

Priorites :

- Generer les quetes depuis le comportement reel, pas depuis un timer seul.
- Associer chaque quete a un concept du curriculum.
- Differencier comprehension, execution, autonomie et transfert.
- Garder le score invisible explicable en interne : "a beaucoup demande sur les
  fonctions", "reussit apres indice", "bloque sur return".

### 6. Curriculum et arbre de competence

**Constat.** Le curriculum est la boussole long terme. La modale est le bon format
pour ne pas casser le workflow.

**Risque.** Un arbre trop dense peut devenir une carte decorative. Un debutant
doit y lire "ou j'en suis" et "quoi faire maintenant", pas un programme de cours.

**Direction.** L'arbre doit etre une carte de progression personnelle, pas une
liste exhaustive.

Priorites :

- Afficher par defaut 3 informations : statut, prochaine action, concept lie au
  projet actuel.
- Garder l'exhaustivite dans un niveau secondaire.
- Ajouter les portes : voir, refaire seul, expliquer, transferer.
- Retirer les libelles internes de type debug.

### 7. Ton, langage et charge cognitive

**Constat.** Les textes UI sont encore parfois orientes outil : Ctrl+clic,
double-clic, debug, actions. Pour un grand debutant, il faut nommer l'intention,
pas le mecanisme.

**Risque.** L'utilisateur apprend l'interface au lieu d'apprendre Python.

**Direction.** Vocabulaire a privilegier :

- "Demander sur cette ligne" plutot que "AIssistant Actions".
- "Suivre le trajet" plutot que "voir le flux".
- "Essayer sans toucher au fichier" plutot que "sandbox".
- "Ce morceau sert a..." plutot que "selection context".

Priorites :

- Remplacer les raccourcis visibles par des tooltips et une decouverte progressive.
- Eviter les textes qui expliquent la fonctionnalite au lieu de servir l'action.
- Limiter les messages de felicitation generiques.

## Backlog priorise

### P0 - Fondations d'interaction

1. Reponse mentor structuree avec actions UI optionnelles.
2. Feedback "pas ma question / trop complique / montre dans le code".
3. Question libre sur selection robuste souris + clavier.
4. Prompt LLM anti-presets hors champ dans tous les endpoints mentor.

### P1 - Python complexe

1. Index AST local : fonctions, classes, imports, appels.
2. Graphe de flux multi-fichier.
3. Contexte LLM enrichi avec stdout, erreur, historique court et profil apprenant.
4. Distinction explicite entre fait observe et inference du mentor.

### P2 - Pedagogie adaptive

1. Quetes contextuelles declinables.
2. Score invisible par concept, pas score global opaque.
3. Porte "expliquer avec ses mots".
4. Estompage progressif des aides selon autonomie.

### P3 - Polissage UI

1. Nettoyer les libelles internes restants.
2. Harmoniser les couleurs pedagogiques.
3. Reduire les overlays concurrents au premier lancement.
4. Ajouter une vue compacte du curriculum liee au fichier courant.

## Prochaine iteration recommandee

Construire le contrat `MentorUiResponse` :

```ts
type MentorUiResponse = {
  answer: string;
  detectedIntent:
    | 'concept'
    | 'flow'
    | 'debug'
    | 'architecture'
    | 'test'
    | 'framework'
    | 'emotion'
    | 'unknown';
  confidence: number;
  highlights: Array<{ file: string; line: number; reason: string }>;
  suggestedActions: Array<{
    type: 'open_flow' | 'ask_followup' | 'create_quest' | 'show_graph';
    label: string;
    payload?: unknown;
  }>;
  learnerSignals: {
    concepts: string[];
    autonomyDelta: number;
    confusion: string[];
  };
};
```

Ce contrat est le pivot entre le LLM et l'UI : il evite que l'interface devine au
hasard, tout en evitant que le LLM impose des presets hors champ.

## Critere de reussite produit

Un utilisateur debutant doit pouvoir dire :

> "Je ne sais pas quoi faire", selectionner un morceau ou poser une phrase
> confuse, et recevoir une aide qui commence par son blocage reel, montre le bon
> endroit dans le code, puis propose au maximum une ou deux prochaines actions.

Si ce critere est atteint, AIssistant devient une passerelle entre comprendre et
ecrire, pas seulement un chatbot educatif.
