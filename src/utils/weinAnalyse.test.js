/**
 * Wein-Analyse über einen Weblink (Getränkeverwaltung): Übernahme ins Formular (uebernimmWeinAnalyse), Zuordnung
 * der Art zur Getränkekategorie, Adress-Helfer, Fehler des Service und Gleichstand mit der Cloud Function
 * (functions/shared/weinAnalyse.js: gleiche Begriffe des Geschmacksprofils, jede Art hat eine Kategorie).
 */
import {
  GESCHMACKSPROFIL,
  istWeinArt,
  kategorieAusWeinArt,
  uebernimmWeinAnalyse,
} from './weinAngaben';
import { DRINK_CATEGORIES } from './drinkCategories';
import { httpUrlAusEingabe, seitenName } from './importUrl';
import { ANALYSE_TIMEOUT_MS, analysiereWeinUrl } from './weinAnalyseService';

const mockCallable = jest.fn();
const mockCallableOptionen = jest.fn();
jest.mock('firebase/functions', () => ({
  httpsCallable: (_functions, name, optionen) => {
    mockCallableOptionen(name, optionen);
    return (data) => mockCallable(name, data);
  },
}));
jest.mock('../firebase', () => ({ functions: {} }));

const serverSeite = require('../../functions/shared/weinAnalyse');

const KATEGORIE_IDS = DRINK_CATEGORIES.flatMap((kat) => [kat.id, ...(kat.subcategories || []).map((sub) => sub.id)]);

const leeresFormular = () => ({
  name: '',
  kategorie: '',
  image: null,
  herkunftsland: '',
  rebsorten: [''],
  geschmacksprofil: [],
  quelleUrl: '',
  einheiten: [{ einheitsgroesse: 0.75 }],
});

const ANALYSE = {
  erkannt: true,
  name: 'Weingut Keller Riesling trocken',
  art: 'weisswein',
  herkunftsland: 'DE',
  rebsorten: ['Riesling'],
  geschmacksprofil: ['trocken', 'frisch', 'mineralisch'],
  geschaetzt: false,
  seiteGelesen: true,
  url: 'https://shop.example/keller-riesling',
};

describe('Gleichstand mit der Cloud Function', () => {
  test('Geschmacksprofil: dieselben Begriffe in derselben Reihenfolge', () => {
    expect(serverSeite.GESCHMACKSPROFIL).toEqual(GESCHMACKSPROFIL);
  });

  test('jede Art außer kein_wein führt zu einer Wein- oder Sekt-Kategorie', () => {
    serverSeite.ARTEN.forEach((art) => {
      const kategorie = kategorieAusWeinArt(art);
      if (art === 'kein_wein') {
        expect(kategorie).toBeNull();
      } else {
        expect(KATEGORIE_IDS).toContain(kategorie);
        expect(istWeinArt(kategorie)).toBe(true);
      }
    });
    expect(kategorieAusWeinArt('bier')).toBeNull();
    expect(kategorieAusWeinArt(undefined)).toBeNull();
  });
});

describe('uebernimmWeinAnalyse', () => {
  test('leeres Formular: alles aus der Analyse, Weblink gemerkt', () => {
    const { form, uebernommen } = uebernimmWeinAnalyse(leeresFormular(), ANALYSE);
    expect(form).toEqual({
      ...leeresFormular(),
      name: 'Weingut Keller Riesling trocken',
      kategorie: 'wein_weisswein',
      herkunftsland: 'DE',
      rebsorten: ['Riesling'],
      geschmacksprofil: ['trocken', 'frisch', 'mineralisch'],
      quelleUrl: 'https://shop.example/keller-riesling',
    });
    expect(uebernommen).toEqual(['name', 'kategorie', 'herkunftsland', 'rebsorten', 'geschmacksprofil']);
  });

  test('ein vorhandener Name bleibt, Wein-Angaben werden ersetzt', () => {
    const vorher = {
      ...leeresFormular(),
      name: 'Mein Riesling',
      kategorie: 'wein',
      herkunftsland: 'AT',
      rebsorten: ['Grüner Veltliner', ''],
      geschmacksprofil: ['suess'],
    };
    const { form, uebernommen } = uebernimmWeinAnalyse(vorher, ANALYSE);
    expect(form.name).toBe('Mein Riesling');
    expect(form.kategorie).toBe('wein_weisswein');
    expect(form.herkunftsland).toBe('DE');
    expect(form.rebsorten).toEqual(['Riesling']);
    expect(form.geschmacksprofil).toEqual(['trocken', 'frisch', 'mineralisch']);
    expect(uebernommen).toEqual(['kategorie', 'herkunftsland', 'rebsorten', 'geschmacksprofil']);
  });

  test('Wein mit unklarer Farbe ersetzt keine gewählte Weinfarbe, setzt aber „Wein“ bei leerer Kategorie', () => {
    const unklar = { ...ANALYSE, art: 'wein' };
    expect(uebernimmWeinAnalyse({ ...leeresFormular(), kategorie: 'wein_rotwein' }, unklar).form.kategorie)
      .toBe('wein_rotwein');
    expect(uebernimmWeinAnalyse(leeresFormular(), unklar).form.kategorie).toBe('wein');
  });

  test('Schaumwein wird Sekt', () => {
    const { form } = uebernimmWeinAnalyse(leeresFormular(), { ...ANALYSE, art: 'schaumwein' });
    expect(form.kategorie).toBe('sekt');
    expect(form.rebsorten).toEqual(['Riesling']);
  });

  test('eine andere Kategorie (Bier) bleibt, Rebsorten und Profil kommen dann nicht ins Formular', () => {
    const vorher = { ...leeresFormular(), name: 'Craft', kategorie: 'bier_pils' };
    const { form, uebernommen } = uebernimmWeinAnalyse(vorher, ANALYSE);
    expect(form.kategorie).toBe('bier_pils');
    expect(form.rebsorten).toEqual(['']);
    expect(form.geschmacksprofil).toEqual([]);
    expect(uebernommen).toEqual(['herkunftsland']);
  });

  test('leere oder ungültige Angaben der Analyse ändern nichts; Profil bereinigt', () => {
    const vorher = { ...leeresFormular(), kategorie: 'wein_rose', herkunftsland: 'FR', rebsorten: ['Grenache'] };
    const { form, uebernommen } = uebernimmWeinAnalyse(vorher, {
      ...ANALYSE,
      art: 'rose',
      name: '   ',
      herkunftsland: 'Frankreich',
      rebsorten: [' ', null],
      geschmacksprofil: ['lecker', 'blumig', 'leicht'],
    });
    expect(form.name).toBe('');
    expect(form.herkunftsland).toBe('FR');
    expect(form.rebsorten).toEqual(['Grenache']);
    expect(form.geschmacksprofil).toEqual(['leicht', 'blumig']);
    expect(uebernommen).toEqual(['geschmacksprofil']);
  });

  test('ohne erkannten Wein bleibt das Formular unverändert', () => {
    const vorher = leeresFormular();
    expect(uebernimmWeinAnalyse(vorher, { ...ANALYSE, erkannt: false })).toEqual({ form: vorher, uebernommen: [] });
    expect(uebernimmWeinAnalyse(vorher, null)).toEqual({ form: vorher, uebernommen: [] });
  });
});

describe('Adress-Helfer', () => {
  test('httpUrlAusEingabe: wie der Webimport normalisiert, nur http(s)', () => {
    expect(httpUrlAusEingabe(' www.weinhandel.de/riesling ')).toBe('https://www.weinhandel.de/riesling');
    expect(httpUrlAusEingabe('https:/www.weinhandel.de/x')).toBe('https://www.weinhandel.de/x');
    expect(httpUrlAusEingabe('http://shop.example/a?b=1')).toBe('http://shop.example/a?b=1');
    ['', '   ', 'Riesling trocken', 'javascript:alert(1)', 'ftp://shop.example/x', null].forEach((eingabe) => {
      expect(httpUrlAusEingabe(eingabe)).toBe('');
    });
  });

  test('seitenName: Host ohne www', () => {
    expect(seitenName('https://www.weinhandel.de/riesling')).toBe('weinhandel.de');
    expect(seitenName('https://shop.example/x')).toBe('shop.example');
    expect(seitenName('kaputt')).toBe('');
  });
});

describe('analysiereWeinUrl', () => {
  beforeEach(() => mockCallable.mockReset());

  test('ruft die Cloud Function mit der Adresse und gibt ihre Daten zurück', async () => {
    mockCallable.mockResolvedValue({ data: ANALYSE });
    await expect(analysiereWeinUrl('https://shop.example/keller-riesling')).resolves.toEqual(ANALYSE);
    expect(mockCallable).toHaveBeenCalledWith('analysiereWeinUrl', { url: 'https://shop.example/keller-riesling' });
    // Die Function darf 120 s laufen (Browser-Rückfall); der Client wartet länger als sie.
    expect(mockCallableOptionen).toHaveBeenCalledWith('analysiereWeinUrl', { timeout: ANALYSE_TIMEOUT_MS });
    expect(ANALYSE_TIMEOUT_MS).toBeGreaterThan(120000);
  });

  test.each([
    ['functions/unauthenticated', 'anmeldung'],
    ['functions/permission-denied', 'berechtigung'],
    ['functions/resource-exhausted', 'tageslimit'],
    ['functions/invalid-argument', 'adresse'],
    ['functions/deadline-exceeded', 'zeit'],
    ['functions/failed-precondition', 'dienst'],
    ['functions/internal', 'allgemein'],
    [undefined, 'allgemein'],
  ])('Fehlercode %s wird zum Grund %s', async (code, grund) => {
    mockCallable.mockRejectedValue(Object.assign(new Error('x'), { code }));
    await expect(analysiereWeinUrl('https://shop.example/x')).rejects.toMatchObject({ grund });
  });
});
