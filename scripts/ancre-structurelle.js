/* ────────────────────────────────────────────────────────────────────────────
 * Où insérer une solution — ancre STRUCTURELLE, pas textuelle.
 *
 * Les solutions s'ancraient sur `dire_bonjour("`. Mesuré : ce texte n'existe
 * qu'en français. buildStartCode(l) régénère main.py par langue, et la
 * fonction s'appelle say_hello en EN comme en ES. L'ancre ne matchait donc
 * pas, et le runtime retombait EN SILENCE sur l'index absolu — ce qui ramène
 * exactement la dérive que les ancres corrigeaient.
 *
 * Sur un fichier neuf l'écart est invisible (ancre et repli tombent au même
 * endroit). Il apparaît en cascade : dans syntax-basics, `print("fini")`
 * s'insère après l'appel en FR, et AVANT lui en EN — alors que sa note affirme
 * qu'il s'exécute après.
 *
 * L'invariant retenu : la DERNIÈRE LIGNE D'APPEL DE PREMIER NIVEAU. C'est-à-
 * dire une ligne non vide, non indentée (donc exécutée au lancement), qui
 * n'est ni un commentaire ni une déclaration, et qui contient un appel. Aucun
 * identifiant n'y intervient : elle se résout dans n'importe quelle langue.
 *
 * Ce fichier est la SOURCE UNIQUE : il est injecté dans la page par
 * build-v3.mjs et évalué par audit-content.mjs. Deux copies auraient dérivé,
 * et l'audit aurait cessé de prouver quoi que ce soit.
 * ──────────────────────────────────────────────────────────────────────────── */

/** Index de la dernière ligne d'appel de premier niveau, ou -1. */
function ligneAppelTopLevel(lignes) {
  for (var i = lignes.length - 1; i >= 0; i--) {
    var l = lignes[i];
    if (!l.trim()) continue;
    if (/^\s/.test(l)) continue;                       // indentée : dans un bloc
    if (/^#/.test(l.trim())) continue;                 // commentaire
    if (/^(def|class|import|from|@)\b/.test(l.trim())) continue; // déclaration
    if (/[A-Za-z_]\w*\s*\(/.test(l)) return i;         // un appel
  }
  return -1;
}

/** Point d'insertion d'une solution dans le code courant.
 *
 *  · `anchor: 'appel'`  → ancre structurelle (recommandé, insensible à la langue)
 *  · `anchor: '<texte>'` → ancien comportement, conservé pour compatibilité
 *  · pas d'ancre         → index absolu du fichier de départ
 *
 *  `after: true` insère APRÈS la ligne trouvée.
 */
function resoudreInsertion(lignes, sol) {
  if (!sol) return 0;
  if (sol.anchor === 'appel') {
    var i = ligneAppelTopLevel(lignes);
    if (i >= 0) return sol.after ? i + 1 : i;
    return sol.line;
  }
  if (sol.anchor) {
    var j = lignes.findIndex(function (l) { return l.includes(sol.anchor); });
    if (j >= 0) return sol.after ? j + 1 : j;
  }
  return sol.line;
}
