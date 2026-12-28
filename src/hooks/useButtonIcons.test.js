jest.mock('../firebase', () => ({ db: {} }));
jest.mock('firebase/firestore', () => ({
  collection: (db, ...segmente) => ({ path: segmente.join('/') }),
  deleteDoc: jest.fn(),
  doc: (db, ...segmente) => ({ path: segmente.join('/') }),
  getDoc: jest.fn(),
  getDocs: jest.fn(),
  limit: jest.fn(),
  onSnapshot: jest.fn(),
  query: (sammlung) => sammlung,
  serverTimestamp: jest.fn(),
  setDoc: jest.fn(),
  updateDoc: jest.fn(),
}));

import fs from 'fs';
import path from 'path';
import { act, renderHook, waitFor } from '@testing-library/react';
import { getDoc } from 'firebase/firestore';
import useButtonIcons from './useButtonIcons';
import { clearButtonIconsCache } from '../utils/buttonIconsFirestore';
import { clearSettingsCache } from '../utils/settingsFirestore';
import { DEFAULT_BUTTON_ICONS } from '../utils/buttonIconDefaults';
import { defaultButtonIcon } from '../utils/defaultButtonIcons';
import { saveDarkModePreference } from '../utils/devicePreferences';

/** Was ein früherer Besuch auf diesem Gerät hinterlassen hat. */
const vomLetztenBesuch = (icons, stand) => localStorage.setItem('buttonIconsCache', JSON.stringify({ icons, stand }));
/** Das Paket des Servers; settings/app nennt seinen Stand. */
const aufDemServer = (icons, stand) => getDoc.mockImplementation(async ({ path: pfad }) => ({
  exists: () => true,
  data: () => (pfad === 'settings/icons' ? { icons, stand } : { iconsStand: stand }),
}));
/** Rendert den Hook und sammelt das Icon jedes Renders. */
const zeige = (key) => {
  const bilder = [];
  const { result } = renderHook(() => {
    const wert = useButtonIcons();
    bilder.push(wert.icon(key));
    return wert;
  });
  return { result, bilder };
};

beforeEach(() => {
  localStorage.clear();
  clearButtonIconsCache();
  clearSettingsCache();
});

test('schon der erste Render zeigt die gepflegten Icons, ohne auf Firestore zu warten', () => {
  vomLetztenBesuch({ shoppingList: 'data:wagen' }, 1000);
  getDoc.mockReturnValue(new Promise(() => {}));
  const { result, bilder } = zeige('shoppingList');
  expect(bilder[0]).toBe('data:wagen');
  expect(result.current.geladen).toBe(true);
  expect(result.current.icon('editRecipe')).toBe(DEFAULT_BUTTON_ICONS.editRecipe);
});

test('gelten die gemerkten Icons noch, bleibt es dabei; sonst kommen die neuen', async () => {
  vomLetztenBesuch({ shoppingList: 'data:wagen' }, 1000);
  aufDemServer({ shoppingList: 'data:wagen' }, 1000);
  const unveraendert = zeige('shoppingList');
  const { icons } = unveraendert.result.current;
  await act(async () => {});
  expect(unveraendert.result.current.icons).toBe(icons);

  clearButtonIconsCache();
  clearSettingsCache();
  vomLetztenBesuch({ shoppingList: 'data:wagen' }, 1000);
  aufDemServer({ shoppingList: 'data:korb' }, 2000);
  const geaendert = zeige('shoppingList');
  await waitFor(() => expect(geaendert.result.current.icon('shoppingList')).toBe('data:korb'));
  expect(geaendert.bilder[0]).toBe('data:wagen');
});

test('beim ersten Start auf einem Gerät stehen die Standards, bis die Icons geladen sind', async () => {
  aufDemServer({ shoppingList: 'data:wagen' }, 1000);
  const { result, bilder } = zeige('shoppingList');
  expect(result.current.geladen).toBe(false);
  await waitFor(() => expect(result.current.geladen).toBe(true));
  expect([bilder[0], result.current.icon('shoppingList')]).toEqual([DEFAULT_BUTTON_ICONS.shoppingList, 'data:wagen']);
});

test('ohne Verbindung bleiben die Standards, und die Ansicht wartet nicht weiter', async () => {
  const meldung = jest.spyOn(console, 'error').mockImplementation(() => {});
  getDoc.mockRejectedValue(new Error('offline'));
  const { result } = zeige('shoppingList');
  await waitFor(() => expect(result.current.geladen).toBe(true));
  expect(result.current.icon('shoppingList')).toBe(DEFAULT_BUTTON_ICONS.shoppingList);
  meldung.mockRestore();
});

test('beim Umschalten auf Dunkel gilt die dunkle Fassung', () => {
  vomLetztenBesuch({ shoppingList: 'data:wagen', shoppingListDark: 'data:wagen-dunkel' }, 1000);
  getDoc.mockReturnValue(new Promise(() => {}));
  const { result } = zeige('shoppingList');
  act(() => saveDarkModePreference('dark'));
  expect(result.current).toMatchObject({ isDarkMode: true });
  expect(result.current.icon('shoppingList')).toBe('data:wagen-dunkel');
  act(() => saveDarkModePreference('light'));
  expect(result.current.icon('shoppingList')).toBe('data:wagen');
});

test('ein geleertes Icon fällt auf das Standard-Symbol zurück, ohne Standard bleibt es leer', () => {
  vomLetztenBesuch({ shoppingList: '', deleteRecipe: '' }, 1000);
  getDoc.mockReturnValue(new Promise(() => {}));
  const { result } = zeige('shoppingList');
  expect(result.current.icon('shoppingList')).toBe(defaultButtonIcon('shoppingList'));
  expect(result.current.icon('deleteRecipe')).toBe('');
});

test('kein Bauteil lädt Icons selbst oder hört selbst auf den Dunkelmodus', () => {
  const src = path.join(__dirname, '..');
  const dateien = fs.readdirSync(src, { recursive: true }).map((datei) => datei.replaceAll('\\', '/'))
    .filter((datei) => datei.endsWith('.js') && !datei.endsWith('.test.js') && !datei.includes('__'));
  const mit = (muster) => dateien.filter((datei) => muster.test(fs.readFileSync(path.join(src, datei), 'utf8'))).sort();
  expect(mit(/\bgetButtonIcons\(/)).toEqual(['hooks/useButtonIcons.js', 'utils/buttonIconsFirestore.js', 'utils/customLists.js']);
  expect(mit(/'darkModeChange'/)).toEqual(['hooks/useDarkMode.js', 'utils/devicePreferences.js']);
});
