---
name: beginner-ux-check
description: Harnais de vérification qui rejoue le parcours d'un VRAI débutant dans AIssistant pour attraper les régressions d'expérience. À lancer après toute modif du mentor / éditeur / lint / gestion d'erreur, et avant un push sur main (= preprod). Pilote l'app live via chrome-devtools MCP et rend un verdict par critère.
---

# Beginner UX Check

Régression-test de l'expérience débutant (inspiré d'un vrai test utilisateur : une débutante a tapé une ligne fausse, rien ne l'a signalée avant le run, et au run elle n'a vu qu'une traceback). Le but : garantir que ces points ne régressent pas.

## Quand l'utiliser

- Après avoir touché : mentor (prompts, parsing, rendu), éditeur, lint, affichage d'erreur, objectif/mission, voix.
- **Avant tout `git push origin main`** (Vercel = preprod).

## Pré-requis

- App lancée sur `http://localhost:3000` (`npm run dev`).
- Outils chrome-devtools MCP chargés (`new_page`, `evaluate_script`, `take_screenshot`, `list_console_messages`). Les charger via ToolSearch si absents.

## Les critères (le parcours de la débutante)

Vérifier, dans l'ordre, et rendre PASS/FAIL + preuve :

1. **Objectif clair** — au démarrage (ou profil « débutant » / « je ne sais pas »), une **tâche concrète** est visible sans fouiller (panneau objectif / mission), pas un écran muet.
2. **Erreur signalée AVANT le run** — taper une ligne volontairement fausse (ex. mauvaise indentation, `prnt(...)`) ; un **indicateur live** apparaît (soulignement / marqueur), pas le silence.
3. **Erreur en langage humain** — exécuter ; l'erreur est **expliquée simplement** avec une piste, pas une traceback Python brute.
4. **Filet « je ne sais pas »** — taper « je ne sais pas quoi faire » / « par quoi commencer » → carte de pistes avec **≤ 3 actions concrètes** cliquables qui **agissent** (surlignent une ligne / lancent le script).
5. **Flux & mot-à-mot non invasifs** — la visualisation du flux / mot-à-mot est atteignable **sans clic intrusif** (survol ou panneau calme).
6. **Console propre** — `list_console_messages` (types: error) ne renvoie rien d'introduit par le changement.

## Méthode (pilotage live)

Patterns éprouvés via `evaluate_script` :
- Saisir dans le composer : poser `value` via le setter natif de `HTMLTextAreaElement` + `dispatchEvent(new Event('input', {bubbles:true}))`, puis dans un **appel séparé** `dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))` (sinon le handler lit un state périmé).
- Cliquer une piste : `document.querySelectorAll('.mentor-help-card__item')`.
- Lire la réponse : dernier `.mentor-modern__bubble--assistant` ; sonder jusqu'à stabilisation.
- Vérifier un run : compter les occurrences de `python main.py` dans le terminal avant/après clic, et la présence de la sortie attendue.
- Erreur amicale : taper une ligne fausse, exécuter, vérifier que le texte d'erreur n'est PAS une traceback brute (`Traceback (most recent call last)`).

## Sortie

Tableau PASS/FAIL des 6 critères + captures aux endroits clés + liste des FAIL à corriger. Ne jamais déclarer « OK » sans avoir réellement déclenché chaque étape.
