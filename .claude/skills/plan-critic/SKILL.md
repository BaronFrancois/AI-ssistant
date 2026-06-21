---
name: plan-critic
description: Critique systématique d'un plan d'implémentation produit par Opus AVANT de le présenter à l'utilisateur. Vérifie la couverture vs la demande, les étapes manquantes, les risques, la sur-ingénierie, les hypothèses non vérifiées et la vérifiabilité. Use whenever an implementation plan or approach is about to be proposed, when ExitPlanMode is about to be called, or when the user asks to review/critique a plan.
---

# Plan Critic

Passe au crible un plan d'implémentation **avant** de le présenter. Objectif : attraper les écarts entre ce que l'utilisateur a demandé et ce que le plan fait, couper le superflu, et exposer les risques — pas réécrire le plan pour le plaisir.

## Quand l'appliquer

- Juste avant de présenter un plan ou une approche (y compris avant `ExitPlanMode`).
- Quand l'utilisateur demande explicitement de relire/critiquer un plan.
- Sur un plan déjà énoncé dans la conversation.

## Méthode — passer chaque point en revue

1. **Couverture demande → plan.** Lister chaque exigence *explicite* de la demande de l'utilisateur et pointer l'étape du plan qui la couvre. Toute exigence sans étape = trou à signaler.
2. **Exigences implicites & cas limites.** Ce que l'utilisateur attend sans l'avoir dit (état d'erreur, vide, mobile, perf, i18n, droits). Manquant ?
3. **Étapes manquantes ou mal ordonnées.** Dépendances : une étape suppose-t-elle un résultat produit plus tard ? Y a-t-il un prérequis non listé ?
4. **Risques & irréversibilité.** Ce qui peut casser, les effets de bord, les actions difficiles à annuler (migrations, suppressions, écritures externes). Y a-t-il un filet (test, sauvegarde) ?
5. **Sur-ingénierie.** Étapes, abstractions ou options non demandées. Proposer de **couper** ce qui n'est pas justifié par la demande.
6. **Hypothèses non vérifiées.** Le plan suppose-t-il l'existence d'un fichier, d'une API, d'un champ, d'un comportement sans l'avoir vérifié dans le code ? Marquer « à vérifier ».
7. **Vérifiabilité.** Pour chaque livrable : comment saura-t-on que c'est fait (test précis, observation dans l'app) ? Si non vérifiable, le dire.

## Format de sortie

Rester concis. Structurer ainsi :

- **Couverture** : ✅ / ⚠️ par exigence (demande → étape).
- **Trous** : exigences ou cas limites non couverts.
- **Risques** : ce qui peut mal tourner + le filet recommandé.
- **À couper** : étapes superflues.
- **À vérifier avant de coder** : hypothèses à confirmer dans le code.
- **Verdict** : `GO` ou `À corriger` + les corrections concrètes à apporter au plan.

Si le plan est sain, le dire clairement et brièvement — ne pas inventer de problèmes pour justifier la critique.
