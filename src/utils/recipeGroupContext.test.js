import { privateListeDerVorlage, resolveImportGroupContext } from './recipeGroupContext';

const GRUPPEN = [{ id: 'oeffentlich', type: 'public' }, { id: 'familie', type: 'private' }];

describe('Rezept, das aus einer privaten Liste heraus angelegt wird', () => {
  const ausDerListe = { groups: GRUPPEN, publicGroupId: 'oeffentlich', activeGroupId: 'familie' };

  test('kommt ohne eigene Wahl in diese Liste', () => {
    expect(resolveImportGroupContext(ausDerListe)).toEqual({ groupId: 'familie', groupType: 'private' });
  });

  test('steht mit „Keine (öffentlich)“ für alle im Kochbuch', () => {
    expect(resolveImportGroupContext({ ...ausDerListe, selectedGroupId: '' }))
      .toEqual({ groupId: 'oeffentlich', groupType: 'public', publishedToPublic: true });
  });
});

describe('Liste für ein Rezept, das aus einem eigenen entsteht', () => {
  test('aus einer privaten Liste heraus dieselbe Liste, solange man sie noch sieht', () => {
    const vorlage = { id: 'r1', groupId: 'familie', groupType: 'private' };
    expect(privateListeDerVorlage(vorlage, GRUPPEN)).toBe('familie');
    expect(privateListeDerVorlage(vorlage, [GRUPPEN[0]])).toBeUndefined();
  });

  test('sonst keine: Es kommt ins Kochbuch wie jedes neue Rezept', () => {
    expect(privateListeDerVorlage({ id: 'r1', groupId: 'oeffentlich', groupType: 'public' }, GRUPPEN)).toBeUndefined();
    expect(privateListeDerVorlage({ id: 'r1' }, GRUPPEN)).toBeUndefined();
    expect(privateListeDerVorlage(null, GRUPPEN)).toBeUndefined();
  });

  test('ein Rezept für sich wird veröffentlicht, eine Version nicht', () => {
    const umgebung = { groups: GRUPPEN, publicGroupId: 'oeffentlich' };
    expect(resolveImportGroupContext({ ...umgebung, isCreatingVersion: false }))
      .toEqual({ groupId: 'oeffentlich', groupType: 'public', publishedToPublic: true });
    expect(resolveImportGroupContext({ ...umgebung, isCreatingVersion: true }))
      .toEqual({ groupId: 'oeffentlich', groupType: 'public' });
    expect(resolveImportGroupContext({ ...umgebung, selectedGroupId: 'familie' }))
      .toEqual({ groupId: 'familie', groupType: 'private' });
  });
});
