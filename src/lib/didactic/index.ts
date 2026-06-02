/**
 * Base de connaissances didactiques — extensible multi-langages.
 *
 * Structure :
 * - types.ts       : DidacticConcept, DidacticContext, LanguageId
 * - concepts/      : une entrée par langage (python.ts, javascript.ts…)
 * - resolver.ts    : matching contextuel + niveaux 1–3
 * - tokenize.ts    : découpage sémantique pour le mode « mot à mot »
 *
 * Ajouter un concept : déclarer dans concepts/python.ts avec id stable,
 * tags transverses, relatedIds, priority et levels (statique ou dynamique).
 */

export * from './types';
export * from './resolver';
export * from './tokenize';
export { PYTHON_CONCEPTS } from './concepts/python';
