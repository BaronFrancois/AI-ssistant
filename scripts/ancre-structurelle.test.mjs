import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/* Le fichier est du JS simple (injecté tel quel dans la page), pas un module :
 * on l'évalue comme la page et l'audit le font. */
const ici = dirname(fileURLToPath(import.meta.url));
const { ligneAppelTopLevel, resoudreInsertion } = (() => {
  const src = readFileSync(join(ici, 'ancre-structurelle.js'), 'utf8');
  const o = {};
  new Function('o', src + '\no.ligneAppelTopLevel = ligneAppelTopLevel; o.resoudreInsertion = resoudreInsertion;')(o);
  return o;
})();

const L = (s) => s.split('\n');

describe('ligneAppelTopLevel', () => {
  it('trouve l’appel du fichier de départ, quelle que soit la langue', () => {
    // Le nom de la fonction est traduit (dire_bonjour / say_hello) : c'est
    // exactement ce qui cassait l'ancre textuelle.
    expect(ligneAppelTopLevel(L('def dire_bonjour(nom):\n    pass\n\ndire_bonjour("Développeur")'))).toBe(3);
    expect(ligneAppelTopLevel(L('def say_hello(name):\n    pass\n\nsay_hello("Developer")'))).toBe(3);
    expect(ligneAppelTopLevel(L('def say_hello(name):\n    pass\n\nsay_hello("Desarrollador")'))).toBe(3);
  });

  it('ignore les lignes indentées : elles ne s’exécutent pas au lancement', () => {
    expect(ligneAppelTopLevel(L('def f():\n    print("dedans")'))).toBe(-1);
  });

  it('ignore commentaires et déclarations', () => {
    expect(ligneAppelTopLevel(L('# print("faux")\nimport os\nfrom a import b\nclass C:\n    pass'))).toBe(-1);
  });

  it('retient la DERNIÈRE ligne d’appel', () => {
    expect(ligneAppelTopLevel(L('a()\nb()\nc()'))).toBe(2);
  });

  it('ne confond pas une affectation sans appel avec un appel', () => {
    expect(ligneAppelTopLevel(L('x = 1\ny = 2'))).toBe(-1);
  });

  it('rend -1 sur un fichier vide', () => {
    expect(ligneAppelTopLevel(L(''))).toBe(-1);
  });
});

describe('resoudreInsertion', () => {
  const fichier = L('# c\ndef f(n):\n    return n\n\nf("x")\n');

  it('insère après l’appel avec l’ancre structurelle', () => {
    expect(resoudreInsertion(fichier, { anchor: 'appel', after: true, line: 99 })).toBe(5);
  });

  it('insère avant l’appel sans `after`', () => {
    expect(resoudreInsertion(fichier, { anchor: 'appel', line: 99 })).toBe(4);
  });

  it('retombe sur l’index absolu quand aucun appel n’existe', () => {
    expect(resoudreInsertion(L('x = 1'), { anchor: 'appel', after: true, line: 7 })).toBe(7);
  });

  it('sans ancre, garde l’index absolu', () => {
    expect(resoudreInsertion(fichier, { line: 2 })).toBe(2);
  });

  it('conserve l’ancre textuelle pour compatibilité', () => {
    expect(resoudreInsertion(fichier, { anchor: 'def f(', after: true, line: 99 })).toBe(2);
  });

  it('donne le MÊME résultat dans les trois langues — le défaut corrigé', () => {
    const fr = L('# Premier script Python\ndef dire_bonjour(nom):\n    return nom\n\ndire_bonjour("Développeur")\n');
    const en = L('# First Python script\ndef say_hello(name):\n    return name\n\nsay_hello("Developer")\n');
    const es = L('# Primer script de Python\ndef say_hello(name):\n    return name\n\nsay_hello("Desarrollador")\n');
    const sol = { anchor: 'appel', after: true, line: 8 };
    expect(resoudreInsertion(en, sol)).toBe(resoudreInsertion(fr, sol));
    expect(resoudreInsertion(es, sol)).toBe(resoudreInsertion(fr, sol));
  });
});
