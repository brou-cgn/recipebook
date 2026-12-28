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

import { deleteDoc, getDocs, setDoc } from 'firebase/firestore';
import {
  clearButtonIconsCache, deleteCuisineTypeIcon, getButtonIcons, getTimelineBubbleIcon, renameCuisineTypeIcon, saveButtonIcon,
} from './buttonIconsFirestore';
import { DEFAULT_BUTTON_ICONS } from './buttonIconDefaults';

let sammlung;
const imLocalStorage = () => JSON.parse(localStorage.getItem('buttonIconsCache'));

beforeEach(() => {
  localStorage.clear();
  clearButtonIconsCache();
  sammlung = { cookingMode: 'data:kochmodus' };
  getDocs.mockImplementation(async () => ({
    forEach: (fn) => Object.entries(sammlung).forEach(([id, value]) => fn({ id, data: () => ({ value }) })),
  }));
  setDoc.mockResolvedValue();
  deleteDoc.mockResolvedValue();
});

describe('getButtonIcons', () => {
  test('liest die Sammlung einmal und ergänzt die Standards', async () => {
    const icons = await getButtonIcons();
    expect(icons).toMatchObject({ cookingMode: 'data:kochmodus', closeButton: DEFAULT_BUTTON_ICONS.closeButton });
    await getButtonIcons();
    expect(getDocs).toHaveBeenCalledTimes(1);
  });

  test('ein frischer localStorage erspart das Lesen, ein abgelaufener nicht', async () => {
    localStorage.setItem('buttonIconsCache', JSON.stringify({ cookingMode: 'data:gemerkt' }));
    localStorage.setItem('buttonIconsCacheTimestamp', String(Date.now()));
    expect((await getButtonIcons()).cookingMode).toBe('data:gemerkt');
    expect(getDocs).not.toHaveBeenCalled();

    clearButtonIconsCache();
    localStorage.setItem('buttonIconsCache', JSON.stringify({ cookingMode: 'data:gemerkt' }));
    localStorage.setItem('buttonIconsCacheTimestamp', String(Date.now() - 60 * 60 * 1000 - 1));
    expect((await getButtonIcons()).cookingMode).toBe('data:kochmodus');
    expect(imLocalStorage().cookingMode).toBe('data:kochmodus');
  });

  test('scheitert das Lesen, gelten die Standards, und der nächste Aufruf versucht es wieder', async () => {
    const meldung = jest.spyOn(console, 'error').mockImplementation(() => {});
    getDocs.mockRejectedValueOnce(new Error('offline'));
    expect(await getButtonIcons()).toEqual(DEFAULT_BUTTON_ICONS);
    expect(localStorage.getItem('buttonIconsCache')).toBeNull();
    meldung.mockRestore();
    expect((await getButtonIcons()).cookingMode).toBe('data:kochmodus');
  });
});

describe('saveButtonIcon', () => {
  test('speichert, zeigt es sofort und merkt es sich fürs nächste Laden', async () => {
    const speichern = saveButtonIcon('closeButton', 'data:zu');
    await Promise.resolve();
    await speichern;
    expect(setDoc).toHaveBeenCalledWith({ path: 'buttonIcons/closeButton' }, { value: 'data:zu', updatedAt: 'jetzt' });
    expect(await getButtonIcons()).toMatchObject({ closeButton: 'data:zu', cookingMode: 'data:kochmodus' });
    expect(imLocalStorage().closeButton).toBe('data:zu');
  });

  test('scheitert das Speichern, gilt wieder das bisherige Icon', async () => {
    const meldung = jest.spyOn(console, 'error').mockImplementation(() => {});
    setDoc.mockRejectedValueOnce(new Error('permission-denied'));
    await expect(saveButtonIcon('cookingMode', 'data:neu')).rejects.toThrow('permission-denied');
    meldung.mockRestore();
    expect((await getButtonIcons()).cookingMode).toBe('data:kochmodus');
    expect(imLocalStorage().cookingMode).toBe('data:kochmodus');
  });

  test('ein geleertes Icon bleibt leer (früher kam ein altes Bild aus settings/images zurück)', async () => {
    sammlung = { timelineBubbleIcon: 'data:blase' };
    expect(await getTimelineBubbleIcon()).toBe('data:blase');
    await saveButtonIcon('timelineBubbleIcon', '');
    expect(await getTimelineBubbleIcon()).toBeNull();
  });
});

describe('Icons der Küchentypen folgen den Listen', () => {
  beforeEach(() => {
    sammlung = { 'cuisineType__Vegan': 'data:vegan', 'cuisineType__VeganDark': 'data:vegan-dunkel', 'cuisineType__Thai': 'data:thai' };
  });

  test('beim Umbenennen wandern helles und dunkles Icon unter den neuen Namen', async () => {
    await renameCuisineTypeIcon('Vegan', 'Rein/pflanzlich');
    expect(setDoc.mock.calls.map(([ref, { value }]) => [ref.path, value])).toEqual([
      ['buttonIcons/cuisineType__Rein_pflanzlich', 'data:vegan'],
      ['buttonIcons/cuisineType__Rein_pflanzlichDark', 'data:vegan-dunkel'],
    ]);
    expect(deleteDoc.mock.calls.map(([ref]) => ref.path)).toEqual(['buttonIcons/cuisineType__Vegan', 'buttonIcons/cuisineType__VeganDark']);
    const icons = await getButtonIcons();
    expect(icons.cuisineType__Rein_pflanzlichDark).toBe('data:vegan-dunkel');
    expect(icons).not.toHaveProperty('cuisineType__Vegan');
    expect(imLocalStorage()).not.toHaveProperty('cuisineType__Vegan');
  });

  test('beim Löschen geht nur das Icon dieses Typs, ohne Icon passiert nichts', async () => {
    await deleteCuisineTypeIcon('Thai');
    expect(deleteDoc.mock.calls.map(([ref]) => ref.path)).toEqual(['buttonIcons/cuisineType__Thai']);
    expect(await getButtonIcons()).toMatchObject({ 'cuisineType__Vegan': 'data:vegan' });
    deleteDoc.mockClear();
    await deleteCuisineTypeIcon('Spanisch');
    await renameCuisineTypeIcon('Spanisch', 'Iberisch');
    expect(deleteDoc).not.toHaveBeenCalled();
    expect(setDoc).not.toHaveBeenCalled();
  });
});
