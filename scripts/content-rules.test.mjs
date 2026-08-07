import { describe, it, expect } from 'vitest';
import {
  produitUneSortie,
  fonctionsOrphelines,
  lignesTopLevel,
  corpsDesFonctions,
  fonctionImprime,
} from './content-rules.mjs';

/* Ces règles gardent la promesse pédagogique : un exercice doit AFFICHER
 * quelque chose, sinon l'élève applique la solution et ne voit rien. Les cas
 * ci-dessous fixent aussi les limites connues de l'analyse syntaxique. */

describe('produitUneSortie', () => {
  it('voit un print de premier niveau', () => {
    expect(produitUneSortie('print("a")')).toBe(true);
  });

  it('voit un print dans un if ou un for de premier niveau', () => {
    // Forme exacte des exercices « Conditions & boucles » : un filtre naïf
    // sur l'indentation zéro les aurait tous rejetés.
    expect(produitUneSortie('x = 1\nif x:\n    print(2)')).toBe(true);
    expect(produitUneSortie('for i in range(3):\n    print(i)')).toBe(true);
  });

  it('voit un print atteint via un appel de fonction', () => {
    expect(produitUneSortie('def a():\n    print(1)\na()')).toBe(true);
  });

  it('suit la chaîne des appels', () => {
    expect(produitUneSortie('def a():\n    print(1)\ndef b():\n    a()\nb()')).toBe(true);
  });

  it('compte un appel place dans un if de premier niveau', () => {
    expect(produitUneSortie('def a():\n    print(1)\nif True:\n    a()')).toBe(true);
  });

  it('refuse une fonction qui imprime mais n’est jamais appelée', () => {
    // Le défaut historique : l'élève écrit sa fonction, rien ne s'affiche.
    expect(produitUneSortie('def a():\n    print(1)')).toBe(false);
  });

  it('refuse un script sans aucun affichage', () => {
    expect(produitUneSortie('def a():\n    return 1\na()')).toBe(false);
  });

  it('ne compte pas une fonction imbriquée qui n’est pas appelée', () => {
    expect(produitUneSortie('def outer():\n    def inner():\n        print("x")\nouter()')).toBe(false);
  });

  it('compte une fonction imbriquée effectivement appelée', () => {
    expect(produitUneSortie('def outer():\n    def inner():\n        print("x")\n    inner()\nouter()')).toBe(true);
  });

  it('ne boucle pas sur des appels mutuels', () => {
    expect(produitUneSortie('def a():\n    b()\ndef b():\n    a()\na()')).toBe(false);
  });

  it('ne compte pas une méthode de classe jamais instanciée', () => {
    expect(produitUneSortie('class C:\n    def m(self):\n        print(1)')).toBe(false);
  });
});

describe('fonctionsOrphelines', () => {
  it('signale une fonction definie sans appel', () => {
    const ajout = 'def dire_au_revoir(nom):\n    return nom';
    expect(fonctionsOrphelines(ajout, ajout)).toEqual(['dire_au_revoir']);
  });

  it('ne signale rien quand la fonction est appelée', () => {
    const ajout = 'def dire_au_revoir(nom):\n    return nom';
    const final = ajout + '\nprint(dire_au_revoir("Alice"))';
    expect(fonctionsOrphelines(ajout, final)).toEqual([]);
  });

  it('ne considère pas un appel enfermé dans un def jamais atteint', () => {
    const ajout = 'def a():\n    return 1';
    const final = ajout + '\ndef jamais():\n    a()';
    expect(fonctionsOrphelines(ajout, final)).toEqual(['a']);
  });

  it('accepte la composition : appelée par une fonction elle-même appelée', () => {
    // C'est le geste enseigné par le jalon « Composer deux fonctions » :
    // presenter appelle nettoyer. Une règle non transitive le rejetait à tort.
    const ajout = 'def nettoyer(t):\n    return t.strip()\ndef presenter(t):\n    return nettoyer(t).upper()';
    const final = ajout + '\nprint(presenter("  a  "))';
    expect(fonctionsOrphelines(ajout, final)).toEqual([]);
  });

  it('suit la composition sur plusieurs niveaux', () => {
    const ajout = 'def a():\n    return 1\ndef b():\n    return a()\ndef c():\n    return b()';
    const final = ajout + '\nprint(c())';
    expect(fonctionsOrphelines(ajout, final)).toEqual([]);
  });
});

describe('lignesTopLevel', () => {
  it('exclut les corps de fonction, garde les blocs de contrôle', () => {
    const src = 'def f():\n    print("dedans")\nif True:\n    print("dehors")';
    expect(lignesTopLevel(src)).toEqual(['if True:', '    print("dehors")']);
  });
});

describe('corpsDesFonctions', () => {
  it('sépare le corps propre des blocs imbriqués', () => {
    const corps = corpsDesFonctions('def outer():\n    def inner():\n        print("x")\n    inner()');
    expect(corps.outer).toEqual(['    inner()']);
    expect(corps.inner).toEqual(['        print("x")']);
  });
});

describe('fonctionImprime', () => {
  it('est faux pour une fonction inconnue', () => {
    expect(fonctionImprime('absente', {})).toBe(false);
  });
});
