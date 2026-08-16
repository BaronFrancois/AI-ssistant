/* ────────────────────────────────────────────────────────────────────────────
 * Contenu additionnel — exercices (nuit du 5 au 6 août).
 *
 * Injecté par build-v3.mjs JUSTE AVANT la classe logique : les constantes du
 * design existent déjà, on les ÉTEND sans toucher à l'export pristine.
 *
 * 1. PLAY_EXOS  : défis du Bac d'essai pour les 21 fiches qui retombaient sur
 *    les deux défis génériques (8 fiches méthode + 13 fiches jargon).
 * 2. OBJ_FALLBACK : texts honnêtes pour les jalons pas encore outillés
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
  append: ["Construisez la liste des carrés de 1 à 5 avec une boucle et .append().", "Remplacez basket.append(...) par basket = basket.append(...) et observez le None."],
  range: ["Affichez les nombres pairs de 0 à 10 avec range et son pas.", "Faites afficher 1 à 5 inclus — la borne de fin va vous surprendre."],
  'try': ["Convertissez « 12 » puis « douze » avec int() sous try : rattrapez la ValueError.", "Retirez le try/except et lisez la dernière ligne de l'erreur brute."],
  'j-fonction': ["Écrivez perimetre(l, h) sur le modèle de aire, testez avec 2 et 3.", "Appelez aire sans parenthèses : qu'affiche print(aire) ? Pourquoi rien ne se calcule ?"],
  'j-methode': ["Trouvez une TROISIÈME méthode de chaîne (essayez .title() ou .count()).", "Appliquez .upper() à un nombre : lisez l'erreur — les méthodes appartiennent à un type."],
  'j-classe': ["Ajoutez une méthode dormir() à la classe Chien et appelez-la.", "Oubliez self dans aboyer() et lisez le TypeError au moment de l'appel."],
  'j-objet': ["Créez DEUX chiens différents : chacun aboie — un plan, plusieurs objets.", "Comparez rex == medor puis rex == rex : que teste vraiment == ici ?"],
  'j-param': ["Ajoutez un deuxième paramètre humeur à saluer et utilisez-le dans le message.", "Appelez greet() sans argument : lisez l'erreur qui réclame le paramètre."],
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
  { id: 'col-dict', phase: 'accompagne', title: 'Retrouver par clé', instruction: "Créez un dictionnaire person, affichez une valeur par sa clé — puis testez .get() sur une clé absente.", done: false },
  { id: 'col-inventory', phase: 'autonomie', title: "L'inventaire", instruction: "Seul : un dictionnaire item → quantité, une boucle qui affiche « item : quantité », et le total des quantités avec sum().", done: false },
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
    hint: "Trois temps : basket = [] (vide), une boucle, et basket.append(élément) à chaque tour. .append() modifie la liste en place, sans rien renvoyer.",
    ok: "Votre liste s'est construite tour après tour — c'est LE motif d'accumulation, vous le réutiliserez partout. (Piège évité : basket = basket.append(...) l'aurait détruite avec un None.)",
    warn: "Il faut une liste vide au départ, une boucle, et un .append() DANS la boucle. Le Bac d'essai de la fiche .append() est parfait pour s'échauffer.",
    test: (code) => /\.append\s*\(/.test(code) && /(\bfor\b|\bwhile\b)/.test(code) && /\[\s*\]/.test(code),
    demo: [
      { line: 9, col: 0, len: 12, cap: "On part d'une liste VIDE : elle va se remplir." },
      { line: 10, col: 0, len: 20, cap: "À chaque tour de boucle…" },
      { line: 11, col: 4, len: 22, cap: "…append ajoute un élément en fin de liste." },
    ],
  },
  'col-dict': {
    lines: [], code: 'person["name"] · .get()',
    hint: "Un dictionnaire associe des clés à des valeurs : person[\"name\"] lit par la clé. Sur une clé absente, [ ] plante (KeyError) mais .get() renvoie None poliment.",
    ok: "Vous savez lire un dictionnaire des deux façons — et vous connaissez la différence qui sauve des programmes : .get() ne plante pas sur une clé absente.",
    warn: "Créez un dictionnaire {\"name\": ..., \"age\": ...}, lisez une clé avec [ ], puis essayez person.get(\"city\") : comparez les deux comportements.",
    test: (code) => /\{[^}]*:/.test(code) && /\.get\s*\(/.test(code),
    demo: [
      { line: 9, col: 0, len: 40, cap: "Des paires clé → valeur, entre accolades." },
      { line: 10, col: 0, len: 24, cap: "Lecture par la clé, entre crochets." },
      { line: 11, col: 0, len: 30, cap: ".get() sur une clé absente : None, pas de crash." },
    ],
  },
  'col-inventory': {
    lines: [], code: 'sum(stock.values())',
    hint: "Trois briques que vous avez déjà : un dictionnaire item → quantité, un for qui parcourt stock.items() (ou les clés), et sum(stock.values()) pour le total.",
    ok: "L'inventaire tourne : parcours du dictionnaire ET agrégat avec sum(). C'est exactement la forme des vrais programmes de gestion — en cinq lignes.",
    warn: "Le plan : stock = {\"pain\": 3, ...}, une boucle qui affiche chaque item avec sa quantité, puis print(sum(stock.values())). Construisez brique par brique, Run entre chaque.",
    test: (code) => /sum\s*\(/.test(code) && /\bfor\b/.test(code) && /\{[^}]*:/.test(code),
    demo: null,
  },
});

Object.assign(OBJ_SOL, {
  'col-read-list': { line: 8, del: 0, add: ['', 'notes = [12, 15, 9, 17]', 'print(notes[2])', 'print(notes[-1])'], note: "La liste d'entraînement et les deux lectures : index 2 (troisième) et index -1 (dernier)." },
  'col-append': { line: 8, del: 0, add: ['', 'basket = []', 'for item in ["pain", "lait", "riz"]:', '    basket.append(item)', 'print(basket)'], note: "Liste vide, boucle, append à chaque tour — le motif d'accumulation." },
  'col-dict': { line: 8, del: 0, add: ['', 'person = {"name": "Alice", "age": 25}', 'print(person["name"])', 'print(person.get("city"))'], note: "Lecture par clé avec [ ], puis .get() qui renvoie None au lieu de planter." },
  'col-inventory': { line: 8, del: 0, add: ['', 'stock = {"pain": 3, "lait": 2, "riz": 5}', 'for item in stock:', '    print(item, ":", stock[item])', 'print("total :", sum(stock.values()))'], note: "Parcours du dictionnaire puis total des quantités avec sum(stock.values())." },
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
  'col-dict': { t: 'Look up by key', i: 'Create a person dictionary, print a value by its key — then try .get() on a missing key.' },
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
  'col-dict': { t: 'Buscar por clave', i: 'Crea un diccionario person, muestra un valor por su clave y prueba .get() con una clave ausente.' },
  'col-inventory': { t: 'El inventario', i: 'Tú solo: un diccionario producto → cantidad, un bucle que muestre «producto: cantidad» y el total con sum().' },
});

/* ── 5. Correctifs pédagogiques des jalons D'ORIGINE ──────────────────────────
 * Ces jalons viennent de l'export pristine et ne peuvent pas y être modifiés.
 * On les surcharge ici. Deux défauts mesurés en simulant ce que vit l'élève
 * (enchaîner « Montre-moi la solution » sur tous les jalons d'un module) :
 *
 *  · write-goodbye définissait say_goodbye SANS jamais l'appeler. L'élève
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
      'def say_goodbye(name):',
      '    message = f"Au revoir, {name} !"',
      '    return message',
      '',
      'print(say_goodbye("Développeur"))',
    ],
    note: "Même structure que say_hello : def, une f-string, un return. La dernière ligne est essentielle — définir une fonction ne l'exécute pas. Il faut l'appeler, et afficher ce qu'elle retourne, sinon rien n'apparaît au terminal.",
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
    test: (code) => /def\s+shout\s*\(/.test(code) && /print\s*\(\s*shout\s*\(/.test(code),
    demo: [
      { line: 9, col: 0, len: 16, cap: "Cette ligne DÉFINIT shout — Python la retient, sans l'exécuter." },
      { line: 13, col: 0, len: 22, cap: "C'est CET appel qui déclenche le corps de la fonction." },
    ],
  },
  'fn-return': {
    lines: [], code: 'return vs print',
    hint: "print AFFICHE et rend None ; return REND une valeur que l'appelant peut réutiliser. Une fonction qui ne fait qu'afficher est un cul-de-sac.",
    ok: "C'est ça : double(4) rend 8, et cette valeur sert ensuite dans un calcul. Une fonction qui afficherait sans return ne pourrait pas être réutilisée.",
    warn: "Il manque la fonction double avec un return, puis une utilisation de sa valeur dans un calcul — pas seulement un affichage.",
    test: (code) => /def\s+double\s*\(/.test(code) && /return\s+/.test(code) && /double\s*\([^)]*\)\s*\+/.test(code),
    demo: [
      { line: 10, col: 4, len: 18, cap: "return rend la valeur à celui qui a appelé la fonction." },
      { line: 12, col: 0, len: 30, cap: "Ici on RÉUTILISE le résultat dans un calcul — impossible avec un simple affichage." },
    ],
  },
  'fn-write': {
    lines: [], code: 'rect_area(l, h)',
    hint: "Deux paramètres entre les parenthèses, un return qui rend le produit, puis un appel dont on affiche le résultat.",
    ok: "Votre fonction à deux paramètres marche. Changez les valeurs de l'appel et relancez : la même recette sert pour n'importe quel rectangle — c'est tout l'intérêt.",
    warn: "Pas encore : il faut def rect_area(width, height), un return du produit, et un appel affiché pour voir le résultat.",
    test: (code) => /def\s+rect_area\s*\(\s*\w+\s*,\s*\w+\s*\)/.test(code) && /return[^\n]*\*/.test(code) && /rect_area\s*\(\s*\d/.test(code),
    demo: [
      { line: 9, col: 0, len: 38, cap: "Deux paramètres : les deux informations dont la recette a besoin." },
      { line: 10, col: 4, len: 24, cap: "return rend le produit — la fonction n'affiche rien elle-même." },
      { line: 12, col: 0, len: 34, cap: "L'appel fournit les valeurs, et l'affichage montre ce qui revient." },
    ],
  },
  'fn-compose': {
    lines: [], code: 'clean() puis format_name()',
    hint: "Une fonction nettoie le texte (strip + lower), l'autre le met en forme et APPELLE la première. Composer, c'est faire faire le travail par la fonction qui sait le faire.",
    ok: "Deux fonctions, une seule responsabilité chacune, et la seconde s'appuie sur la première. C'est le geste qui rend un programme lisible quand il grandit.",
    warn: "Il manque la composition : format_name doit appeler clean plutôt que refaire le nettoyage elle-même.",
    test: (code) => /def\s+clean\s*\(/.test(code) && /def\s+format_name\s*\(/.test(code) && /def\s+format_name[\s\S]*clean\s*\(/.test(code),
    demo: [
      { line: 9, col: 0, len: 20, cap: "clean : une seule responsabilité, enlever le bruit du texte." },
      { line: 13, col: 4, len: 30, cap: "format_name APPELLE clean — elle ne refait pas le travail." },
    ],
  },
});

Object.assign(OBJ_SOL, {
  'fn-read-flow': {
    anchor: 'appel', after: true, line: 8, del: 0,
    add: ['', 'def shout(text):', '    return text.upper()', '', 'print("avant l\'appel")', 'print(shout("on y va"))'],
    note: "Le corps de shout ne s'exécute PAS à la ligne def : Python le met de côté. Lancez Run — « avant l'appel » s'affiche d'abord, alors que la fonction est écrite plus haut. C'est l'appel, en dernière ligne, qui déclenche le travail.",
  },
  'fn-return': {
    anchor: 'appel', after: true, line: 8, del: 0,
    add: ['', 'def double(n):', '    return n * 2', '', 'total = double(4) + double(5)', 'print("total :", total)'],
    note: "return rend une valeur à l'appelant, au lieu de l'afficher et de l'oublier. C'est ce qui permet de la RÉUTILISER : ici les deux résultats s'additionnent. Avec un simple affichage dans la fonction, ce calcul serait impossible.",
  },
  'fn-write': {
    anchor: 'appel', after: true, line: 8, del: 0,
    add: ['', 'def rect_area(width, height):', '    return width * height', '', 'print("aire 3x4 :", rect_area(3, 4))', 'print("aire 10x2 :", rect_area(10, 2))'],
    note: "Deux paramètres, un return, et deux appels avec des valeurs différentes. La même recette sert pour n'importe quel rectangle — c'est exactement pour ça qu'on écrit une fonction plutôt que de recopier le calcul.",
  },
  'fn-compose': {
    anchor: 'appel', after: true, line: 8, del: 0,
    add: ['', 'def clean(text):', '    return text.strip().lower()', '', 'def format_name(text):', '    cleaned = clean(text)', '    return cleaned.capitalize()', '', 'print(format_name("   bONJOUR le monde   "))'],
    note: "format_name ne refait pas le nettoyage : elle APPELLE clean. Chaque fonction garde une seule responsabilité, et corriger le nettoyage se fera à un seul endroit. C'est ce découpage qui empêche un programme de devenir illisible.",
  },
});

EXTRA_MILESTONES['functions'] = [
  { id: 'fn-read-flow', phase: 'comprendre', title: "Suivre le flux d'un appel", instruction: "Insérez le script d'entraînement (« Montre-moi la solution »), lancez Run, et observez : l'affichage ne suit PAS l'ordre des lignes. Pourquoi ?", done: false },
  { id: 'fn-return', phase: 'comprendre', title: 'print ou return ?', instruction: "Ajoutez la fonction double et servez-vous de ce qu'elle REND dans un calcul — ce qu'un simple affichage rendrait impossible.", done: false },
  { id: 'fn-write', phase: 'accompagne', title: 'Écrire une fonction à paramètres', instruction: "Écrivez rect_area(width, height) qui RETOURNE le produit, puis affichez le résultat pour deux rectangles différents.", done: false },
  { id: 'fn-compose', phase: 'autonomie', title: 'Composer deux fonctions', instruction: "Seul : clean(text) enlève espaces et majuscules ; format_name(text) l'appelle puis met en forme. Affichez le résultat.", done: false },
];

Object.assign(OBJ_I18N.en, {
  'fn-read-flow': { t: 'Follow the flow of a call', i: 'Insert the practice script (“Show me the solution”), hit Run, and notice: the output does NOT follow the order of the lines. Why?' },
  'fn-return': { t: 'print or return?', i: 'Add the double function and use what it RETURNS inside a calculation — something a plain print would make impossible.' },
  'fn-write': { t: 'Write a function with parameters', i: 'Write rect_area(width, height) that RETURNS the product, then print the result for two different rectangles.' },
  'fn-compose': { t: 'Compose two functions', i: 'On your own: clean(text) strips spaces and lowercases; format_name(text) calls it, then formats. Print the result.' },
});
Object.assign(OBJ_I18N.es, {
  'fn-read-flow': { t: 'Seguir el flujo de una llamada', i: 'Inserta el script de práctica («Muéstrame la solución»), pulsa Run y observa: la salida NO sigue el orden de las líneas. ¿Por qué?' },
  'fn-return': { t: '¿print o return?', i: 'Añade la función double y usa lo que DEVUELVE dentro de un cálculo — algo que un simple print haría imposible.' },
  'fn-write': { t: 'Escribir una función con parámetros', i: 'Escribe rect_area(width, height) que DEVUELVA el producto y muestra el resultado para dos rectángulos distintos.' },
  'fn-compose': { t: 'Componer dos funciones', i: 'Tú solo: clean(text) quita espacios y mayúsculas; format_name(text) la llama y luego da formato. Muestra el resultado.' },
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
 * Décision du 8 août, à neuf jours du dépôt : le bac à sable « Mes cleaneds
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

/* ── Fiches de Lexique pour les mots structurants qui n'en avaient pas ────────
 * Onze mots portaient une définition d'une phrase, sans exemple ni test : ceux
 * dont un élève a le plus besoin quand il aborde les cours avancés. Chacun
 * devient une fiche du Jargon, avec du code qui tourne et une question qui
 * vérifie la compréhension plutôt que la mémoire.
 * ────────────────────────────────────────────────────────────────────────── */
JARGON_CARDS.push(
  {
    id: 'j-responsabilite', title: 'Responsabilité', cat: 'Jargon',
    desc: "Une raison de changer. Une fonction qui en a trois se casse de trois façons.",
    code: '# Trois responsabilités dans une seule fonction\ndef envoyer(client, montant):\n    total = montant * 1.2      # calculer\n    ligne = f"{client} : {total}" # mettre en forme\n    print(ligne)                # envoyer\n\n# Une chacune : trois raisons de changer, séparées\ndef total_ttc(montant):\n    return round(montant * 1.2, 2)',
    kw: 'jargon responsabilite srp couplage decouper roles architecture',
    quiz: { q: "Pourquoi séparer une fonction qui calcule ET affiche ?", opts: ['Pour changer le calcul sans toucher à l\u2019affichage', 'Pour que le code aille plus vite', 'Parce que Python l\u2019exige'], ok: 0, why: "Chaque morceau a sa propre raison de changer : le taux de TVA n'a rien à voir avec le format du texte." },
  },
  {
    id: 'j-couplage', title: 'Couplage', cat: 'Jargon',
    desc: "Ce qui oblige à modifier un morceau quand un autre change.",
    code: '# Fortement couplé : le calcul connaît le format\ndef facture(montant):\n    return f"{montant * 1.2} EUR"\n\n# Découplé : chacun son travail\ndef total(montant):\n    return round(montant * 1.2, 2)\n\ndef afficher(valeur):\n    return f"{valeur} EUR"',
    kw: 'jargon couplage decouplage dependance architecture modifier',
    quiz: { q: "Deux fonctions sont fortement couplées quand…", opts: ['Modifier l\u2019une force à modifier l\u2019autre', 'Elles sont dans le même fichier', 'Elles ont le même nombre de lignes'], ok: 0, why: "Le couplage se mesure en modifications entraînées, pas en proximité dans le fichier." },
  },
  {
    id: 'j-injection-sql', title: 'Injection SQL', cat: 'Jargon',
    desc: "Quand la saisie d'un utilisateur devient du code exécuté par la base.",
    code: '# JAMAIS : la saisie devient du SQL\nnom = "alice\' OR \'1\'=\'1"\nreq = "SELECT role FROM users WHERE name = \'" + nom + "\'"\n# → renvoie TOUTE la table\n\n# La seule forme sûre : un ? et la valeur à part\ndb.execute("SELECT role FROM users WHERE name = ?", (nom,))',
    kw: 'jargon injection sql securite faille concatenation parametree',
    quiz: { q: "Qu'est-ce qui crée la faille ?", opts: ['Coller la saisie dans le texte de la requête', 'Lire la base trop souvent', 'Oublier le commit'], ok: 0, why: "Dès que la donnée est collée au SQL, le moteur ne peut plus les distinguer. Le ? règle la question définitivement." },
  },
  {
    id: 'j-metrique', title: 'Métrique', cat: 'Jargon',
    desc: "Un chiffre suivi dans le temps. Le log raconte un cas, la métrique montre la tendance.",
    code: 'TOTAL = {"appels": 0, "echecs": 0}\n\ndef mesurer(ok):\n    TOTAL["appels"] += 1\n    if not ok:\n        TOTAL["echecs"] += 1\n\ndef taux_erreur():\n    a = TOTAL["appels"]\n    return round(100 * TOTAL["echecs"] / a, 1) if a else 0.0',
    kw: 'jargon metrique observabilite compteur taux erreur monitoring',
    quiz: { q: "À quoi sert une métrique, face à un log ?", opts: ['Voir une tendance sur l\u2019ensemble', 'Comprendre un incident précis', 'Remplacer les tests'], ok: 0, why: "Le log donne le détail d'un cas ; la métrique dit si le problème est isolé ou général." },
  },
  {
    id: 'j-annotation', title: 'Annotation de type', cat: 'Jargon',
    desc: "Annoncer ce qu'une fonction accepte et rend. Python ne l'impose pas — vos outils, si.",
    code: 'def remise(prix: float, taux: float) -> float:\n    """Le contrat est lisible sans ouvrir le corps."""\n    return prix - prix * taux\n\n# Annoncer ne vérifie rien : ceci passe sans broncher\nremise(200, 5)   # rend un prix négatif',
    kw: 'jargon annotation type contrat typage hint signature',
    quiz: { q: "Une annotation de type…", opts: ['Documente sans vérifier à l\u2019exécution', 'Empêche un mauvais type d\u2019entrer', 'Accélère le programme'], ok: 0, why: "Pour garantir vraiment le contrat, il faut un test dans la fonction et un raise." },
  },
  {
    id: 'j-assert', title: 'assert', cat: 'Jargon',
    desc: "Affirme qu'une chose est vraie. Silence si elle l'est, arrêt net sinon.",
    code: 'def total_ttc(montant, taux=0.20):\n    return round(montant * (1 + taux), 2)\n\ndef test_total_ttc():\n    assert total_ttc(100) == 120.0\n    assert total_ttc(0) == 0.0        # cas limite\n\ntest_total_ttc()   # un test jamais appelé ne prouve rien',
    kw: 'jargon assert test tdd verifier attendu limite',
    quiz: { q: "Que fait un assert quand l'affirmation est vraie ?", opts: ['Rien du tout', 'Il affiche « ok »', 'Il rend True'], ok: 0, why: "Un test qui passe est silencieux. C'est l'échec qui parle — et qui arrête tout." },
  },
  {
    id: 'j-traceback', title: 'Traceback', cat: 'Jargon',
    desc: "Le rapport d'erreur. Il se lit par la FIN : le type d'abord, puis l'endroit.",
    code: '# Traceback (most recent call last):\n#   File "main.py", line 6, in <module>\n#     total += commande["qty"]\n#              ~~~~~~~~^^^^^^^\n# KeyError: \'qty\'\n#\n# Dernière ligne = quoi. Avant-dernière = où.',
    kw: 'jargon traceback erreur pile debug lire message',
    quiz: { q: "Par où commencer la lecture d'un traceback ?", opts: ['Par la fin', 'Par le début', 'Par le milieu'], ok: 0, why: "La dernière ligne donne le type d'erreur, celle du dessus l'endroit exact. Le reste est le chemin d'appel." },
  },
  {
    id: 'j-requete-parametree', title: 'Requête paramétrée', cat: 'Jargon',
    desc: "Des ? dans la requête, les valeurs passées à part. La seule forme sûre.",
    code: '# Le ? tient la place ; la valeur voyage séparément\ndb.execute(\n    "INSERT INTO clients VALUES (?, ?, ?)",\n    (2, "Bruno", "Lille"),\n)\ndb.commit()   # sans lui, rien n\'est enregistré',
    kw: 'jargon requete parametree sql securite placeholder commit',
    quiz: { q: "Pourquoi les valeurs passent-elles à part ?", opts: ['Pour que le moteur les traite comme des données', 'Pour écrire moins de code', 'Pour aller plus vite'], ok: 0, why: "Quoi que contienne la valeur, elle ne peut plus devenir du SQL exécutable." },
  },
  {
    id: 'j-decorateur', title: 'Décorateur', cat: 'Jargon',
    desc: "Une ligne en @ qui enregistre ou transforme la fonction juste en dessous.",
    code: 'ROUTES = {}\n\ndef route(chemin):\n    def enregistrer(fn):\n        ROUTES[chemin] = fn\n        return fn\n    return enregistrer\n\n@route("/sante")\ndef sante():\n    return {"etat": "ok"}\n\nprint(ROUTES["/sante"]())',
    kw: 'jargon decorateur arobase route framework enregistrer wrapper',
    quiz: { q: "Que fait @route(\"/sante\") ?", opts: ['Il enregistre la fonction sous ce chemin', 'Il appelle la fonction aussitôt', 'Il renomme la fonction'], ok: 0, why: "Le décorateur reçoit la fonction et en fait ce qu'il veut : ici, l'inscrire dans un registre." },
  },
  {
    id: 'j-set', title: 'set (ensemble)', cat: 'Jargon',
    desc: "Pas de doublons, recherche immédiate — mais l'ordre d'arrivée est perdu.",
    code: 'emails = ["a@x.fr", "b@x.fr", "a@x.fr"]\n\n# Une liste : il faut la parcourir pour chercher\n"a@x.fr" in emails      # coût qui grandit\n\n# Un ensemble : réponse immédiate, doublons exclus\nuniques = set(emails)   # {"a@x.fr", "b@x.fr"}\nlen(uniques)            # 2',
    kw: 'jargon set ensemble doublon unique recherche performance',
    quiz: { q: "Que perd-on en passant d'une liste à un set ?", opts: ['L\u2019ordre d\u2019arrivée', 'La possibilité de compter', 'Les valeurs en double, qui manquent ensuite'], ok: 0, why: "Le set dédoublonne et cherche vite, mais ne garde pas l'ordre. Pour compter les occurrences, il faut un dictionnaire." },
  },
  {
    id: 'j-pipeline', title: 'Pipeline (CI/CD)', cat: 'Jargon',
    desc: "La suite d'étapes automatiques entre un commit et la production.",
    code: 'ETAPES = ["install", "lint", "test", "build", "deploy"]\n\ndef lancer(etapes):\n    for e in etapes:\n        ok = e != "test"        # simulons un échec\n        print(e, "->", "ok" if ok else "ECHEC")\n        if not ok:\n            return False        # on s\'arrête au premier rouge\n    return True',
    kw: 'jargon pipeline ci cd devops etape deploiement automatiser',
    quiz: { q: "Pourquoi le test vient-il AVANT le déploiement ?", opts: ['Pour empêcher de livrer du code cassé', 'Parce que c\u2019est plus rapide', 'Pour économiser des étapes'], ok: 0, why: "Une chaîne qui déploie sans s'arrêter sur un test rouge ne protège de rien." },
  },
);

/* Quel mot de l'étape mène à quelle fiche, quand le libellé du mot n'est pas le
   titre de la fiche. Sans cette table, le clic ne trouvait rien et retombait sur
   le mentor — c'était le cas de « responsabilité », « couplage », « métrique »… */
const MOT_VERS_FICHE = {
  'responsabilité': 'Responsabilité',
  'couplage': 'Couplage',
  'découplage': 'Couplage',
  'injection SQL': 'Injection SQL',
  'requête paramétrée': 'Requête paramétrée',
  'métrique': 'Métrique',
  'annotation': 'Annotation de type',
  'type': 'Annotation de type',
  'contrat': 'Annotation de type',
  'assert': 'assert',
  'test_': 'assert',
  'traceback': 'Traceback',
  'décorateur': 'Décorateur',
  'route': 'Décorateur',
  'registre': 'Décorateur',
  'set': 'set (ensemble)',
  'doublon': 'set (ensemble)',
  'pipeline': 'Pipeline (CI/CD)',
  'étape': 'Pipeline (CI/CD)',
  'déploiement': 'Pipeline (CI/CD)',
  'branche': 'Pipeline (CI/CD)',
};



/* ── Traduction des fiches du Lexique ─────────────────────────────────────────
 * Les fiches n'avaient aucune table de traduction : en EN et ES, la description,
 * le code commenté et le test rapide restaient en français. On traduit par
 * identifiant de fiche, et `ficheTraduite()` sert le rendu.
 *
 * Le code d'exemple garde ses identifiants Python — seuls les commentaires et
 * les chaînes affichées changent de langue.
 * ────────────────────────────────────────────────────────────────────────── */
const FICHE_TR = {
  en: {
    'j-responsabilite': {
      title: 'Responsibility', desc: "One reason to change. A function with three breaks in three ways.",
      code: '# Three responsibilities in a single function\ndef send(customer, amount):\n    total = amount * 1.2       # compute\n    line = f"{customer} : {total}" # format\n    print(line)                # send\n\n# One each: three reasons to change, kept apart\ndef gross_total(amount):\n    return round(amount * 1.2, 2)',
      quiz: { q: "Why split a function that computes AND prints?", opts: ['To change the calculation without touching the display', 'To make the code run faster', 'Because Python requires it'], why: "Each piece has its own reason to change: the VAT rate has nothing to do with the text format." },
    },
    'j-couplage': {
      title: 'Coupling', desc: "What forces you to change one piece when another changes.",
      code: '# Tightly coupled: the calculation knows the format\ndef invoice(amount):\n    return f"{amount * 1.2} EUR"\n\n# Decoupled: each does its own job\ndef total(amount):\n    return round(amount * 1.2, 2)\n\ndef display(value):\n    return f"{value} EUR"',
      quiz: { q: "Two functions are tightly coupled when…", opts: ['Changing one forces you to change the other', 'They sit in the same file', 'They have the same number of lines'], why: "Coupling is measured in changes it drags along, not in closeness inside the file." },
    },
    'j-injection-sql': {
      title: 'SQL injection', desc: "When a user's input becomes code run by the database.",
      code: '# NEVER: the input becomes SQL\nname = "alice\' OR \'1\'=\'1"\nq = "SELECT role FROM users WHERE name = \'" + name + "\'"\n# → hands back the WHOLE table\n\n# The only safe form: a ? and the value apart\ndb.execute("SELECT role FROM users WHERE name = ?", (name,))',
      quiz: { q: "What creates the flaw?", opts: ['Gluing the input into the text of the query', 'Reading the database too often', 'Forgetting the commit'], why: "As soon as the data is glued to the SQL, the engine can no longer tell them apart. The ? settles it for good." },
    },
    'j-metrique': {
      title: 'Metric', desc: "A figure tracked over time. The log tells one case, the metric shows the trend.",
      code: 'TOTAL = {"calls": 0, "failures": 0}\n\ndef measure(ok):\n    TOTAL["calls"] += 1\n    if not ok:\n        TOTAL["failures"] += 1\n\ndef error_rate():\n    c = TOTAL["calls"]\n    return round(100 * TOTAL["failures"] / c, 1) if c else 0.0',
      quiz: { q: "What is a metric for, next to a log?", opts: ['Seeing a trend across the whole', 'Understanding one precise incident', 'Replacing the tests'], why: "The log gives the detail of one case; the metric says whether the problem is isolated or general." },
    },
    'j-annotation': {
      title: 'Type annotation', desc: "Announcing what a function accepts and hands back. Python does not enforce it — your tools do.",
      code: 'def discount(price: float, rate: float) -> float:\n    """The contract reads without opening the body."""\n    return price - price * rate\n\n# Announcing checks nothing: this goes through\ndiscount(200, 5)   # hands back a negative price',
      quiz: { q: "A type annotation…", opts: ['Documents without checking at runtime', 'Stops a wrong type from getting in', 'Speeds the program up'], why: "To genuinely guarantee the contract, you need a test inside the function and a raise." },
    },
    'j-assert': {
      title: 'assert', desc: "States that something is true. Silence if it is, a dead stop if not.",
      code: 'def gross_total(amount, rate=0.20):\n    return round(amount * (1 + rate), 2)\n\ndef test_gross_total():\n    assert gross_total(100) == 120.0\n    assert gross_total(0) == 0.0        # edge case\n\ntest_gross_total()   # a test never called proves nothing',
      quiz: { q: "What does an assert do when the statement is true?", opts: ['Nothing at all', 'It prints “ok”', 'It hands back True'], why: "A passing test is silent. It is the failure that speaks — and stops everything." },
    },
    'j-traceback': {
      title: 'Traceback', desc: "The error report. Read it from the END: the type first, then the place.",
      code: '# Traceback (most recent call last):\n#   File "main.py", line 6, in <module>\n#     total += order["qty"]\n#              ~~~~~^^^^^^^\n# KeyError: \'qty\'\n#\n# Last line = what. Line above = where.',
      quiz: { q: "Where do you start reading a traceback?", opts: ['At the end', 'At the beginning', 'In the middle'], why: "The last line gives the type of error, the one above it the exact place. The rest is the call path." },
    },
    'j-requete-parametree': {
      title: 'Parameterised query', desc: "? in the query, the values passed apart. The only safe form.",
      code: '# The ? holds the place; the value travels separately\ndb.execute(\n    "INSERT INTO clients VALUES (?, ?, ?)",\n    (2, "Bruno", "Lille"),\n)\ndb.commit()   # without it, nothing is saved',
      quiz: { q: "Why do the values travel separately?", opts: ['So the engine treats them as data', 'To write less code', 'To go faster'], why: "Whatever the value holds, it can no longer become executable SQL." },
    },
    'j-decorateur': {
      title: 'Decorator', desc: "An @ line that registers or transforms the function just below it.",
      code: 'ROUTES = {}\n\ndef route(path):\n    def register(fn):\n        ROUTES[path] = fn\n        return fn\n    return register\n\n@route("/health")\ndef health():\n    return {"status": "ok"}\n\nprint(ROUTES["/health"]())',
      quiz: { q: "What does @route(\"/health\") do?", opts: ['It registers the function under that path', 'It calls the function straight away', 'It renames the function'], why: "The decorator receives the function and does what it likes with it: here, listing it in a registry." },
    },
    'j-set': {
      title: 'set', desc: "No duplicates, instant search — but the order of arrival is lost.",
      code: 'emails = ["a@x.com", "b@x.com", "a@x.com"]\n\n# A list: you have to walk it to search\n"a@x.com" in emails      # cost that grows\n\n# A set: instant answer, duplicates excluded\nunique = set(emails)     # {"a@x.com", "b@x.com"}\nlen(unique)              # 2',
      quiz: { q: "What do you lose moving from a list to a set?", opts: ['The order of arrival', 'The ability to count', 'The duplicate values, missing afterwards'], why: "The set de-duplicates and searches fast, but does not keep the order. To count occurrences you need a dictionary." },
    },
    'j-pipeline': {
      title: 'Pipeline (CI/CD)', desc: "The chain of automatic steps between a commit and production.",
      code: 'STEPS = ["install", "lint", "test", "build", "deploy"]\n\ndef run(steps):\n    for s in steps:\n        ok = s != "test"        # let\'s simulate a failure\n        print(s, "->", "ok" if ok else "FAILED")\n        if not ok:\n            return False        # we stop at the first red\n    return True',
      quiz: { q: "Why does the test come BEFORE the deployment?", opts: ['To stop broken code from shipping', 'Because it is faster', 'To save steps'], why: "A chain that deploys without stopping on a red test protects nothing." },
    },
  },
  es: {
    'j-responsabilite': {
      title: 'Responsabilidad', desc: "Una razón para cambiar. Una función que tiene tres se rompe de tres formas.",
      code: '# Tres responsabilidades en una sola función\ndef enviar(cliente, importe):\n    total = importe * 1.2        # calcular\n    linea = f"{cliente} : {total}" # formatear\n    print(linea)                 # enviar\n\n# Una cada una: tres razones para cambiar, separadas\ndef total_con_iva(importe):\n    return round(importe * 1.2, 2)',
      quiz: { q: "¿Por qué separar una función que calcula Y muestra?", opts: ['Para cambiar el cálculo sin tocar la salida', 'Para que el código vaya más rápido', 'Porque Python lo exige'], why: "Cada pieza tiene su propia razón de cambiar: el tipo de IVA no tiene nada que ver con el formato del texto." },
    },
    'j-couplage': {
      title: 'Acoplamiento', desc: "Lo que obliga a modificar una pieza cuando cambia otra.",
      code: '# Muy acoplado: el cálculo conoce el formato\ndef factura(importe):\n    return f"{importe * 1.2} EUR"\n\n# Desacoplado: cada uno con su trabajo\ndef total(importe):\n    return round(importe * 1.2, 2)\n\ndef mostrar(valor):\n    return f"{valor} EUR"',
      quiz: { q: "Dos funciones están muy acopladas cuando…", opts: ['Modificar una obliga a modificar la otra', 'Están en el mismo archivo', 'Tienen el mismo número de líneas'], why: "El acoplamiento se mide en modificaciones que arrastra, no en cercanía dentro del archivo." },
    },
    'j-injection-sql': {
      title: 'Inyección SQL', desc: "Cuando la entrada de un usuario se convierte en código que ejecuta la base.",
      code: '# NUNCA: la entrada se convierte en SQL\nnombre = "alice\' OR \'1\'=\'1"\nq = "SELECT role FROM users WHERE name = \'" + nombre + "\'"\n# → devuelve TODA la tabla\n\n# La única forma segura: un ? y el valor aparte\ndb.execute("SELECT role FROM users WHERE name = ?", (nombre,))',
      quiz: { q: "¿Qué crea el agujero de seguridad?", opts: ['Pegar la entrada en el texto de la consulta', 'Leer la base demasiado a menudo', 'Olvidar el commit'], why: "En cuanto el dato se pega al SQL, el motor ya no puede distinguirlos. El ? zanja el asunto definitivamente." },
    },
    'j-metrique': {
      title: 'Métrica', desc: "Una cifra seguida en el tiempo. El log cuenta un caso, la métrica muestra la tendencia.",
      code: 'TOTAL = {"llamadas": 0, "fallos": 0}\n\ndef medir(ok):\n    TOTAL["llamadas"] += 1\n    if not ok:\n        TOTAL["fallos"] += 1\n\ndef tasa_error():\n    n = TOTAL["llamadas"]\n    return round(100 * TOTAL["fallos"] / n, 1) if n else 0.0',
      quiz: { q: "¿Para qué sirve una métrica, frente a un log?", opts: ['Ver una tendencia en el conjunto', 'Entender un incidente concreto', 'Sustituir las pruebas'], why: "El log da el detalle de un caso; la métrica dice si el problema está aislado o es general." },
    },
    'j-annotation': {
      title: 'Anotación de tipo', desc: "Anunciar qué acepta y qué devuelve una función. Python no lo impone; tus herramientas, sí.",
      code: 'def descuento(precio: float, tasa: float) -> float:\n    """El contrato se lee sin abrir el cuerpo."""\n    return precio - precio * tasa\n\n# Anunciar no comprueba nada: esto pasa sin más\ndescuento(200, 5)   # devuelve un precio negativo',
      quiz: { q: "Una anotación de tipo…", opts: ['Documenta sin comprobar en ejecución', 'Impide que entre un tipo equivocado', 'Acelera el programa'], why: "Para garantizar de verdad el contrato hacen falta una comprobación dentro de la función y un raise." },
    },
    'j-assert': {
      title: 'assert', desc: "Afirma que algo es cierto. Silencio si lo es, parada en seco si no.",
      code: 'def total_con_iva(importe, tasa=0.20):\n    return round(importe * (1 + tasa), 2)\n\ndef test_total_con_iva():\n    assert total_con_iva(100) == 120.0\n    assert total_con_iva(0) == 0.0     # caso límite\n\ntest_total_con_iva()  # una prueba nunca llamada no prueba nada',
      quiz: { q: "¿Qué hace un assert cuando la afirmación es cierta?", opts: ['Nada en absoluto', 'Muestra «ok»', 'Devuelve True'], why: "Una prueba que pasa es silenciosa. Es el fallo el que habla, y el que detiene todo." },
    },
    'j-traceback': {
      title: 'Traceback', desc: "El informe de error. Se lee por el FINAL: primero el tipo y después el lugar.",
      code: '# Traceback (most recent call last):\n#   File "main.py", line 6, in <module>\n#     total += pedido["qty"]\n#              ~~~~~~^^^^^^^\n# KeyError: \'qty\'\n#\n# Última línea = qué. La de encima = dónde.',
      quiz: { q: "¿Por dónde se empieza a leer un traceback?", opts: ['Por el final', 'Por el principio', 'Por el medio'], why: "La última línea da el tipo de error y la de encima el lugar exacto. El resto es la ruta de llamadas." },
    },
    'j-requete-parametree': {
      title: 'Consulta parametrizada', desc: "? en la consulta y los valores aparte. La única forma segura.",
      code: '# El ? ocupa el lugar; el valor viaja aparte\ndb.execute(\n    "INSERT INTO clients VALUES (?, ?, ?)",\n    (2, "Bruno", "Lille"),\n)\ndb.commit()   # sin él, no se guarda nada',
      quiz: { q: "¿Por qué los valores viajan aparte?", opts: ['Para que el motor los trate como datos', 'Para escribir menos código', 'Para ir más rápido'], why: "Contenga lo que contenga el valor, ya no puede convertirse en SQL ejecutable." },
    },
    'j-decorateur': {
      title: 'Decorador', desc: "Una línea con @ que registra o transforma la función de justo debajo.",
      code: 'ROUTES = {}\n\ndef route(ruta):\n    def registrar(fn):\n        ROUTES[ruta] = fn\n        return fn\n    return registrar\n\n@route("/salud")\ndef salud():\n    return {"estado": "ok"}\n\nprint(ROUTES["/salud"]())',
      quiz: { q: "¿Qué hace @route(\"/salud\")?", opts: ['Registra la función bajo esa ruta', 'Llama a la función de inmediato', 'Renombra la función'], why: "El decorador recibe la función y hace con ella lo que quiere: aquí, inscribirla en un registro." },
    },
    'j-set': {
      title: 'set (conjunto)', desc: "Sin duplicados y búsqueda inmediata, pero se pierde el orden de llegada.",
      code: 'correos = ["a@x.es", "b@x.es", "a@x.es"]\n\n# Una lista: hay que recorrerla para buscar\n"a@x.es" in correos      # coste que crece\n\n# Un conjunto: respuesta inmediata, sin duplicados\nunicos = set(correos)    # {"a@x.es", "b@x.es"}\nlen(unicos)              # 2',
      quiz: { q: "¿Qué se pierde al pasar de una lista a un conjunto?", opts: ['El orden de llegada', 'La posibilidad de contar', 'Los valores duplicados, que faltan después'], why: "El conjunto elimina duplicados y busca rápido, pero no conserva el orden. Para contar apariciones hace falta un diccionario." },
    },
    'j-pipeline': {
      title: 'Pipeline (CI/CD)', desc: "La cadena de pasos automáticos entre un commit y producción.",
      code: 'PASOS = ["install", "lint", "test", "build", "deploy"]\n\ndef lanzar(pasos):\n    for p in pasos:\n        ok = p != "test"        # simulemos un fallo\n        print(p, "->", "ok" if ok else "FALLO")\n        if not ok:\n            return False        # paramos en el primer rojo\n    return True',
      quiz: { q: "¿Por qué la prueba va ANTES del despliegue?", opts: ['Para impedir que se publique código roto', 'Porque es más rápido', 'Para ahorrar pasos'], why: "Una cadena que despliega sin detenerse ante una prueba en rojo no protege de nada." },
    },
  },
};

