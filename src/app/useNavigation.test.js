import fs from 'fs';
import path from 'path';
import { act, renderHook } from '@testing-library/react';
import { ANSICHTEN } from '../../functions/shared/fehlerListen';
import { merkeAnsicht } from '../utils/fehlerMeldung';
import useNavigation, { formularSchluessel, ohneRezept } from './useNavigation';

jest.mock('../utils/fehlerMeldung', () => ({ merkeAnsicht: jest.fn() }));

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

  test('beim Beschreiben einer eigenen Version bleibt der Ort das Rezept dahinter, erst das Formular ist ein neuer', () => {
    const { nav, oeffne } = starte();
    const recipe = { id: 'r1' };
    oeffne({ selectedRecipe: recipe });
    const amRezept = nav().ort;
    oeffne({ rezeptFormular: { recipe, neueVersion: true, beschreiben: true } });
    expect(nav().ort).toBe(amRezept);
    oeffne({ rezeptFormular: { recipe, neueVersion: true, beschreiben: false }, selectedRecipe: null });
    expect(nav().ort).not.toBe(amRezept);
  });

  test('ein Rezept schließen lässt das Formular darunter stehen, außer es beschreibt gerade eine eigene Version davon', () => {
    const { nav, oeffne } = starte();
    const neuesRezept = { recipe: null };
    oeffne({ rezeptFormular: neuesRezept, selectedRecipe: { id: 'r1' } });
    oeffne(ohneRezept);
    expect(nav()).toMatchObject({ selectedRecipe: null, rezeptFormular: neuesRezept });
    oeffne({ rezeptFormular: { recipe: { id: 'r1' }, beschreiben: true }, selectedRecipe: { id: 'r1' } });
    oeffne(ohneRezept);
    expect(nav()).toMatchObject({ selectedRecipe: null, rezeptFormular: null });
  });

  test('ein früherer Stand kommt zurück, vor seinem Formular ist dann nichts mehr offen', () => {
    const { nav, oeffne, wechsle } = starte('groups');
    const gruppe = { id: 'g1' };
    oeffne({ selectedGroup: gruppe, isSettingsOpen: true, selectedRecipe: { id: 'r1' }, rezeptFormular: { recipe: null }, menueFormular: { menu: null } });
    const frueher = nav().stand;
    wechsle('appCalls', { activeTab: 'kulinariktypen', visibleTabs: ['kulinariktypen'] });

    act(() => nav().zeigeFormular(frueher, 'rezeptFormular', { recipe: null, fassung: 1 }));
    expect(nav()).toMatchObject({
      currentView: 'groups', selectedGroup: gruppe, isSettingsOpen: false, selectedRecipe: null, rezeptFormular: { fassung: 1 }, menueFormular: { menu: null },
    });
    expect(nav().kuechenbetrieb).toEqual(frueher.kuechenbetrieb);
    act(() => nav().zeigeFormular(frueher, 'menueFormular', { menu: null, fassung: 2 }));
    expect(nav()).toMatchObject({ rezeptFormular: null, menueFormular: { fassung: 2 } });
  });

  test('die untere Leiste steht unter keinem Formular, aber unter den Einstellungen, auch wenn darunter eines offen ist', () => {
    const { nav, oeffne } = starte();
    expect(nav().hatLeiste).toBe(true);
    oeffne({ rezeptFormular: { recipe: null } });
    expect(nav().hatLeiste).toBe(false);
    oeffne({ isSettingsOpen: true });
    expect(nav().hatLeiste).toBe(true);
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

describe('formularSchluessel', () => {
  const { rezeptFormular, menueFormular } = formularSchluessel;

  test('ein anderes Rezept, eine neue Version, ein anderer Webimport und zurückgeholte Eingaben sind je ein neues Formular', () => {
    const recipe = { id: 'r1' };
    const formulare = [
      { recipe: null }, { recipe }, { recipe: { id: 'r2' } }, { recipe, neueVersion: true }, { recipe, fassung: 1 }, { recipe, fassung: 2 },
      { recipe: null, webimportUrl: 'https://a.example' }, { recipe: null, webimportUrl: 'https://b.example' },
    ];
    expect(new Set(formulare.map(rezeptFormular)).size).toBe(formulare.length);
  });

  test('neue Daten desselben Rezepts oder Menüs sind dasselbe Formular', () => {
    expect(rezeptFormular({ recipe: { id: 'r1', title: 'Suppe' } })).toBe(rezeptFormular({ recipe: { id: 'r1', title: 'Eintopf' } }));
    expect(menueFormular({ menu: { id: 'm1', name: 'Alt' } })).toBe(menueFormular({ menu: { id: 'm1', name: 'Neu' } }));
  });

  test('Rezept und Menü verwechseln sich nie, auch nicht zwei neue', () => {
    expect(rezeptFormular({ recipe: null })).not.toBe(menueFormular({ menu: null }));
    expect(menueFormular({ menu: null })).not.toBe(menueFormular({ menu: { id: 'm1' } }));
  });

  test('kein Formular, solange keines zu sehen ist: geschlossen oder noch beim Beschreiben der eigenen Version', () => {
    expect([rezeptFormular(null), menueFormular(null), rezeptFormular({ recipe: { id: 'r1' }, beschreiben: true })]).toEqual([null, null, null]);
  });

  describe('Ansicht in Fehlermeldungen (Tech-Check M29)', () => {
    const zuletzt = () => merkeAnsicht.mock.calls.at(-1)[0];

    test('nennt, was zu sehen ist: das Offene vor dem Bereich, ohne ID', () => {
      const { oeffne, wechsle } = starte();
      expect(zuletzt()).toBe('recipes');
      oeffne({ selectedMenu: { id: 'm1' } });
      expect(zuletzt()).toBe('menue');
      oeffne({ selectedRecipe: { id: 'r1' } });
      expect(zuletzt()).toBe('rezept');
      oeffne({ isSettingsOpen: true });
      expect(zuletzt()).toBe('einstellungen');
      wechsle('groups');
      oeffne({ selectedGroup: { id: 'g1' } });
      expect(zuletzt()).toBe('liste');
    });

    test('jeder Name steht in der Liste des Servers, sonst zählte er als „sonstige“', () => {
      const { oeffne } = starte();
      const offen = ['isSettingsOpen', 'profil', 'selectedRecipe', 'selectedMenu', 'selectedGroup', 'rezeptFormular', 'menueFormular', 'tutorialFormular'];
      offen.forEach((feld) => {
        oeffne(Object.fromEntries(offen.map((name) => [name, name === feld ? {} : null])));
        expect(ANSICHTEN).toHaveProperty(zuletzt());
        expect(zuletzt()).not.toBe('recipes');
      });
      // Bereiche und geteilte Seiten, wie sie Ansicht.js, useGeteilteSeite.js und App.js nennen
      const lies = (datei) => fs.readFileSync(path.join(__dirname, datei), 'utf8');
      const bereiche = [...lies('Ansicht.js').matchAll(/(?:case |wechsle\()'(\w+)'/g)].map(([, name]) => name);
      const links = [...lies('useGeteilteSeite.js').matchAll(/art: '(\w+)'/g)].map(([, art]) => `link-${art}`);
      expect(bereiche.length).toBeGreaterThan(8);
      expect(links).toHaveLength(3);
      [...bereiche, ...links, 'start', 'anmeldung', 'recipes'].forEach((name) => expect(ANSICHTEN).toHaveProperty(name));
    });
  });
});
