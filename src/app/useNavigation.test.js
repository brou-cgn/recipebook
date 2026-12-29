import { act, renderHook } from '@testing-library/react';
import useNavigation from './useNavigation';

const starte = (ansicht = 'recipes') => {
  const { result } = renderHook(() => useNavigation(ansicht));
  return {
    nav: () => result.current,
    oeffne: (teil) => act(() => result.current.oeffne(teil)),
    wechsle: (...args) => act(() => result.current.wechsle(...args)),
  };
};

describe('useNavigation', () => {
  test('ein Wechsel des Bereichs schließt alles, was offen war, auch Profil und Tutorialformular', () => {
    const { nav, oeffne, wechsle } = starte();
    const offen = {
      isSettingsOpen: true, profil: { userId: 'u1' }, selectedRecipe: { id: 'r1' }, selectedMenu: { id: 'm1' }, selectedGroup: { id: 'g1' },
      rezeptFormular: { recipe: null }, menueFormular: { menu: null }, tutorialFormular: { tutorial: null },
      isPrivateListSettingsTabOpen: true, isKuechePersonalDataOpen: true,
    };
    oeffne(offen);
    expect(nav()).toMatchObject(offen);
    expect(nav().bereichSichtbar).toBe(false);

    wechsle('menus');
    expect(nav().currentView).toBe('menus');
    expect(Object.keys(offen).filter((feld) => nav()[feld])).toEqual([]);
    expect(nav().bereichSichtbar).toBe(true);
  });

  test('das Kochbuch bleibt hinter Rezept und Profil stehen, aber nicht hinter Formularen, Einstellungen und Menüs', () => {
    const { nav, oeffne } = starte();
    const stand = () => [nav().kochbuchSteht, nav().kochbuchSichtbar];
    const nur = (teil) => oeffne({ selectedRecipe: null, profil: null, rezeptFormular: null, isSettingsOpen: false, selectedMenu: null, ...teil });
    expect(stand()).toEqual([true, true]);
    nur({ selectedRecipe: { id: 'r1' } });
    expect(stand()).toEqual([true, false]);
    nur({ profil: { userId: 'u1' } });
    expect(stand()).toEqual([true, false]);
    nur({ rezeptFormular: { recipe: null } });
    expect(stand()).toEqual([false, false]);
    nur({ isSettingsOpen: true });
    expect(stand()).toEqual([false, false]);
    nur({ selectedMenu: { id: 'm1' } });
    expect(stand()).toEqual([false, false]);
  });

  test('saisonale Rezepte und unbekannte Bereiche zeigen das Kochbuch', () => {
    expect(starte('seasonalRecipes').nav().kochbuchSteht).toBe(true);
    expect(starte('startseite').nav().kochbuchSteht).toBe(false);
  });

  test('eigene Eingaben sind offene Formulare, außer der Prüfung eines Imports', () => {
    const { nav, oeffne } = starte();
    expect([nav().formularOffen, nav().eigeneEingaben]).toEqual([false, false]);
    oeffne({ rezeptFormular: { recipe: { id: 'r1', isTemp: true } } });
    expect([nav().formularOffen, nav().eigeneEingaben]).toEqual([true, false]);
    oeffne({ rezeptFormular: { recipe: { id: 'r1' } } });
    expect(nav().eigeneEingaben).toBe(true);
    oeffne({ rezeptFormular: null, menueFormular: { menu: null } });
    expect(nav().eigeneEingaben).toBe(true);
  });

  test('die Übersicht der Listen weiß, ob sie von der Startseite kommt', () => {
    const { nav, wechsle } = starte('startseite');
    wechsle('groups');
    expect(nav().groupsOpenedFromStartseite).toBe(true);
    wechsle('kueche');
    wechsle('groups');
    expect(nav().groupsOpenedFromStartseite).toBe(false);
  });

  test('der Küchenbetrieb zeigt nur die Reiter, mit denen er geöffnet wurde', () => {
    const { nav, wechsle } = starte();
    wechsle('appCalls', { activeTab: 'kulinariktypen', visibleTabs: ['kulinariktypen'] });
    expect(nav().kuechenbetrieb).toEqual({ activeTab: 'kulinariktypen', visibleTabs: ['kulinariktypen'] });
    wechsle('appCalls');
    expect(nav().kuechenbetrieb).toEqual({ activeTab: 'app', visibleTabs: null });
  });

  test('der Ort folgt dem, was jemand öffnet, nicht neuen Daten und nicht dem, was Ansichten melden (Fehlergrenze.js)', () => {
    const { nav, oeffne, wechsle } = starte();
    const orte = [nav().ort];
    const neuerOrt = () => orte.push(nav().ort) && new Set(orte).size === orte.length;
    oeffne({ selectedRecipe: { id: 'r1', title: 'Linsensuppe' } });
    expect(neuerOrt()).toBe(true);
    oeffne({ selectedRecipe: { id: 'r1', title: 'Linsensuppe mit Essig' }, isKuechePersonalDataOpen: true });
    expect(nav().ort).toBe(orte.at(-1));
    oeffne({ selectedRecipe: null, rezeptFormular: { recipe: { id: 'r1' } } });
    expect(neuerOrt()).toBe(true);
    oeffne({ rezeptFormular: { recipe: null } });
    expect(neuerOrt()).toBe(true);
    wechsle('menus');
    expect(neuerOrt()).toBe(true);
  });

  test('ändert sich nichts, zeichnet auch nichts neu', () => {
    let zeichnungen = 0;
    const { result } = renderHook(() => {
      zeichnungen += 1;
      return useNavigation('recipes');
    });
    const vorher = zeichnungen;
    act(() => result.current.oeffne({ selectedRecipe: null }));
    act(() => result.current.oeffne(() => ({})));
    expect(zeichnungen).toBe(vorher);
  });
});
