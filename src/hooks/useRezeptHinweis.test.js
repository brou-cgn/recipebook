import { renderHook } from '@testing-library/react';
import { SpracheProvider } from '../contexts/SpracheContext';
import useRezeptHinweis, { doppelteTitelIds } from './useRezeptHinweis';

const benutzer = [
  { id: 'anna', vorname: 'Anna' },
  { id: 'ben', vorname: 'Ben' },
];

const original = { id: 'o', title: 'Feldsalat', authorId: 'anna' };
const version1 = { id: 'v1', title: 'Feldsalat', authorId: 'ben', parentRecipeId: 'o', createdAt: '2026-01-01T00:00:00Z' };
const version2 = { id: 'v2', title: 'Feldsalat', authorId: 'anna', parentRecipeId: 'o', createdAt: '2026-02-01T00:00:00Z' };
const einzeln = { id: 'e', title: 'Rotkohl', authorId: 'ben' };
const rezepte = [version2, original, einzeln, version1];

function hinweisFuer(sprache = 'de', liste = rezepte, nutzer = benutzer) {
  const wrapper = ({ children }) => (
    <SpracheProvider profilSprache={sprache} speicher={null}>{children}</SpracheProvider>
  );
  return renderHook(() => useRezeptHinweis(liste, nutzer), { wrapper }).result.current;
}

describe('useRezeptHinweis', () => {
  test('Original und Versionen mit Nummer (nach Erstellung) und Autor', () => {
    const hinweis = hinweisFuer();
    expect(hinweis(original)).toBe('Original · von Anna');
    expect(hinweis(version1)).toBe('Version 1 · von Ben');
    expect(hinweis(version2)).toBe('Version 2 · von Anna');
  });

  test('ohne Versionsgruppe kein Hinweis, mit autorImmer nur der Autor', () => {
    const hinweis = hinweisFuer();
    expect(hinweis(einzeln)).toBeNull();
    expect(hinweis(einzeln, { autorImmer: true })).toBe('von Ben');
  });

  test('unbekannter Autor: nur die Version', () => {
    const hinweis = hinweisFuer('de', rezepte, []);
    expect(hinweis(version1)).toBe('Version 1');
    expect(hinweis(einzeln, { autorImmer: true })).toBeNull();
    expect(hinweis(null)).toBeNull();
  });

  test('in Englisch und Französisch', () => {
    expect(hinweisFuer('en')(version1)).toBe('Version 1 · by Ben');
    expect(hinweisFuer('fr')(original)).toBe('Original · par Anna');
  });
});

describe('doppelteTitelIds', () => {
  const titel = (r) => r.title;

  test('findet gleich heißende Rezepte, ohne Groß-/Kleinschreibung und Rand-Leerzeichen', () => {
    const ids = doppelteTitelIds([
      { id: '1', title: 'Rotkohl' },
      { id: '2', title: ' rotkohl ' },
      { id: '3', title: 'Feldsalat' },
    ], titel);
    expect([...ids].sort()).toEqual(['1', '2']);
  });

  test('leer bei eindeutigen Titeln oder ohne Liste', () => {
    expect(doppelteTitelIds([{ id: '1', title: 'A' }, { id: '2', title: 'B' }], titel).size).toBe(0);
    expect(doppelteTitelIds(undefined, titel).size).toBe(0);
  });
});
