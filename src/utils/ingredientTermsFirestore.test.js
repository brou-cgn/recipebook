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

import { getDoc, setDoc } from 'firebase/firestore';
import {
  COMMON_ADJECTIVE_GROUPS, COMMON_UNIT_GROUPS, DEFAULT_COMMON_ADJECTIVES, DEFAULT_COMMON_UNITS,
  DEFAULT_STANDARD_INGREDIENT_ADJECTIVES, DEFAULT_STANDARD_INGREDIENT_UNITS,
  getCommonAdjectives, getCommonUnits, getIgnoredTerms, getStandardIngredientTerms,
  saveCommonAdjectives, saveCommonUnits, saveIgnoredTerms,
} from './ingredientTermsFirestore';

let dokumente;
beforeEach(() => {
  dokumente = {};
  getDoc.mockImplementation(async ({ path }) => ({ exists: () => path in dokumente, data: () => dokumente[path] }));
  setDoc.mockResolvedValue();
});

test('ohne gespeicherte Begriffe gelten die Vorgaben, als Kopie', async () => {
  expect(await getStandardIngredientTerms()).toEqual({
    standardUnits: DEFAULT_STANDARD_INGREDIENT_UNITS, standardAdjectives: DEFAULT_STANDARD_INGREDIENT_ADJECTIVES,
  });
  expect(await getIgnoredTerms()).toEqual(['optional', 'ggf', 'gegebenenfalls']);
  expect(await getCommonAdjectives()).toEqual(DEFAULT_COMMON_ADJECTIVES);
  const einheiten = await getCommonUnits();
  expect(einheiten).toEqual(DEFAULT_COMMON_UNITS);
  einheiten.volume.push('Fass');
  expect(DEFAULT_COMMON_UNITS.volume).not.toContain('Fass');
});

test('auch wenn das Lesen scheitert', async () => {
  const meldung = jest.spyOn(console, 'error').mockImplementation(() => {});
  getDoc.mockRejectedValue(new Error('offline'));
  expect(await getCommonUnits()).toEqual(DEFAULT_COMMON_UNITS);
  expect(await getIgnoredTerms()).toHaveLength(3);
  meldung.mockRestore();
});

test('gespeicherte Begriffe kommen getrimmt, ohne leere und doppelte; eine fehlende Gruppe hat ihre Vorgabe', async () => {
  dokumente = {
    'settings/standardIngredientTerms': { standardUnits: ['Päckchen', ' EL '], standardAdjectives: ['gehackt'] },
    'commonTerms/ignoredTerms': { terms: [' optional ', 'ggf', 'OPTIONAL', ''] },
    'commonTerms/commonAdjectives': { temperature: [' heiß ', 'kühl', 'HEIß', ''], state: [] },
    'commonTerms/commonUnits': { volume: [' ml ', 'l', 'ML', ''] },
  };
  expect(await getStandardIngredientTerms()).toEqual({ standardUnits: ['Päckchen', 'EL'], standardAdjectives: ['gehackt'] });
  expect(await getIgnoredTerms()).toEqual(['optional', 'ggf']);
  expect(await getCommonAdjectives()).toEqual({ ...DEFAULT_COMMON_ADJECTIVES, temperature: ['heiß', 'kühl'], state: [] });
  expect(await getCommonUnits()).toEqual({ ...DEFAULT_COMMON_UNITS, volume: ['ml', 'l'] });
});

test('gespeichert wird auch die normalisierte Form, dazu wann und von wem', async () => {
  await saveIgnoredTerms(['optional', ' optional ', 'GGF'], 'admin-1');
  await saveCommonAdjectives({ temperature: [' heiß ', 'HEIß', 'kühl', ''], sizing: ['groß', 'Groß'] }, 'admin-1');
  await saveCommonUnits({ kitchenSize: [' Esslöffel ', 'esslöffel'], weight: ['g', ' kg '] });
  expect(setDoc.mock.calls).toEqual([
    [{ path: 'commonTerms/ignoredTerms' }, {
      terms: ['optional', 'GGF'], normalizedTerms: ['optional', 'ggf'], updatedAt: 'jetzt', updatedBy: 'admin-1',
    }],
    [{ path: 'commonTerms/commonAdjectives' }, {
      temperature: ['heiß', 'kühl'], normalizedTemperature: ['heiss', 'kuehl'],
      state: [], normalizedState: [],
      sizing: ['groß'], normalizedSizing: ['gross'],
      protected: [], normalizedProtected: [],
      updatedAt: 'jetzt', updatedBy: 'admin-1',
    }],
    [{ path: 'commonTerms/commonUnits' }, {
      volume: [], normalizedVolume: [],
      kitchenSize: ['Esslöffel'], normalizedKitchenSize: ['essloeffel'],
      weight: ['g', 'kg'], normalizedWeight: ['g', 'kg'],
      dimension: [], normalizedDimension: [],
      updatedAt: 'jetzt', updatedBy: null,
    }],
  ]);
});

test('jede Gruppe hat eine Vorgabe', () => {
  expect(COMMON_UNIT_GROUPS).toEqual(Object.keys(DEFAULT_COMMON_UNITS));
  expect(COMMON_ADJECTIVE_GROUPS).toEqual(Object.keys(DEFAULT_COMMON_ADJECTIVES));
});
