jest.mock('../firebase', () => ({ db: {} }));
jest.mock('firebase/firestore', () => ({
  arrayUnion: (...werte) => ({ arrayUnion: werte }),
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

import { getDoc, setDoc, updateDoc } from 'firebase/firestore';
import {
  clearSettingsCache, ergaenzeListe, getSetting, getSettings, getSettingsImages, saveSettings, updateSettingsCache,
} from './settingsFirestore';
import { APP_VORGABEN, BILD_FELDER, DEFAULT_SLOGAN } from './settingsDefaults';

const STUNDE_MS = 60 * 60 * 1000;
let dokumente;

const lesewege = () => getDoc.mock.calls.map(([ref]) => ref.path);
const stelleFirestoreNach = () => {
  getDoc.mockImplementation(async ({ path }) => ({ exists: () => Boolean(dokumente[path]), data: () => dokumente[path] }));
  setDoc.mockImplementation(async ({ path }, daten, { merge } = {}) => {
    dokumente[path] = { ...(merge ? dokumente[path] : {}), ...daten };
  });
  updateDoc.mockImplementation(async ({ path }, daten) => {
    dokumente[path] = { ...dokumente[path], ...daten };
  });
};

// Neuladen der Seite: Arbeitsspeicher leer, localStorage noch da
const ladeSeiteNeu = () => {
  const gemerkt = { ...localStorage };
  clearSettingsCache();
  Object.entries(gemerkt).forEach(([schluessel, wert]) => localStorage.setItem(schluessel, wert));
};

beforeEach(() => {
  localStorage.clear();
  clearSettingsCache();
  dokumente = { 'settings/app': {}, 'settings/images': {} };
  stelleFirestoreNach();
});

describe('getSettings', () => {
  test('ergänzt fehlende Felder um ihre Vorgabe und behält gespeicherte', async () => {
    dokumente['settings/app'] = { trendingDays: 7, cuisineTypes: ['Thai'], mealCategories: null };
    const settings = await getSettings();
    expect(settings).toMatchObject({ trendingDays: 7, cuisineTypes: ['Thai'], ratingMinVotes: 5, printFormats: null });
    expect(settings.mealCategories).toBe(APP_VORGABEN.mealCategories);
  });

  test('ein geleerter Slogan oder Titel fällt auf die Vorgabe zurück, ein geleerter Hinweistext bleibt leer', async () => {
    dokumente['settings/app'] = { headerSlogan: '', faviconText: '', startseitenKandidatenLeertext: '' };
    expect(await getSettings()).toMatchObject({
      headerSlogan: DEFAULT_SLOGAN, faviconText: APP_VORGABEN.faviconText, startseitenKandidatenLeertext: '',
    });
  });

  test('ein Feld, das diese Fassung der App nicht kennt, kommt trotzdem an, auch nach einem Neuladen (Tech-Check A12)', async () => {
    dokumente['settings/app'] = { kuenftigesFeld: { a: 1 } };
    expect((await getSettings()).kuenftigesFeld).toEqual({ a: 1 });
    ladeSeiteNeu();
    expect((await getSettings()).kuenftigesFeld).toEqual({ a: 1 });
    expect(lesewege()).toEqual(['settings/app']);
  });

  test('nach einem Neuladen gilt der localStorage eine Stunde lang, danach wird neu gelesen', async () => {
    dokumente['settings/app'] = { trendingDays: 7 };
    await getSettings();
    dokumente['settings/app'] = { trendingDays: 9 };
    ladeSeiteNeu();
    expect((await getSettings()).trendingDays).toBe(7);
    ladeSeiteNeu();
    localStorage.setItem('appSettingsCacheTimestamp', String(Date.now() - STUNDE_MS - 1));
    expect((await getSettings()).trendingDays).toBe(9);
  });

  test('ein kaputter Eintrag im localStorage führt zu einem neuen Lesen', async () => {
    dokumente['settings/app'] = { trendingDays: 7 };
    localStorage.setItem('appSettingsCache', '{kaputt');
    localStorage.setItem('appSettingsCacheTimestamp', String(Date.now()));
    expect((await getSettings()).trendingDays).toBe(7);
  });

  test('fehlt das Dokument, legt es die Vorgaben an, ohne die Felder für „nicht gepflegt“', async () => {
    delete dokumente['settings/app'];
    expect((await getSettings()).headerSlogan).toBe(DEFAULT_SLOGAN);
    expect(dokumente['settings/app']).toMatchObject({ headerSlogan: DEFAULT_SLOGAN, trendingDays: 30 });
    expect(Object.values(dokumente['settings/app'])).not.toContain(null);
  });

  test('scheitert das Lesen, gelten die Vorgaben, ohne dass sie im Cache landen', async () => {
    const meldung = jest.spyOn(console, 'error').mockImplementation(() => {});
    getDoc.mockRejectedValueOnce(new Error('offline'));
    expect((await getSettings()).trendingDays).toBe(30);
    expect(localStorage.getItem('appSettingsCache')).toBeNull();
    expect(updateDoc).not.toHaveBeenCalled();
    meldung.mockRestore();

    dokumente['settings/app'] = { trendingDays: 7 };
    expect((await getSettings()).trendingDays).toBe(7);
  });

  test('`frisch` liest an beiden Caches vorbei, danach sehen es alle (Tech-Check A23)', async () => {
    dokumente['settings/app'] = { cuisineTypes: ['Thai'] };
    await getSettings();
    dokumente['settings/app'] = { cuisineTypes: ['Thai', 'Peruanisch'] };
    expect((await getSettings()).cuisineTypes).toEqual(['Thai']);
    expect((await getSettings({ frisch: true })).cuisineTypes).toEqual(['Thai', 'Peruanisch']);
    expect((await getSettings()).cuisineTypes).toEqual(['Thai', 'Peruanisch']);

    dokumente['settings/app'] = { cuisineTypes: ['Peruanisch'] };
    ladeSeiteNeu();
    expect((await getSettings({ frisch: true })).cuisineTypes).toEqual(['Peruanisch']);
  });

  test('scheitert das frische Lesen, gilt der gemerkte Stand weiter, nicht die Vorgaben', async () => {
    const meldung = jest.spyOn(console, 'error').mockImplementation(() => {});
    dokumente['settings/app'] = { cuisineTypes: ['Thai'] };
    await getSettings();
    ladeSeiteNeu();
    getDoc.mockRejectedValue(new Error('offline'));
    expect((await getSettings({ frisch: true })).cuisineTypes).toEqual(['Thai']);
    expect((await getSettings({ frisch: true })).cuisineTypes).toEqual(['Thai']);
    meldung.mockRestore();
  });

  test('wartet nicht auf die Bilder und liest sie auch nicht', async () => {
    await getSettings();
    expect(lesewege()).toEqual(['settings/app']);
  });
});

describe('getSettingsImages', () => {
  const LOGO = { faviconImage: null, appLogoImage: 'data:logo', appLogoImageUrl: null };
  // Der nächste Start, wenn die gemerkten Einstellungen schon abgelaufen sind
  const naechsterStart = async () => {
    ladeSeiteNeu();
    localStorage.setItem('appSettingsCacheTimestamp', String(Date.now() - STUNDE_MS - 1));
    getDoc.mockClear();
    return getSettingsImages();
  };

  test('liefert die Bilder, nicht gepflegte und unbekannte Felder nicht', async () => {
    dokumente['settings/images'] = { appLogoImage: 'data:logo', faviconImage: '', timelineMenuDefaultImage: 'data:altlast' };
    expect(await getSettingsImages()).toEqual(LOGO);
    await getSettingsImages();
    expect(lesewege()).toEqual(['settings/app', 'settings/images']);
  });

  test('weitere Starts laden sie nicht neu, solange ihr Stand derselbe ist, auch wenn es noch keinen gibt (Tech-Check P80)', async () => {
    dokumente['settings/images'] = { appLogoImage: 'data:logo' };
    await getSettingsImages();
    expect(await naechsterStart()).toEqual(LOGO);
    expect(lesewege()).toEqual(['settings/app']);
  });

  test('hat jemand sie auf einem anderen Gerät geändert, lädt sie der nächste Start einmal neu', async () => {
    dokumente['settings/images'] = { appLogoImage: 'data:logo' };
    await getSettingsImages();
    dokumente = { 'settings/app': { bilderStand: 5 }, 'settings/images': { appLogoImage: 'data:neu' } };
    expect((await naechsterStart()).appLogoImage).toBe('data:neu');
    expect(lesewege()).toEqual(['settings/app', 'settings/images']);
    expect((await naechsterStart()).appLogoImage).toBe('data:neu');
    expect(lesewege()).toEqual(['settings/app']);
  });

  test('wer ein Bild ändert, hält nicht am alten Stand des anderen fest', async () => {
    dokumente['settings/images'] = { appLogoImage: 'data:logo', faviconImage: 'data:alt' };
    await getSettingsImages();
    dokumente['settings/images'].faviconImage = 'data:von-anderem-geraet';
    await saveSettings({ appLogoImage: 'data:neu' });
    ladeSeiteNeu();
    expect(await getSettingsImages()).toMatchObject({ appLogoImage: 'data:neu', faviconImage: 'data:von-anderem-geraet' });
  });

  test('was Firestore ohne Netz aus dem eigenen Speicher liefert, gilt nur bis zum nächsten Start', async () => {
    dokumente['settings/images'] = { appLogoImage: 'data:logo' };
    await getSettings();
    getDoc.mockResolvedValueOnce({ exists: () => true, data: () => ({ appLogoImage: 'data:alt' }), metadata: { fromCache: true } });
    expect((await getSettingsImages()).appLogoImage).toBe('data:alt');
    expect(await naechsterStart()).toEqual(LOGO);
  });

  test('scheitert das Lesen, gelten die gemerkten, sonst keine, und der nächste Aufruf versucht es wieder', async () => {
    const meldung = jest.spyOn(console, 'error').mockImplementation(() => {});
    await getSettings();
    getDoc.mockRejectedValueOnce(new Error('offline'));
    expect(await getSettingsImages()).toEqual({ faviconImage: null, appLogoImage: null, appLogoImageUrl: null });
    dokumente['settings/images'] = { appLogoImage: 'data:logo' };
    expect(await getSettingsImages()).toEqual(LOGO);

    dokumente['settings/app'] = { bilderStand: 5 };
    getDoc.mockImplementation(async ({ path }) => {
      if (path === 'settings/images') throw new Error('offline');
      return { exists: () => true, data: () => dokumente[path] };
    });
    expect(await naechsterStart()).toEqual(LOGO);
    meldung.mockRestore();
  });
});

describe('saveSettings', () => {
  // Tech-Check A15: Neun Schreibwege führten nur den Arbeitsspeicher nach. Jetzt gibt es einen, für jedes Feld
  test.each(Object.keys(APP_VORGABEN))('%s gilt sofort und nach einem Neuladen', async (feld) => {
    await getSettings();
    const neu = { neuerWertVon: feld };
    await saveSettings({ [feld]: neu });
    expect(updateDoc).toHaveBeenCalledWith({ path: 'settings/app' }, { [feld]: neu });
    expect(await getSetting(feld)).toBe(neu);
    ladeSeiteNeu();
    expect(await getSetting(feld)).toEqual(neu);
    expect(lesewege()).toEqual(['settings/app']);
  });

  test.each(BILD_FELDER)('%s geht nach settings/images und gilt sofort, auch nach einem Neuladen', async (feld) => {
    await getSettingsImages();
    await saveSettings({ [feld]: 'data:neu' });
    expect(setDoc).toHaveBeenCalledWith({ path: 'settings/images' }, { [feld]: 'data:neu' }, { merge: true });
    expect(await getSetting(feld)).toBe('data:neu');
    ladeSeiteNeu();
    expect(await getSetting(feld)).toBe('data:neu');
    await saveSettings({ [feld]: '' });
    expect(dokumente['settings/images'][feld]).toBeNull();
    expect(await getSetting(feld)).toBeNull();
  });

  test('schreibt jedes Dokument einmal, erst die Bilder, dann ihren Stand, und lässt undefined weg', async () => {
    await saveSettings({ headerSlogan: 'Neu', trendingDays: 7, ratingMinVotes: undefined, faviconImage: 'data:f' });
    expect(updateDoc.mock.calls).toEqual([
      [{ path: 'settings/app' }, { headerSlogan: 'Neu', trendingDays: 7, bilderStand: expect.any(Number) }],
    ]);
    expect(setDoc.mock.calls).toEqual([[{ path: 'settings/images' }, { faviconImage: 'data:f' }, { merge: true }]]);
    expect(setDoc.mock.invocationCallOrder[0]).toBeLessThan(updateDoc.mock.invocationCallOrder[0]);
  });

  test('ohne Änderung wird nichts geschrieben', async () => {
    await saveSettings({});
    await saveSettings({ trendingDays: undefined });
    expect(updateDoc).not.toHaveBeenCalled();
    expect(setDoc).not.toHaveBeenCalled();
  });

  test('ein Feld, das im Schema fehlt, wird abgelehnt, bevor etwas geschrieben ist', async () => {
    await expect(saveSettings({ headerSlogan: 'Neu', trendingDay: 7 })).rejects.toThrow('Unbekannte Einstellung „trendingDay“');
    expect(updateDoc).not.toHaveBeenCalled();
  });

  test('scheitert das Schreiben, bleibt der Cache beim gespeicherten Stand', async () => {
    dokumente['settings/app'] = { headerSlogan: 'Alt' };
    await getSettings();
    updateDoc.mockRejectedValueOnce(new Error('permission-denied'));
    await expect(saveSettings({ headerSlogan: 'Neu' })).rejects.toThrow('permission-denied');
    expect(await getSetting('headerSlogan')).toBe('Alt');
  });
});

test('ergaenzeListe schreibt nur den neuen Wert, und er gilt sofort und nach einem Neuladen', async () => {
  dokumente['settings/app'] = { cuisineTypes: ['Thai'] };
  await getSettings();
  await ergaenzeListe('cuisineTypes', 'Peruanisch');
  expect(updateDoc.mock.calls).toEqual([[{ path: 'settings/app' }, { cuisineTypes: { arrayUnion: ['Peruanisch'] } }]]);
  expect(await getSetting('cuisineTypes')).toEqual(['Thai', 'Peruanisch']);
  ladeSeiteNeu();
  expect(await getSetting('cuisineTypes')).toEqual(['Thai', 'Peruanisch']);
});

test('updateSettingsCache trägt Gelesenes ein; ohne geladene Einstellungen entsteht kein halber Cache', async () => {
  updateSettingsCache({ printFormats: ['neu'] });
  expect(localStorage.getItem('appSettingsCache')).toBeNull();
  await getSettings();
  updateSettingsCache({ printFormats: ['neu'] });
  ladeSeiteNeu();
  expect(await getSetting('printFormats')).toEqual(['neu']);
});
