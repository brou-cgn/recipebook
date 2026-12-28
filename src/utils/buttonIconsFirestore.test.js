jest.mock('../firebase', () => ({ db: {} }));
jest.mock('firebase/firestore', () => ({
  collection: (db, ...segmente) => ({ path: segmente.join('/') }),
  deleteDoc: jest.fn(),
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

import { deleteDoc, getDoc, getDocs, setDoc } from 'firebase/firestore';
import {
  clearButtonIconsCache, deleteCuisineTypeIcon, getButtonIcons, getIconOriginale, renameCuisineTypeIcon, saveButtonIcon,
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
  deleteDoc.mockImplementation(async ({ path }) => { delete dokumente[path]; });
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

describe('Icons der Küchentypen folgen den Listen', () => {
  beforeEach(() => {
    original('cuisineType__Vegan', 'data:vegan-gross');
    original('cuisineType__VeganDark', 'data:vegan-dunkel-gross');
    original('cuisineType__Thai', 'data:thai-gross');
    paket({ 'cuisineType__Vegan': 'data:vegan', 'cuisineType__VeganDark': 'data:vegan-dunkel', 'cuisineType__Thai': 'data:thai' }, 1000);
  });

  test('beim Umbenennen wandern helles und dunkles Icon in Originalgröße unter den neuen Namen', async () => {
    await renameCuisineTypeIcon('Vegan', 'Rein/pflanzlich');
    expect(setDoc.mock.calls.map(([ref, { value }]) => [ref.path, value])).toEqual([
      ['buttonIcons/cuisineType__Rein_pflanzlich', 'data:vegan-gross'],
      ['buttonIcons/cuisineType__Rein_pflanzlichDark', 'data:vegan-dunkel-gross'],
    ]);
    expect(deleteDoc.mock.calls.map(([ref]) => ref.path)).toEqual(['buttonIcons/cuisineType__Vegan', 'buttonIcons/cuisineType__VeganDark']);
    const icons = await getButtonIcons();
    expect(icons.cuisineType__Rein_pflanzlichDark).toBe('data:vegan-dunkel-gross');
    expect(icons).not.toHaveProperty('cuisineType__Vegan');
    expect(imLocalStorage().icons).not.toHaveProperty('cuisineType__Vegan');
  });

  test('beim Löschen geht nur das Icon dieses Typs, ohne Icon passiert nichts', async () => {
    await getButtonIcons();
    await deleteCuisineTypeIcon('Thai');
    expect(deleteDoc.mock.calls.map(([ref]) => ref.path)).toEqual(['buttonIcons/cuisineType__Thai']);
    const icons = await getButtonIcons();
    expect(icons).toMatchObject({ 'cuisineType__Vegan': 'data:vegan' });
    expect(icons).not.toHaveProperty('cuisineType__Thai');
    deleteDoc.mockClear();
    await deleteCuisineTypeIcon('Spanisch');
    await renameCuisineTypeIcon('Spanisch', 'Iberisch');
    expect(deleteDoc).not.toHaveBeenCalled();
    expect(setDoc).not.toHaveBeenCalled();
  });
});
