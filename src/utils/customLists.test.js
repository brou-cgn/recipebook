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

import { getDoc, getDocs, onSnapshot, updateDoc } from 'firebase/firestore';
import {
  addMissingConversionEntries, clearButtonIconsCache, clearSettingsCache, getAvailableUnits, getCustomLists,
  getGroupStatusThresholds, getInspirationListSettings, getListenUebersetzungen, getMaxKandidatenSchwelle, getSettings,
  getSortSettings, getStatusValiditySettings, saveCustomLists, saveListenUebersetzungen,
  subscribeListenUebersetzungen,
} from './customLists';
import { getSetting, saveSettings } from './settingsFirestore';
import { APP_VORGABEN, LISTEN_FELDER } from './settingsDefaults';

let dokumente;
let icons;
const app = () => dokumente['settings/app'];

beforeEach(() => {
  localStorage.clear();
  clearSettingsCache();
  clearButtonIconsCache();
  dokumente = { 'settings/app': {} };
  icons = {};
  getDoc.mockImplementation(async ({ path }) => ({ exists: () => path in dokumente, data: () => dokumente[path] }));
  getDocs.mockImplementation(async () => ({
    forEach: (fn) => Object.entries(icons).forEach(([id, value]) => fn({ id, data: () => ({ value }) })),
  }));
  updateDoc.mockImplementation(async ({ path }, daten) => { dokumente[path] = { ...dokumente[path], ...daten }; });
});

describe('Listen', () => {
  test('ohne gespeicherte Listen kommen die Vorgaben', async () => {
    const lists = await getCustomLists();
    LISTEN_FELDER.forEach((feld) => expect(lists[feld]).toEqual(APP_VORGABEN[feld]));
    expect(lists.cuisineIcons).toEqual({});
  });

  test('gespeicherte Listen kommen unverändert, alte Gebindeeinheiten als Objekte, Icons der Küchentypen dazu', async () => {
    const portionUnits = [{ id: 'pizza', singular: 'Pizza', plural: 'Pizzen' }];
    dokumente['settings/app'] = { cuisineTypes: ['Thai'], portionUnits, packageUnits: ['Dose'] };
    icons = { 'cuisineType__Thai': 'data:thai', 'cuisineType__Vegan': 'data:vegan' };
    const lists = await getCustomLists();
    expect(lists).toMatchObject({
      cuisineTypes: ['Thai'], portionUnits, packageUnits: [{ id: 'dose', singular: 'Dose', plural: 'Dose' }],
      cuisineIcons: { Thai: 'data:thai' },
    });
    expect(lists.mealCategories).toEqual(APP_VORGABEN.mealCategories);
  });

  test('gespeichert werden nur Listen, nie die abgeleiteten Icons', async () => {
    await saveCustomLists({ ...await getCustomLists(), cuisineTypes: ['Thai'], cuisineIcons: { Thai: 'data:thai' } });
    expect(Object.keys(updateDoc.mock.calls[0][1]).sort()).toEqual([...LISTEN_FELDER].sort());
    expect((await getCustomLists()).cuisineTypes).toEqual(['Thai']);
    updateDoc.mockClear();
    await saveCustomLists({ cuisineTypes: ['Thai', 'Vegan'] });
    expect(updateDoc).toHaveBeenCalledWith({ path: 'settings/app' }, { cuisineTypes: ['Thai', 'Vegan'] });
  });
});

describe('Umrechnungen', () => {
  const butterEl = { id: 'butter-el', ingredient: 'Butter', unit: 'EL', grams: '15', milliliters: '' };

  test('fehlende Einträge kommen ohne Werte dazu und gelten sofort', async () => {
    dokumente['settings/app'] = { conversionTable: [butterEl] };
    await getSettings();
    await addMissingConversionEntries([{ unit: 'el', ingredient: 'BUTTER' }, { unit: 'Bund', ingredient: 'Glatte Petersilie' }], [butterEl]);
    const neu = { id: 'glatte-petersilie-bund', ingredient: 'Glatte Petersilie', unit: 'Bund', grams: '', milliliters: '' };
    expect(app().conversionTable).toEqual([butterEl, neu]);
    expect((await getCustomLists()).conversionTable).toEqual([butterEl, neu]);
  });

  test('zählt, was inzwischen in Firestore steht, nicht der ältere Stand der Ansicht', async () => {
    dokumente['settings/app'] = { conversionTable: [butterEl] };
    await addMissingConversionEntries([{ unit: 'EL', ingredient: 'Butter' }], []);
    expect(updateDoc).not.toHaveBeenCalled();
  });

  test('ohne fehlende Einträge wird nicht einmal gelesen', async () => {
    await addMissingConversionEntries([], []);
    await addMissingConversionEntries([{ unit: 'EL', ingredient: 'Butter' }], [butterEl]);
    expect(getDoc).not.toHaveBeenCalled();
  });

  test('ein Fehler beim Speichern stört die Ansicht nicht', async () => {
    const meldung = jest.spyOn(console, 'error').mockImplementation(() => {});
    updateDoc.mockRejectedValueOnce(new Error('permission-denied'));
    await expect(addMissingConversionEntries([{ unit: 'EL', ingredient: 'Kapern' }])).resolves.toBeUndefined();
    meldung.mockRestore();
  });

  test('ihre Einheiten zählen bei der Zutatenerkennung mit', async () => {
    dokumente['settings/app'] = { conversionTable: [{ ...butterEl, unit: 'Flocke' }, { ...butterEl, unit: ' ' }] };
    dokumente['settings/standardIngredientTerms'] = { standardUnits: ['Päckchen'] };
    const einheiten = await getAvailableUnits();
    expect(einheiten).toEqual(expect.arrayContaining([...APP_VORGABEN.units, 'Päckchen', 'Flocke']));
    expect(einheiten).not.toContain(' ');
  });
});

describe('Übersetzungen der Listen (Mehrsprachigkeit PR 5)', () => {
  const gespeichert = { cuisineTypes: [{ wert: 'Orientalische Küche', en: 'Middle Eastern cuisine' }] };

  test('lesen und speichern, ohne gespeicherte null', async () => {
    expect(await getListenUebersetzungen()).toBeNull();
    await saveListenUebersetzungen(gespeichert);
    expect(app().listenUebersetzungen).toEqual(gespeichert);
    expect(await getListenUebersetzungen()).toEqual(gespeichert);
  });

  test('das Abo meldet jeden Stand von settings/app und hält den Cache aktuell (PR 6t)', async () => {
    await getSettings();
    const abmelden = jest.fn();
    onSnapshot.mockReturnValue(abmelden);
    const callback = jest.fn();

    expect(subscribeListenUebersetzungen(callback)).toBe(abmelden);
    const [ref, beiStand] = onSnapshot.mock.calls[0];
    expect(ref).toEqual({ path: 'settings/app' });
    beiStand({ exists: () => true, data: () => ({ listenUebersetzungen: gespeichert, headerSlogan: 'x' }) });
    expect(callback).toHaveBeenLastCalledWith(gespeichert);
    expect(await getListenUebersetzungen()).toEqual(gespeichert);
    beiStand({ exists: () => true, data: () => ({}) });
    expect(callback).toHaveBeenLastCalledWith(null);
  });
});

test('kurze Lesefunktionen liefern genau ihre Felder', async () => {
  dokumente['settings/app'] = { trendingDays: 7, statusValidityDaysArchiv: 14, groupThresholdKandidatMaxArchiv: 20, inspirationListName: 'Ideen', maxKandidatenSchwelle: 6 };
  expect(await getSortSettings()).toEqual({ trendingDays: 7, trendingMinViews: 5, newRecipeDays: 30, ratingMinVotes: 5 });
  expect(await getStatusValiditySettings()).toEqual({
    statusValidityDaysKandidat: null, statusValidityDaysGeparkt: null, statusValidityDaysArchiv: 14,
  });
  expect(await getGroupStatusThresholds()).toEqual({
    groupThresholdKandidatMinKandidat: 50, groupThresholdKandidatMaxArchiv: 20, groupThresholdArchivMinArchiv: 50, groupThresholdArchivMaxKandidat: 50,
  });
  expect(await getInspirationListSettings()).toEqual({
    inspirationListName: 'Ideen', inspirationListDescription: '', inspirationTargetListName: 'Für jeden Tag', inspirationTargetListDescription: '',
  });
  expect(await getMaxKandidatenSchwelle()).toBe(6);
});

test('Kandidaten-Grenzwert: leer gespeichert heißt keine Grenze, nie gepflegt heißt 5 (Tech-Check P62)', async () => {
  dokumente['settings/app'] = {};
  expect(await getMaxKandidatenSchwelle()).toBe(5);
  await saveSettings({ maxKandidatenSchwelle: null });
  expect(await getMaxKandidatenSchwelle()).toBe(Infinity);
  // Das Feld in den Einstellungen bleibt leer, statt wieder 5 zu zeigen
  expect(await getSetting('maxKandidatenSchwelle')).toBeNull();
});
