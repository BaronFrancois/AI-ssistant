/* ────────────────────────────────────────────────────────────────────────────
 * Identifiants Python en anglais dans les trois langues.
 *
 * `def`, `return`, `print`, `if` sont des mots-clés anglais intraduisibles :
 * `def dire_bonjour(nom)` n'est pas du code en français, c'est du franglais.
 * Une seule convention — celle que l'élève lira partout ailleurs — et un seul
 * jeu de tests, au lieu d'une vérification par langue.
 *
 * Ce qui NE change PAS : les textes AFFICHÉS et les commentaires suivent la
 * langue de l'élève. `print("Bonjour, {name} !")` en français,
 * `print("Hello, {name}!")` en anglais — sinon la sortie du terminal devient
 * anglaise et l'élève perd la récompense de son exécution.
 *
 * SOURCE UNIQUE : appliqué à l'export par build-v3.mjs, et au même export par
 * audit-content.mjs. Deux listes auraient divergé, et l'audit aurait cessé de
 * refléter ce que voit l'élève — c'est exactement ce qui vient d'arriver.
 * ──────────────────────────────────────────────────────────────────────────── */

/**
 * [motif, remplacement, occurrences MINIMALES attendues].
 *
 * Minimum et non compte exact : le design itère et ajoute du contenu à chaque
 * export — les comptes montent pour de bonnes raisons, et une égalité stricte
 * faisait échouer le build sur un simple ajout d'exercice. Ce qu'il faut
 * détecter, c'est la disparition : si un motif tombe sous son minimum, c'est
 * que le design l'a renommé lui-même et que la ligne ci-dessous est devenue
 * un mensonge qu'il faut retirer.
 */
export const RENOMMAGES = [
  ['dire_bonjour', 'say_hello', 11],
  ['dire_au_revoir', 'say_goodbye', 5],
  ['saluer(', 'greet(', 3],
  ['(nom)', '(name)', 10],
  ['{nom}', '{name}', 19],
  ["arg: 'nom'", "arg: 'name'", 1],
  ['annee', 'year', 13],
];

/**
 * Anglicise les identifiants d'un export.
 * @param {string} src        le contenu de design/v3/AIssistant.dc.html
 * @param {boolean} strict    si vrai, échoue quand un compte ne correspond pas
 *                            (utilisé par le build : un export qui a bougé doit
 *                            se signaler bruyamment plutôt que produire un
 *                            front à moitié renommé).
 */
export function angliciser(src, strict = true) {
  let out = src;
  for (const [de, vers, minimum] of RENOMMAGES) {
    const n = out.split(de).length - 1;
    if (strict && n < minimum) {
      throw new Error(
        `[identifiants] renommage « ${de} » : ${n} occurrence(s), au moins ${minimum} attendue(s). ` +
        `Le design l'a probablement renommé lui-même — retirer la ligne de scripts/identifiants-anglais.mjs.`
      );
    }
    out = out.split(de).join(vers);
  }
  return out;
}
