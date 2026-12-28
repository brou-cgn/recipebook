import { act, renderHook } from '@testing-library/react';
import useGeteilteSeite from './useGeteilteSeite';

const oeffne = (adresse) => {
  window.history.pushState({}, '', adresse);
  return renderHook(() => useGeteilteSeite()).result;
};

describe('useGeteilteSeite', () => {
  afterEach(() => window.history.pushState({}, '', '/'));

  test.each([
    ['/share/abc', { art: 'rezept', id: 'abc' }],
    ['/#share/abc', { art: 'rezept', id: 'abc' }],
    ['/menu-share/m1', { art: 'menue', id: 'm1' }],
    ['/#menu-share/m1', { art: 'menue', id: 'm1' }],
  ])('%s', (adresse, seite) => {
    expect(oeffne(adresse).current.seite).toEqual(seite);
  });

  test('erkennt Wichtel-Links, auch kaputte; /wichteln selbst gehört der App', () => {
    expect(oeffne('/wichteln/runde/kurz').current.seite).toMatchObject({ art: 'wichteln', gueltig: false });
    expect(oeffne('/wichteln').current.seite).toBeNull();
  });

  test('sonst die App', () => {
    expect(oeffne('/').current.seite).toBeNull();
    expect(oeffne('/#irgendwas').current.seite).toBeNull();
  });

  test('nach dem Schließen geht es bei Rezept und Menü im Kochbuch weiter, beim Wichteln auf der Startseite', () => {
    const rezept = oeffne('/share/abc');
    act(() => rezept.current.schliesse());
    expect(rezept.current).toMatchObject({ seite: null, weiterImKochbuch: true });
    expect(window.location.pathname).toBe('/');

    const wichteln = oeffne('/wichteln/runde/kurz');
    act(() => wichteln.current.schliesse());
    expect(wichteln.current).toMatchObject({ seite: null, weiterImKochbuch: false });
    expect(window.location.pathname).toBe('/');
  });
});
