import { act, renderHook, waitFor } from '@testing-library/react';
import useEinstellungen from './useEinstellungen';
import { getSettings, getSettingsImages, saveSettings } from '../utils/settingsFirestore';
import { APP_VORGABEN, LISTEN_FELDER, mitVorgaben } from '../utils/settingsDefaults';
import { deleteAppLogoFromStorage, uploadAppLogoToStorage } from '../utils/storageUtils';

jest.mock('../utils/settingsFirestore');
jest.mock('../utils/storageUtils', () => ({ deleteAppLogoFromStorage: jest.fn(), uploadAppLogoToStorage: jest.fn() }));

const OHNE_BILDER = { faviconImage: null, appLogoImage: null, appLogoImageUrl: null };
const MIT_LOGO = { ...OHNE_BILDER, appLogoImage: 'data:logo', appLogoImageUrl: 'https://bild' };

const oeffne = async ({ settings = {}, bilder = OHNE_BILDER, isAdmin = true } = {}) => {
  getSettings.mockResolvedValue(mitVorgaben(settings));
  getSettingsImages.mockResolvedValue(bilder);
  saveSettings.mockResolvedValue();
  const { result } = renderHook(() => useEinstellungen(isAdmin));
  await waitFor(() => expect(result.current.werte.headerSlogan).not.toBe(''));
  return result;
};
const speichere = (result) => act(() => result.current.speichere());

test('geschrieben wird nur, was sich seit dem Laden geändert hat, und nur einmal', async () => {
  const result = await oeffne({ settings: { cuisineTypes: ['Thai'], trendingDays: 7 } });
  act(() => result.current.setze('cuisineTypes', ['Thai', 'Vegan']));
  act(() => result.current.setze('trendingDays', 9));
  act(() => result.current.setze('trendingDays', 7)); // wieder wie vorher
  expect(await speichere(result)).toEqual({ cuisineTypes: ['Thai', 'Vegan'] });
  expect(saveSettings.mock.calls).toEqual([[{ cuisineTypes: ['Thai', 'Vegan'] }]]);
  expect(await speichere(result)).toEqual({});
});

test('geladen wird frisch: Was andere inzwischen ergänzt haben, ginge beim Speichern der Liste sonst verloren (A23)', async () => {
  await oeffne();
  expect(getSettings.mock.calls).toEqual([[{ frisch: true }]]);
});

test('scheitert das Speichern, gilt die Änderung weiter als offen', async () => {
  const result = await oeffne();
  act(() => result.current.setze('faviconText', 'Neu'));
  saveSettings.mockRejectedValueOnce(new Error('permission-denied'));
  await act(() => expect(result.current.speichere()).rejects.toThrow('permission-denied'));
  expect(await speichere(result)).toEqual({ faviconText: 'Neu' });
});

test('alte Gebindeeinheiten zeigt es als Objekte, ohne sie deshalb zurückzuschreiben', async () => {
  const result = await oeffne({ settings: { packageUnits: ['Dose'] } });
  expect(result.current.werte.packageUnits).toEqual([{ id: 'dose', singular: 'Dose', plural: 'Dose' }]);
  expect(await speichere(result)).toEqual({});
});

test('bevor geladen ist, überschreibt ein Speichern nichts mit den Vorgaben', async () => {
  getSettings.mockReturnValue(new Promise(() => {}));
  getSettingsImages.mockReturnValue(new Promise(() => {}));
  const { result } = renderHook(() => useEinstellungen(true));
  expect(result.current.werte).toMatchObject({ cuisineTypes: [], headerSlogan: '', trendingDays: 30 });
  expect(await speichere(result)).toEqual({});
  expect(saveSettings).not.toHaveBeenCalled();
});

test('Zurücksetzen betrifft alle Listen und nur sie', async () => {
  const result = await oeffne({ settings: { cuisineTypes: ['Thai'], headerSlogan: 'Bleibt' } });
  await act(() => result.current.setzeListenZurueck());
  expect(Object.keys(saveSettings.mock.calls[0][0]).sort()).toEqual([...LISTEN_FELDER].sort());
  expect(result.current.werte).toMatchObject({ cuisineTypes: APP_VORGABEN.cuisineTypes, headerSlogan: 'Bleibt' });
  expect(await speichere(result)).toEqual({});
});

describe('App-Logo', () => {
  test('ein neues geht nach Storage, seine Adresse wird mitgespeichert', async () => {
    uploadAppLogoToStorage.mockResolvedValue('https://neu');
    const result = await oeffne({ bilder: MIT_LOGO });
    act(() => result.current.setze('appLogoImage', 'data:neu'));
    expect(await speichere(result)).toEqual({ appLogoImage: 'data:neu', appLogoImageUrl: 'https://neu' });
    expect(uploadAppLogoToStorage).toHaveBeenCalledWith('data:neu');
  });

  test('ein unverändertes wird nicht noch einmal hochgeladen', async () => {
    const result = await oeffne({ bilder: MIT_LOGO });
    act(() => result.current.setze('faviconText', 'Neu'));
    expect(await speichere(result)).toEqual({ faviconText: 'Neu' });
    expect(uploadAppLogoToStorage).not.toHaveBeenCalled();
  });

  test('ein entferntes geht auch aus Storage', async () => {
    const result = await oeffne({ bilder: MIT_LOGO });
    act(() => result.current.setze('appLogoImage', null));
    expect(await speichere(result)).toEqual({ appLogoImage: null, appLogoImageUrl: null });
    expect(deleteAppLogoFromStorage).toHaveBeenCalled();
  });

  test('scheitert der Upload, gilt das Logo trotzdem, und das nächste Speichern holt ihn nach', async () => {
    const meldung = jest.spyOn(console, 'warn').mockImplementation(() => {});
    uploadAppLogoToStorage.mockRejectedValueOnce(new Error('offline')).mockResolvedValue('https://neu');
    const result = await oeffne();
    act(() => result.current.setze('appLogoImage', 'data:neu'));
    expect(await speichere(result)).toEqual({ appLogoImage: 'data:neu' });
    expect(await speichere(result)).toEqual({ appLogoImageUrl: 'https://neu' });
    meldung.mockRestore();
  });

  test('ein Moderator schreibt keine Bilder, auch wenn die Adresse des Logos fehlt', async () => {
    const result = await oeffne({ bilder: { ...MIT_LOGO, appLogoImageUrl: null }, isAdmin: false });
    act(() => result.current.setze('units', ['g']));
    expect(await speichere(result)).toEqual({ units: ['g'] });
    expect(uploadAppLogoToStorage).not.toHaveBeenCalled();
  });
});
