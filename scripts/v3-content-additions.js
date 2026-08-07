/* ────────────────────────────────────────────────────────────────────────────
 * Contenu additionnel — exercices (nuit du 5 au 6 août).
 *
 * Injecté par build-v3.mjs JUSTE AVANT la classe logique : les constantes du
 * design existent déjà, on les ÉTEND sans toucher à l'export pristine.
 *
 * 1. PLAY_EXOS  : défis du Bac d'essai pour les 21 fiches qui retombaient sur
 *    les deux défis génériques (8 fiches méthode + 13 fiches jargon).
 * 2. OBJ_FALLBACK : textes honnêtes pour les jalons pas encore outillés
 *    (fini le « Reprends le module Variables » sur tous les modules).
 * 3. Conditions & boucles + Collections : jalons OPÉRATIONNELS — consignes
 *    ajustées, solutions applicables (diff), vérifications réelles sur le
 *    code, démos guidées. Audités par scripts/audit-content.mjs : chaque
 *    solution appliquée doit passer son propre test.
 * ──────────────────────────────────────────────────────────────────────────── */

/* ── 1. Bac d'essai : défis par fiche ────────────────────────────────────── */
Object.assign(PLAY_EXOS, {
  len: ["Mesurez la longueur de votre prénom, puis d'une liste de 4 éléments.", "Essayez len(42) et lisez le TypeError : pourquoi un nombre n'a-t-il pas de longueur ?"],
  casse: ["Comparez input simulé « OUI » et « oui » en passant les deux par .lower().", "Enchaînez .upper().lower() sur un mot : que reste-t-il à la fin ?"],
  strip: ["Nettoyez \"  bonjour  \" et prouvez-le en l'entourant de tirets dans un print.", "Retirez .strip() : comptez les espaces qui polluent la comparaison =="],
  split: ["Découpez une phrase et affichez son NOMBRE de mots avec len().", "Découpez \"a,b,,c\" sur la virgule : d'où vient l'élément vide ?"],
  replace: ["Censurez toutes les voyelles « e » d'une phrase par des étoiles.", "Appliquez replace sans réaffecter la variable : pourquoi l'original ne change-t-il pas ?"],
  append: ["Construisez la liste des carrés de 1 à 5 avec une boucle et .append().", "Remplacez panier.append(...) par panier = panier.append(...) et observez le None."],
  range: ["Affichez les nombres pairs de 0 à 10 avec range et son pas.", "Faites afficher 1 à 5 inclus — la borne de fin va vous surprendre."],
  'try': ["Convertissez « 12 » puis « douze » avec int() sous try : rattrapez la ValueError.", "Retirez le try/except et lisez la dernière ligne de l'erreur brute."],
  'j-fonction': ["Écrivez perimetre(l, h) sur le modèle de aire, testez avec 2 et 3.", "Appelez aire sans parenthèses : qu'affiche print(aire) ? Pourquoi rien ne se calcule ?"],
  'j-methode': ["Trouvez une TROISIÈME méthode de chaîne (essayez .title() ou .count()).", "Appliquez .upper() à un nombre : lisez l'erreur — les méthodes appartiennent à un type."],
  'j-classe': ["Ajoutez une méthode dormir() à la classe Chien et appelez-la.", "Oubliez self dans aboyer() et lisez le TypeError au moment de l'appel."],
  'j-objet': ["Créez DEUX chiens différents : chacun aboie — un plan, plusieurs objets.", "Comparez rex == medor puis rex == rex : que teste vraiment == ici ?"],
  'j-param': ["Ajoutez un deuxième paramètre humeur à saluer et utilisez-le dans le message.", "Appelez saluer() sans argument : lisez l'erreur qui réclame le paramètre."],
  'j-module': ["Importez math et affichez math.pi.", "Utilisez randint sans importer random : NameError — l'import donne accès au module."],
  'j-syntaxe': ["Corrigez le if en ajoutant le : manquant, vérifiez que l'erreur disparaît.", "Enlevez une parenthèse fermante et comparez le message avec le premier."],
  'j-indent': ["Ajoutez une 2e ligne décalée DANS le if, puis une 3e collée à gauche : lesquelles dépendent du if ?", "Décalez le print de 3 espaces au lieu de 4 : lisez l'IndentationError."],
  'j-bool': ["Affichez le type de majeur avec type() : c'est un vrai booléen.", "Testez age >= 18 avec age = 18 : la frontière est-elle incluse ?"],
  'j-string': ["Convertissez « 42 » avec int() et ajoutez 1 — puis float(« 4.2 »).", "Essayez int(« douze ») : lisez la ValueError, un texte n'est pas toujours un nombre."],
  'j-bug': ["Provoquez un IndexError avec une liste de 2 éléments, lisez la DERNIÈRE ligne.", "Provoquez maintenant une ValueError avec int() : comparez les deux messages."],
  'j-algo': ["Écrivez en COMMENTAIRES les 4 étapes d'un « plus grand de trois nombres ».", "Traduisez la première étape de votre plan en une vraie ligne de Python."],
  'j-comment': ["Commentez la ligne print avec # devant : que devient la sortie ?", "Écrivez un commentaire qui explique POURQUOI, pas QUOI (le code dit déjà quoi)."],
});

/* ── 2. Jalons pas encore outillés : repli honnête ───────────────────────── */
OBJ_FALLBACK.hint = "Ce jalon n'a pas encore son parcours guidé — il arrive. En attendant, le mentor voit votre écran : racontez-lui ce que vous tentez, il vous accompagne pas à pas.";
OBJ_FALLBACK.ok = "Noté — jalon coché. Son parcours guidé complet arrive bientôt ; racontez au mentor ce que vous avez fait pour l'ancrer.";
OBJ_FALLBACK.warn = "Explorez librement : écrivez dans l'éditeur et demandez au mentor. Ce jalon sera bientôt guidé pas à pas.";

/* ── 3. Conditions & boucles — jalons opérationnels ──────────────────────── */
/* Consignes ajustées pour coller au fichier réel (main.py) : la solution
   applicable insère le code d'entraînement, la vérification lit le vrai code. */
EXTRA_MILESTONES['control-flow'] = [
  { id: 'cf-read-if', phase: 'comprendre', title: 'Lire un if/elif/else', instruction: "Ajoutez le bloc if/elif/else d'entraînement (« Montre-moi la solution » l'insère), lancez Run et prédisez la branche affichée AVANT de regarder.", done: false },
  { id: 'cf-trace-loop', phase: 'comprendre', title: 'Dérouler une boucle à la main', instruction: "Ajoutez la petite boucle for proposée, prédisez ses 3 affichages sur papier, puis Run pour vérifier.", done: false },
  { id: 'cf-write-if', phase: 'accompagne', title: 'Écrire sa première condition', instruction: "Écrivez un if/else qui affiche « majeur » ou « mineur » selon une variable age.", done: false },
  { id: 'cf-write-loop', phase: 'accompagne', title: 'Répéter avec for et range', instruction: "Affichez les nombres de 1 à 10 avec for et range — attention, la borne de fin est exclue.", done: false },
  { id: 'cf-fizz', phase: 'autonomie', title: 'Le compteur malin', instruction: "Seul : comptez de 1 à 15 ; pour les multiples de 3 affichez « top » à la place du nombre (indice : l'opérateur %).", done: false },
];

Object.assign(OBJ_SPEC, {
  'cf-read-if': {
    lines: [], code: 'if / elif / else',
    hint: "Un if choisit UN chemin parmi plusieurs : Python descend, teste chaque condition, s'arrête à la première vraie. Avec age = 20 : 20 < 18 ? non. 20 < 65 ? oui → il affiche cette branche et saute le reste.",
    ok: "Exact : avec age = 20 c'est la branche elif qui s'exécute → « adulte ». Changez la valeur de age (10 ? 80 ?) et relancez pour visiter les autres branches.",
    warn: "Ajoutez d'abord le bloc d'entraînement : « Montre-moi la solution » puis « Appliquer » l'insère sous votre code. Ensuite Run, et observez quelle branche s'affiche.",
    test: (code) => /\belif\b/.test(code) && /\belse\b/.test(code),
    demo: [
      { line: 10, col: 0, len: 12, cap: "Python teste cette première condition : 20 < 18 ? Non → il descend." },
      { line: 12, col: 0, len: 14, cap: "Deuxième test : 20 < 65 ? Oui → cette branche s'exécute…" },
      { line: 14, col: 0, len: 5, cap: "…et le else est ignoré : une seule branche s'exécute, jamais plusieurs." },
    ],
  },
  'cf-trace-loop': {
    lines: [], code: 'for … in range(3)',
    hint: "Une boucle for rejoue son bloc pour chaque valeur : range(3) donne 0, puis 1, puis 2 — jamais 3, la borne de fin est exclue.",
    ok: "Oui : trois tours — « tour 0 », « tour 1 », « tour 2 ». Si vous aviez prédit un « tour 3 », c'est le piège classique de la borne exclue — vous ne l'oublierez plus.",
    warn: "Insérez la boucle d'entraînement (« Montre-moi la solution » → Appliquer), prédisez ses affichages sur un papier, PUIS lancez Run.",
    test: (code) => /for\s+\w+\s+in\s+range\s*\(/.test(code),
    demo: [
      { line: 10, col: 0, len: 20, cap: "range(3) va donner 0, 1, 2 — trois valeurs, la fin est exclue." },
      { line: 11, col: 4, len: 18, cap: "Ce bloc décalé se rejoue à chaque tour, avec i qui change." },
    ],
  },
  'cf-write-if': {
    lines: [], code: 'if age >= 18: …',
    hint: "Créez une variable age, puis : if age >= 18: affichez « majeur », else: affichez « mineur ». Les deux points et le décalage de 4 espaces font partie de la grammaire.",
    ok: "Votre premier if/else fonctionne. Changez la valeur de age pour vérifier les DEUX chemins — un test n'est complet que s'il passe par chaque branche.",
    warn: "Il manque un morceau : un if avec sa condition sur age, ses deux points, et un bloc « majeur » + un else « mineur ». Demandez « Explique-moi » si la grammaire résiste.",
    test: (code) => /\bif\b[^\n]*age/.test(code) && /majeur/.test(code) && /mineur/.test(code) && /\belse\b/.test(code),
    demo: [
      { line: 9, col: 0, len: 8, cap: "D'abord une variable à tester : age = 20 par exemple." },
      { line: 10, col: 0, len: 14, cap: "if age >= 18: — la condition, terminée par deux points." },
      { line: 11, col: 4, len: 16, cap: "Le bloc décalé s'exécute seulement si la condition est vraie." },
    ],
  },
  'cf-write-loop': {
    lines: [], code: 'for i in range(1, 11)',
    hint: "range(1, 11) commence à 1 et s'arrête AVANT 11 : exactement 1 à 10. Dans la boucle, un print(i) suffit.",
    ok: "1 à 10, dix affichages — et vous avez apprivoisé la borne exclue : pour aller jusqu'à N, on écrit range(1, N + 1).",
    warn: "Pas encore : il faut un for avec range(1, 11) — si vous avez écrit range(10), vous obtenez 0 à 9, c'est le piège de la consigne.",
    test: (code) => /range\s*\(\s*1\s*,\s*11\s*\)/.test(code),
    demo: [
      { line: 9, col: 0, len: 24, cap: "range(1, 11) : départ à 1, arrêt juste avant 11." },
      { line: 10, col: 4, len: 10, cap: "print(i) affiche la valeur du tour en cours." },
    ],
  },
  'cf-fizz': {
    lines: [], code: 'n % 3 == 0',
    hint: "Le % donne le RESTE d'une division : 6 % 3 vaut 0 → 6 est un multiple de 3. Dans votre boucle de 1 à 15 : if n % 3 == 0 → « top », else → le nombre.",
    ok: "Le compteur malin tourne — 3, 6, 9, 12 et 15 sont devenus « top ». C'est l'exercice d'entretien le plus célèbre du monde, et vous venez de le faire seul.",
    warn: "L'idée : une boucle de 1 à 15, et DANS la boucle un if n % 3 == 0 qui affiche « top », sinon le nombre. Le % est la clé — testez print(7 % 3) pour le sentir.",
    test: (code) => /%\s*3/.test(code) && /(top|Top)/.test(code) && /range\s*\(/.test(code),
    demo: null,
  },
});

Object.assign(OBJ_SOL, {
  'cf-read-if': { line: 8, del: 0, add: ['', 'age = 20', 'if age < 18:', '    print("mineur")', 'elif age < 65:', '    print("adulte")', 'else:', '    print("senior")'], note: "Le bloc d'entraînement : trois branches, une seule s'exécutera. Prédisez laquelle avec age = 20, puis Run." },
  'cf-trace-loop': { line: 8, del: 0, add: ['', 'for i in range(3):', '    print("tour", i)'], note: "Trois tours annoncés. Écrivez vos trois prédictions avant de lancer Run — c'est là que ça s'ancre." },
  'cf-write-if': { line: 8, del: 0, add: ['', 'age = 20', 'if age >= 18:', '    print("majeur")', 'else:', '    print("mineur")'], note: "La structure complète : condition, deux points, blocs décalés. Changez age pour tester les deux chemins." },
  'cf-write-loop': { line: 8, del: 0, add: ['', 'for i in range(1, 11):', '    print(i)'], note: "range(1, 11) : la borne de fin est exclue, donc on écrit 11 pour aller jusqu'à 10." },
  'cf-fizz': { line: 8, del: 0, add: ['', 'for n in range(1, 16):', '    if n % 3 == 0:', '        print("top")', '    else:', '        print(n)'], note: "Le % teste le reste de la division : quand il vaut 0, n est un multiple de 3." },
});

/* ── 3bis. Collections — jalons opérationnels ────────────────────────────── */
EXTRA_MILESTONES['collections'] = [
  { id: 'col-read-list', phase: 'comprendre', title: 'Lire une liste et ses index', instruction: "Ajoutez la liste d'entraînement (« Montre-moi la solution » l'insère) : affichez l'élément d'index 2, puis le dernier avec l'index -1.", done: false },
  { id: 'col-append', phase: 'accompagne', title: 'Construire une liste', instruction: "Partez d'une liste vide et remplissez-la avec .append() dans une boucle, puis affichez-la.", done: false },
  { id: 'col-dict', phase: 'accompagne', title: 'Retrouver par clé', instruction: "Créez un dictionnaire personne, affichez une valeur par sa clé — puis testez .get() sur une clé absente.", done: false },
  { id: 'col-inventory', phase: 'autonomie', title: "L'inventaire", instruction: "Seul : un dictionnaire produit → quantité, une boucle qui affiche « produit : quantité », et le total des quantités avec sum().", done: false },
];

Object.assign(OBJ_SPEC, {
  'col-read-list': {
    lines: [], code: 'notes[2] · notes[-1]',
    hint: "Les index démarrent à 0 : dans [12, 15, 9, 17], l'index 2 désigne le TROISIÈME élément (9). Et -1 compte depuis la fin : c'est 17.",
    ok: "Oui : notes[2] → 9 (troisième, car on compte depuis 0) et notes[-1] → 17 (le dernier, sans connaître la longueur). Deux réflexes à vie.",
    warn: "Insérez la liste d'entraînement puis affichez notes[2] et notes[-1] avec deux print. Si vous obtenez 15 pour l'index 2 : vous avez compté depuis 1 — tout le monde le fait une fois.",
    test: (code) => /\[\s*2\s*\]/.test(code) && /\[\s*-1\s*\]/.test(code),
    demo: [
      { line: 9, col: 0, len: 22, cap: "Quatre éléments, quatre index : 0, 1, 2, 3 — on compte depuis zéro." },
      { line: 10, col: 0, len: 16, cap: "Index 2 → le troisième élément : 9." },
      { line: 11, col: 0, len: 17, cap: "Index -1 → le dernier, pratique quand on ignore la longueur." },
    ],
  },
  'col-append': {
    lines: [], code: 'liste.append(...)',
    hint: "Trois temps : panier = [] (vide), une boucle, et panier.append(élément) à chaque tour. .append() modifie la liste en place, sans rien renvoyer.",
    ok: "Votre liste s'est construite tour après tour — c'est LE motif d'accumulation, vous le réutiliserez partout. (Piège évité : panier = panier.append(...) l'aurait détruite avec un None.)",
    warn: "Il faut une liste vide au départ, une boucle, et un .append() DANS la boucle. Le Bac d'essai de la fiche .append() est parfait pour s'échauffer.",
    test: (code) => /\.append\s*\(/.test(code) && /(\bfor\b|\bwhile\b)/.test(code) && /\[\s*\]/.test(code),
    demo: [
      { line: 9, col: 0, len: 12, cap: "On part d'une liste VIDE : elle va se remplir." },
      { line: 10, col: 0, len: 20, cap: "À chaque tour de boucle…" },
      { line: 11, col: 4, len: 22, cap: "…append ajoute un élément en fin de liste." },
    ],
  },
  'col-dict': {
    lines: [], code: 'personne["nom"] · .get()',
    hint: "Un dictionnaire associe des clés à des valeurs : personne[\"nom\"] lit par la clé. Sur une clé absente, [ ] plante (KeyError) mais .get() renvoie None poliment.",
    ok: "Vous savez lire un dictionnaire des deux façons — et vous connaissez la différence qui sauve des programmes : .get() ne plante pas sur une clé absente.",
    warn: "Créez un dictionnaire {\"nom\": ..., \"age\": ...}, lisez une clé avec [ ], puis essayez personne.get(\"ville\") : comparez les deux comportements.",
    test: (code) => /\{[^}]*:/.test(code) && /\.get\s*\(/.test(code),
    demo: [
      { line: 9, col: 0, len: 40, cap: "Des paires clé → valeur, entre accolades." },
      { line: 10, col: 0, len: 24, cap: "Lecture par la clé, entre crochets." },
      { line: 11, col: 0, len: 30, cap: ".get() sur une clé absente : None, pas de crash." },
    ],
  },
  'col-inventory': {
    lines: [], code: 'sum(stock.values())',
    hint: "Trois briques que vous avez déjà : un dictionnaire produit → quantité, un for qui parcourt stock.items() (ou les clés), et sum(stock.values()) pour le total.",
    ok: "L'inventaire tourne : parcours du dictionnaire ET agrégat avec sum(). C'est exactement la forme des vrais programmes de gestion — en cinq lignes.",
    warn: "Le plan : stock = {\"pain\": 3, ...}, une boucle qui affiche chaque produit avec sa quantité, puis print(sum(stock.values())). Construisez brique par brique, Run entre chaque.",
    test: (code) => /sum\s*\(/.test(code) && /\bfor\b/.test(code) && /\{[^}]*:/.test(code),
    demo: null,
  },
});

Object.assign(OBJ_SOL, {
  'col-read-list': { line: 8, del: 0, add: ['', 'notes = [12, 15, 9, 17]', 'print(notes[2])', 'print(notes[-1])'], note: "La liste d'entraînement et les deux lectures : index 2 (troisième) et index -1 (dernier)." },
  'col-append': { line: 8, del: 0, add: ['', 'panier = []', 'for produit in ["pain", "lait", "riz"]:', '    panier.append(produit)', 'print(panier)'], note: "Liste vide, boucle, append à chaque tour — le motif d'accumulation." },
  'col-dict': { line: 8, del: 0, add: ['', 'personne = {"nom": "Alice", "age": 25}', 'print(personne["nom"])', 'print(personne.get("ville"))'], note: "Lecture par clé avec [ ], puis .get() qui renvoie None au lieu de planter." },
  'col-inventory': { line: 8, del: 0, add: ['', 'stock = {"pain": 3, "lait": 2, "riz": 5}', 'for produit in stock:', '    print(produit, ":", stock[produit])', 'print("total :", sum(stock.values()))'], note: "Parcours du dictionnaire puis total des quantités avec sum(stock.values())." },
});

/* ── 4. i18n des nouveaux jalons (le design applique OBJ_I18N[lang][id]) ── */
Object.assign(OBJ_I18N.en, {
  'cf-read-if': { t: 'Read an if/elif/else', i: 'Add the practice if/elif/else block (“Show me the solution” inserts it), hit Run, and predict which branch shows BEFORE looking.' },
  'cf-trace-loop': { t: 'Trace a loop by hand', i: 'Add the small for loop, predict its 3 outputs on paper, then Run to check.' },
  'cf-write-if': { t: 'Write your first condition', i: 'Write an if/else that prints “majeur” or “mineur” depending on an age variable.' },
  'cf-write-loop': { t: 'Repeat with for and range', i: 'Print numbers 1 to 10 with for and range — careful, the end bound is excluded.' },
  'cf-fizz': { t: 'The clever counter', i: 'On your own: count 1 to 15; for multiples of 3 print “top” instead of the number (hint: the % operator).' },
  'col-read-list': { t: 'Read a list and its indexes', i: 'Add the practice list (“Show me the solution” inserts it): print the element at index 2, then the last one with index -1.' },
  'col-append': { t: 'Build a list', i: 'Start from an empty list and fill it with .append() inside a loop, then print it.' },
  'col-dict': { t: 'Look up by key', i: 'Create a personne dictionary, print a value by its key — then try .get() on a missing key.' },
  'col-inventory': { t: 'The inventory', i: 'On your own: a product → quantity dictionary, a loop printing “product: quantity”, and the total with sum().' },
});
Object.assign(OBJ_I18N.es, {
  'cf-read-if': { t: 'Leer un if/elif/else', i: 'Añade el bloque if/elif/else de práctica («Muéstrame la solución» lo inserta), pulsa Run y predice qué rama se mostrará ANTES de mirar.' },
  'cf-trace-loop': { t: 'Seguir un bucle a mano', i: 'Añade el pequeño bucle for, predice sus 3 salidas en papel y luego Run para comprobar.' },
  'cf-write-if': { t: 'Escribe tu primera condición', i: 'Escribe un if/else que muestre «majeur» o «mineur» según una variable age.' },
  'cf-write-loop': { t: 'Repetir con for y range', i: 'Muestra los números del 1 al 10 con for y range — ojo, el límite final queda excluido.' },
  'cf-fizz': { t: 'El contador listo', i: 'Tú solo: cuenta de 1 a 15; para los múltiplos de 3 muestra «top» en lugar del número (pista: el operador %).' },
  'col-read-list': { t: 'Leer una lista y sus índices', i: 'Añade la lista de práctica («Muéstrame la solución» la inserta): muestra el elemento de índice 2 y el último con índice -1.' },
  'col-append': { t: 'Construir una lista', i: 'Parte de una lista vacía y llénala con .append() dentro de un bucle; luego muéstrala.' },
  'col-dict': { t: 'Buscar por clave', i: 'Crea un diccionario personne, muestra un valor por su clave y prueba .get() con una clave ausente.' },
  'col-inventory': { t: 'El inventario', i: 'Tú solo: un diccionario producto → cantidad, un bucle que muestre «producto: cantidad» y el total con sum().' },
});

/* ── 5. Correctifs pédagogiques des jalons D'ORIGINE ──────────────────────────
 * Ces jalons viennent de l'export pristine et ne peuvent pas y être modifiés.
 * On les surcharge ici. Deux défauts mesurés en simulant ce que vit l'élève
 * (enchaîner « Montre-moi la solution » sur tous les jalons d'un module) :
 *
 *  · write-goodbye définissait dire_au_revoir SANS jamais l'appeler. L'élève
 *    écrivait sa première fonction et ne voyait rien s'afficher — le geste
 *    perdait tout son sens. On ajoute l'appel ET l'affichage du retour.
 *
 *  · outside-block insérait à l'index 8, correct sur le fichier vierge mais
 *    faux dès qu'une étape précédente avait décalé les lignes : le print
 *    tombait AVANT l'appel, alors que sa note affirme qu'il s'exécute APRÈS.
 *    On l'ancre sur l'appel lui-même : le point d'insertion est retrouvé dans
 *    le code réel (voir la greffe « insertion de solution résistante »).
 *
 * Les notes disent désormais ce que fait la ligne ET pourquoi on l'écrit.
 * Verrouillé par scripts/audit-content.mjs, qui simule la cascade complète.
 * ──────────────────────────────────────────────────────────────────────────── */
Object.assign(OBJ_SOL, {
  'outside-block': {
    anchor: 'appel',
    after: true,
    line: 8,
    del: 0,
    add: ['print("fini")'],
    note: "Collée à gauche, cette ligne est HORS de la fonction : elle s'exécute après l'appel, quand la fonction a fini son travail. C'est l'indentation, et elle seule, qui décide de ce qui appartient au bloc.",
  },
  'write-goodbye': {
    anchor: 'appel',
    after: true,
    line: 8,
    del: 0,
    add: [
      '',
      'def dire_au_revoir(nom):',
      '    message = f"Au revoir, {nom} !"',
      '    return message',
      '',
      'print(dire_au_revoir("Développeur"))',
    ],
    note: "Même structure que dire_bonjour : def, une f-string, un return. La dernière ligne est essentielle — définir une fonction ne l'exécute pas. Il faut l'appeler, et afficher ce qu'elle retourne, sinon rien n'apparaît au terminal.",
  },
});

/* ── 6. Republication des jalons dans MILESTONES ──────────────────────────────
 * Le design fait `Object.assign(MILESTONES, EXTRA_MILESTONES)` AVANT le point
 * d'injection de ce script. Nos remplacements de EXTRA_MILESTONES arrivaient
 * donc trop tard : MILESTONES gardait les tableaux d'origine, et nos consignes
 * corrigées ne s'affichaient jamais — du code mort. On republie ici.
 *
 * Sans cela, « Conditions & boucles » affichait « désignez la branche qui
 * s'exécutera » alors qu'aucun if/elif/else n'est encore dans le fichier :
 * une consigne impossible à suivre.
 * ──────────────────────────────────────────────────────────────────────────── */
Object.assign(MILESTONES, EXTRA_MILESTONES);

/* ── 7. Module « Fonctions & flux » ───────────────────────────────────────────
 * Le design déclarait ces jalons sans les outiller : pas de vérification, pas
 * de solution applicable, pas de démo. Ils tombaient donc sur le repli honnête.
 *
 * Fil conducteur : une fonction n'est utile que si on l'APPELLE et qu'on fait
 * quelque chose de ce qu'elle REND. Chaque solution s'ancre sur l'appel déjà
 * présent dans le fichier de départ, et se termine par un affichage — le
 * terminal exécute réellement le code (Pyodide), donc l'élève voit le résultat.
 * ──────────────────────────────────────────────────────────────────────────── */
Object.assign(OBJ_SPEC, {
  'fn-read-flow': {
    lines: [], code: 'def … / appel',
    hint: "Python lit le fichier de haut en bas, mais n'exécute le corps d'une fonction qu'au moment de l'appel. Définir, c'est ranger une recette ; appeler, c'est la cuisiner.",
    ok: "Voilà l'ordre réel : la définition est mise de côté, puis l'appel la déclenche. C'est pour ça qu'une fonction jamais appelée n'affiche rien.",
    warn: "Insérez le petit script d'entraînement (« Montre-moi la solution » → Appliquer), lancez Run, et comparez l'ordre des affichages à l'ordre des lignes.",
    test: (code) => /def\s+crier\s*\(/.test(code) && /print\s*\(\s*crier\s*\(/.test(code),
    demo: [
      { line: 9, col: 0, len: 16, cap: "Cette ligne DÉFINIT crier — Python la retient, sans l'exécuter." },
      { line: 13, col: 0, len: 22, cap: "C'est CET appel qui déclenche le corps de la fonction." },
    ],
  },
  'fn-return': {
    lines: [], code: 'return vs print',
    hint: "print AFFICHE et rend None ; return REND une valeur que l'appelant peut réutiliser. Une fonction qui ne fait qu'afficher est un cul-de-sac.",
    ok: "C'est ça : doubler(4) rend 8, et cette valeur sert ensuite dans un calcul. Une fonction qui afficherait sans return ne pourrait pas être réutilisée.",
    warn: "Il manque la fonction doubler avec un return, puis une utilisation de sa valeur dans un calcul — pas seulement un affichage.",
    test: (code) => /def\s+doubler\s*\(/.test(code) && /return\s+/.test(code) && /doubler\s*\([^)]*\)\s*\+/.test(code),
    demo: [
      { line: 10, col: 4, len: 18, cap: "return rend la valeur à celui qui a appelé la fonction." },
      { line: 12, col: 0, len: 30, cap: "Ici on RÉUTILISE le résultat dans un calcul — impossible avec un simple affichage." },
    ],
  },
  'fn-write': {
    lines: [], code: 'aire_rectangle(l, h)',
    hint: "Deux paramètres entre les parenthèses, un return qui rend le produit, puis un appel dont on affiche le résultat.",
    ok: "Votre fonction à deux paramètres marche. Changez les valeurs de l'appel et relancez : la même recette sert pour n'importe quel rectangle — c'est tout l'intérêt.",
    warn: "Pas encore : il faut def aire_rectangle(largeur, hauteur), un return du produit, et un appel affiché pour voir le résultat.",
    test: (code) => /def\s+aire_rectangle\s*\(\s*\w+\s*,\s*\w+\s*\)/.test(code) && /return[^\n]*\*/.test(code) && /aire_rectangle\s*\(\s*\d/.test(code),
    demo: [
      { line: 9, col: 0, len: 38, cap: "Deux paramètres : les deux informations dont la recette a besoin." },
      { line: 10, col: 4, len: 24, cap: "return rend le produit — la fonction n'affiche rien elle-même." },
      { line: 12, col: 0, len: 34, cap: "L'appel fournit les valeurs, et l'affichage montre ce qui revient." },
    ],
  },
  'fn-compose': {
    lines: [], code: 'nettoyer() puis presenter()',
    hint: "Une fonction nettoie le texte (strip + lower), l'autre le met en forme et APPELLE la première. Composer, c'est faire faire le travail par la fonction qui sait le faire.",
    ok: "Deux fonctions, une seule responsabilité chacune, et la seconde s'appuie sur la première. C'est le geste qui rend un programme lisible quand il grandit.",
    warn: "Il manque la composition : presenter doit appeler nettoyer plutôt que refaire le nettoyage elle-même.",
    test: (code) => /def\s+nettoyer\s*\(/.test(code) && /def\s+presenter\s*\(/.test(code) && /def\s+presenter[\s\S]*nettoyer\s*\(/.test(code),
    demo: [
      { line: 9, col: 0, len: 20, cap: "nettoyer : une seule responsabilité, enlever le bruit du texte." },
      { line: 13, col: 4, len: 30, cap: "presenter APPELLE nettoyer — elle ne refait pas le travail." },
    ],
  },
});

Object.assign(OBJ_SOL, {
  'fn-read-flow': {
    anchor: 'appel', after: true, line: 8, del: 0,
    add: ['', 'def crier(texte):', '    return texte.upper()', '', 'print("avant l\'appel")', 'print(crier("on y va"))'],
    note: "Le corps de crier ne s'exécute PAS à la ligne def : Python le met de côté. Lancez Run — « avant l'appel » s'affiche d'abord, alors que la fonction est écrite plus haut. C'est l'appel, en dernière ligne, qui déclenche le travail.",
  },
  'fn-return': {
    anchor: 'appel', after: true, line: 8, del: 0,
    add: ['', 'def doubler(n):', '    return n * 2', '', 'total = doubler(4) + doubler(5)', 'print("total :", total)'],
    note: "return rend une valeur à l'appelant, au lieu de l'afficher et de l'oublier. C'est ce qui permet de la RÉUTILISER : ici les deux résultats s'additionnent. Avec un simple affichage dans la fonction, ce calcul serait impossible.",
  },
  'fn-write': {
    anchor: 'appel', after: true, line: 8, del: 0,
    add: ['', 'def aire_rectangle(largeur, hauteur):', '    return largeur * hauteur', '', 'print("aire 3x4 :", aire_rectangle(3, 4))', 'print("aire 10x2 :", aire_rectangle(10, 2))'],
    note: "Deux paramètres, un return, et deux appels avec des valeurs différentes. La même recette sert pour n'importe quel rectangle — c'est exactement pour ça qu'on écrit une fonction plutôt que de recopier le calcul.",
  },
  'fn-compose': {
    anchor: 'appel', after: true, line: 8, del: 0,
    add: ['', 'def nettoyer(texte):', '    return texte.strip().lower()', '', 'def presenter(texte):', '    propre = nettoyer(texte)', '    return propre.capitalize()', '', 'print(presenter("   bONJOUR le monde   "))'],
    note: "presenter ne refait pas le nettoyage : elle APPELLE nettoyer. Chaque fonction garde une seule responsabilité, et corriger le nettoyage se fera à un seul endroit. C'est ce découpage qui empêche un programme de devenir illisible.",
  },
});

EXTRA_MILESTONES['functions'] = [
  { id: 'fn-read-flow', phase: 'comprendre', title: "Suivre le flux d'un appel", instruction: "Insérez le script d'entraînement (« Montre-moi la solution »), lancez Run, et observez : l'affichage ne suit PAS l'ordre des lignes. Pourquoi ?", done: false },
  { id: 'fn-return', phase: 'comprendre', title: 'print ou return ?', instruction: "Ajoutez la fonction doubler et servez-vous de ce qu'elle REND dans un calcul — ce qu'un simple affichage rendrait impossible.", done: false },
  { id: 'fn-write', phase: 'accompagne', title: 'Écrire une fonction à paramètres', instruction: "Écrivez aire_rectangle(largeur, hauteur) qui RETOURNE le produit, puis affichez le résultat pour deux rectangles différents.", done: false },
  { id: 'fn-compose', phase: 'autonomie', title: 'Composer deux fonctions', instruction: "Seul : nettoyer(texte) enlève espaces et majuscules ; presenter(texte) l'appelle puis met en forme. Affichez le résultat.", done: false },
];

Object.assign(OBJ_I18N.en, {
  'fn-read-flow': { t: 'Follow the flow of a call', i: 'Insert the practice script (“Show me the solution”), hit Run, and notice: the output does NOT follow the order of the lines. Why?' },
  'fn-return': { t: 'print or return?', i: 'Add the doubler function and use what it RETURNS inside a calculation — something a plain print would make impossible.' },
  'fn-write': { t: 'Write a function with parameters', i: 'Write aire_rectangle(largeur, hauteur) that RETURNS the product, then print the result for two different rectangles.' },
  'fn-compose': { t: 'Compose two functions', i: 'On your own: nettoyer(texte) strips spaces and lowercases; presenter(texte) calls it, then formats. Print the result.' },
});
Object.assign(OBJ_I18N.es, {
  'fn-read-flow': { t: 'Seguir el flujo de una llamada', i: 'Inserta el script de práctica («Muéstrame la solución»), pulsa Run y observa: la salida NO sigue el orden de las líneas. ¿Por qué?' },
  'fn-return': { t: '¿print o return?', i: 'Añade la función doubler y usa lo que DEVUELVE dentro de un cálculo — algo que un simple print haría imposible.' },
  'fn-write': { t: 'Escribir una función con parámetros', i: 'Escribe aire_rectangle(largeur, hauteur) que DEVUELVA el producto y muestra el resultado para dos rectángulos distintos.' },
  'fn-compose': { t: 'Componer dos funciones', i: 'Tú solo: nettoyer(texte) quita espacios y mayúsculas; presenter(texte) la llama y luego da formato. Muestra el resultado.' },
});

Object.assign(MILESTONES, EXTRA_MILESTONES);

/* ── 8. Où se pratique chaque module ──────────────────────────────────────────
 * Sélectionner un module ne changeait que `state.module`, jamais `state.view` :
 * cohérent pour 23 modules sur 25, qui se pratiquent dans l'éditeur. Les deux
 * modules d'algorithmique sont les seuls dont l'atelier est ailleurs — on
 * restait donc sur l'éditeur alors que leurs jalons disent « dans l'atelier
 * Algo ». La table ci-dessous est consommée par les quatre handlers de
 * sélection (greffe « vue par module » dans build-v3.mjs).
 *
 * On force la vue AU MOMENT de la sélection, pas en permanence : l'onglet
 * Éditeur reste accessible depuis l'atelier.
 * ──────────────────────────────────────────────────────────────────────────── */
var VUE_MODULE = {
  'algo-order': 'algo',
  'algo-write': 'algo',
};

/* ── 9. Modules retirés du parcours (masqués, pas supprimés) ──────────────────
 * Décision du 8 août, à neuf jours du dépôt : le bac à sable « Mes propres
 * algorithmes » est encore fouillis. On masque l'onglet — et, avec lui, le
 * module `algo-write`, dont les TROIS jalons décrivent précisément cet écran
 * (« Dans le bac à sable, remplissez les trois champs », « Traduisez votre
 * plan en blocs »).
 *
 * Le rerouter vers les exercices aurait laissé trois consignes qui décrivent
 * un écran devenu invisible : on remplacerait un atelier fouillis par des
 * instructions fausses, ce qui est pire. Les réécrire, c'est du contenu neuf
 * en trois langues, que le calendrier ne permet pas.
 *
 * La branche Algorithmique garde `algo-order`, qui a de vrais exercices et
 * fonctionne. Personne ne compte les modules d'une branche ; tout le monde
 * voit une consigne qui ment.
 *
 * RIEN N'EST SUPPRIMÉ : le module, ses jalons, ses traductions et le code du
 * bac à sable restent en place. Vider cette table les fait tous revenir.
 * ──────────────────────────────────────────────────────────────────────────── */
var MODULES_MASQUES = { 'algo-write': true };

for (var _b of BRANCHES) {
  _b.modules = _b.modules.filter(function (id) { return !MODULES_MASQUES[id]; });
}
