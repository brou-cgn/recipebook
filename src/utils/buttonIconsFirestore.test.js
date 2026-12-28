jest.mock('../firebase', () => ({ db: {} }));
jest.mock('firebase/firestore', () => ({
  collection: (db, ...segmente) => ({ path: segmente.join('/') }),
  doc: (basis, ...segmente) => ({ path: segmente.length ? segmente.join('/') : `${basis.path}/neu` }),
  getDoc: jest.fn(),
  getDocs: jest.fn(),
  limit: (anzahl) => ({ limit: anzahl }),
  onSnapshot: jest.fn(),
  orderBy: (feld, richtung) => ({ orderBy: [feld, richtung] }),
  query: (sammlung, ...bedingungen) => ({ ...sammlung, bedingungen }),
  serverTimestamp: () => 'jetzt',
  setDoc: jest.fn(),
  updateDoc: jest.fn(),
}));

import { getDoc, getDocs, setDoc } from 'firebase/firestore';
import {
  clearButtonIconsCache, getButtonIcons, getIconOriginale, saveButtonIcon, verlegeKuechentypIcons,
} from './buttonIconsFirestore';
import { clearSettingsCache } from './settingsFirestore';
import { DEFAULT_BUTTON_ICONS } from './buttonIconDefaults';

// Dokumente nach Pfad: die Originale in buttonIcons, das Paket des Servers in settings/icons
let dokumente;
const imLocalStorage = () => JSON.parse(localStorage.getItem('buttonIconsCache'));
const gelesen = () => getDoc.mock.calls.map(([ref]) => ref.path);
const original = (key, value) => { dokumente[`buttonIcons/${key}`] = { value }; };
const paket = (icons, stand) => {
  dokumente['settings/icons'] = { icons, stand };
  dokumente['settings/app'] = { iconsStand: stand };
};
/** Wie ein Neuladen der Seite: Der Speicher ist leer, der localStorage bleibt. */
const neuLaden = () => {
  const gespeichert = localStorage.getItem('buttonIconsCache');
  clearButtonIconsCache();
  clearSettingsCache();
  if (gespeichert) localStorage.setItem('buttonIconsCache', gespeichert);
  jest.clearAllMocks();
};

beforeEach(() => {
  localStorage.clear();
  clearButtonIconsCache();
  clearSettingsCache();
  dokumente = {};
  original('cookingMode', 'data:kochmodus-gross');
  paket({ cookingMode: 'data:kochmodus' }, 1000);
  getDoc.mockImplementation(async ({ path }) => ({ exists: () => path in dokumente, data: () => dokumente[path] }));
  getDocs.mockImplementation(async ({ path }) => ({
    forEach: (fn) => Object.entries(dokumente).filter(([pfad]) => pfad.startsWith(`${path}/`))
      .forEach(([pfad, daten]) => fn({ id: pfad.slice(path.length + 1), data: () => daten })),
  }));
  setDoc.mockImplementation(async ({ path }, daten) => { dokumente[path] = daten; });
});

describe('getButtonIcons', () => {
  test('liest das Paket einmal, auch bei gleichzeitigen Aufrufen, und ergänzt die Standards', async () => {
    const [icons] = await Promise.all([getButtonIcons(), getButtonIcons(), getButtonIcons()]);
    expect(icons).toMatchObject({ cookingMode: 'data:kochmodus', closeButton: DEFAULT_BUTTON_ICONS.closeButton });
    await getButtonIcons();
    expect(gelesen()).toEqual(['settings/icons']);
    expect(getDocs).not.toHaveBeenCalled();
  });

  test('nach dem Neuladen gelten die gemerkten Icons, solange settings/app denselben Stand nennt', async () => {
    await getButtonIcons();
    neuLaden();
    expect((await getButtonIcons()).cookingMode).toBe('data:kochmodus');
    expect(gelesen()).toEqual(['settings/app']);

    paket({ cookingMode: 'data:neu' }, 2000);
    neuLaden();
    expect((await getButtonIcons()).cookingMode).toBe('data:neu');
    expect(gelesen()).toEqual(['settings/app', 'settings/icons']);
    expect(imLocalStorage()).toEqual({ icons: { cookingMode: 'data:neu' }, stand: 2000 });
  });

  test('neue Standards gelten sofort, gemerkt sind nur gepflegte Icons', async () => {
    await getButtonIcons();
    expect(Object.keys(imLocalStorage().icons)).toEqual(['cookingMode']);
  });

  test('ein Zwischenspeicher früherer Fassungen zählt nicht', async () => {
    localStorage.setItem('buttonIconsCache', JSON.stringify({ cookingMode: 'data:alt' }));
    expect((await getButtonIcons()).cookingMode).toBe('data:kochmodus');
  });

  test('ohne Paket kommen die Originale, gemerkt nur bis zum Neuladen', async () => {
    dokumente = { 'buttonIcons/cookingMode': { value: 'data:kochmodus-gross' } };
    expect((await getButtonIcons()).cookingMode).toBe('data:kochmodus-gross');
    await getButtonIcons();
    expect(getDocs).toHaveBeenCalledTimes(1);
    expect(imLocalStorage()).toBeNull();
  });

  test('scheitert das Lesen, gelten die gemerkten Icons, sonst die Standards; der nächste Aufruf versucht es wieder', async () => {
    const meldung = jest.spyOn(console, 'error').mockImplementation(() => {});
    getDoc.mockRejectedValueOnce(new Error('offline'));
    expect(await getButtonIcons()).toEqual(DEFAULT_BUTTON_ICONS);
    expect(await getButtonIcons()).toMatchObject({ cookingMode: 'data:kochmodus' });

    paket({ cookingMode: 'data:neu' }, 2000);
    neuLaden();
    getDoc.mockImplementationOnce(async () => ({ exists: () => true, data: () => dokumente['settings/app'] }));
    getDoc.mockRejectedValueOnce(new Error('offline'));
    expect((await getButtonIcons()).cookingMode).toBe('data:kochmodus');
    meldung.mockRestore();
  });

  test('passen die Icons nicht in den localStorage, bleibt dort kein alter Stand liegen', async () => {
    await getButtonIcons();
    paket({ cookingMode: 'data:neu' }, 2000);
    neuLaden();
    const setItem = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('QuotaExceededError'); });
    expect((await getButtonIcons()).cookingMode).toBe('data:neu');
    setItem.mockRestore();
    expect(imLocalStorage()).toBeNull();
  });
});

test('getIconOriginale liest die hochgeladenen Icons für die Verwaltung', async () => {
  expect(await getIconOriginale()).toMatchObject({ cookingMode: 'data:kochmodus-gross', closeButton: DEFAULT_BUTTON_ICONS.closeButton });
  expect((await getButtonIcons()).cookingMode).toBe('data:kochmodus');
});

describe('saveButtonIcon', () => {
  test('speichert, zeigt es sofort und merkt es sich fürs nächste Laden', async () => {
    await saveButtonIcon('closeButton', 'data:zu');
    expect(setDoc).toHaveBeenCalledWith({ path: 'buttonIcons/closeButton' }, { value: 'data:zu', updatedAt: 'jetzt' });
    expect(await getButtonIcons()).toMatchObject({ closeButton: 'data:zu', cookingMode: 'data:kochmodus' });
    neuLaden();
    expect((await getButtonIcons()).closeButton).toBe('data:zu');
  });

  test('scheitert das Speichern, gilt wieder das bisherige Icon oder der Standard', async () => {
    const meldung = jest.spyOn(console, 'error').mockImplementation(() => {});
    setDoc.mockRejectedValueOnce(new Error('permission-denied')).mockRejectedValueOnce(new Error('permission-denied'));
    await expect(saveButtonIcon('cookingMode', 'data:neu')).rejects.toThrow('permission-denied');
    await expect(saveButtonIcon('closeButton', 'data:neu')).rejects.toThrow('permission-denied');
    meldung.mockRestore();
    expect(await getButtonIcons()).toMatchObject({ cookingMode: 'data:kochmodus', closeButton: DEFAULT_BUTTON_ICONS.closeButton });
    expect(imLocalStorage().icons).toEqual({ cookingMode: 'data:kochmodus' });
  });

  test('ein geleertes Icon bleibt leer (früher kam ein altes Bild aus settings/images zurück)', async () => {
    paket({ timelineBubbleIcon: 'data:blase' }, 1000);
    expect((await getButtonIcons()).timelineBubbleIcon).toBe('data:blase');
    await saveButtonIcon('timelineBubbleIcon', '');
    expect((await getButtonIcons()).timelineBubbleIcon).toBe('');
  });
});

// In der Sammlung verlegt sie der Server (utils/listenAenderungen.js)
describe('Icons der Küchentypen folgen den Listen, noch bevor das neue Paket da ist', () => {
  beforeEach(() => {
    paket({ 'cuisineType__Vegan': 'data:vegan', 'cuisineType__VeganDark': 'data:vegan-dunkel', 'cuisineType__Thai': 'data:thai', cookingMode: 'data:kochmodus' }, 1000);
  });

  test('umbenannt und gelöscht, auch über ein Neuladen hinweg', async () => {
    await getButtonIcons();
    verlegeKuechentypIcons([{ von: 'Vegan', nach: 'Rein/pflanzlich' }, { von: 'Thai', nach: null }]);
    const verlegt = {
      cuisineType__Rein_pflanzlich: 'data:vegan', cuisineType__Rein_pflanzlichDark: 'data:vegan-dunkel', cookingMode: 'data:kochmodus',
    };
    expect(imLocalStorage()).toEqual({ icons: verlegt, stand: 1000 });
    const icons = await getButtonIcons();
    expect(icons).toMatchObject(verlegt);
    expect(icons).not.toHaveProperty('cuisineType__Vegan');
  });

  test('zwei Typen tauschen ihre Namen', async () => {
    await getButtonIcons();
    verlegeKuechentypIcons([{ von: 'Vegan', nach: 'Thai' }, { von: 'Thai', nach: 'Vegan' }]);
    expect(imLocalStorage().icons).toEqual({
      cuisineType__Vegan: 'data:thai', cuisineType__Thai: 'data:vegan', cuisineType__ThaiDark: 'data:vegan-dunkel', cookingMode: 'data:kochmodus',
    });
  });

  test('ohne geladene Icons passiert nichts', () => {
    verlegeKuechentypIcons([{ von: 'Vegan', nach: null }]);
    expect(imLocalStorage()).toBeNull();
  });
});
