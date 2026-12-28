import { OFFLINE_BILDER, offlineVorratFuer, loescheOfflineBilder } from './offlineBilder';

const BILD = { destination: 'image' };
const FIREBASE = 'https://firebasestorage.googleapis.com/v0/b/broubook.firebasestorage.app/o/';
const vorrat = (adresse, anfrage = BILD) => offlineVorratFuer(new URL(adresse), anfrage)?.cache ?? null;

describe('Offline-Vorrat an Rezeptbildern (Tech-Check M7)', () => {
  test('Originale und Vorschaubilder haben je einen begrenzten Vorrat', () => {
    expect(vorrat(`${FIREBASE}recipes%2F1777-abc.jpg?alt=media&token=t`)).toBe('rezeptbilder');
    expect(vorrat(`${FIREBASE}thumbnails%2Frecipe-thumb-1.jpg?alt=media&token=t`)).toBe('rezept-vorschaubilder');
    // Vorschaubild der Cloud Functions mit öffentlicher Adresse
    expect(vorrat('https://storage.googleapis.com/broubook.firebasestorage.app/thumbnails/abc.jpg')).toBe('rezept-vorschaubilder');
    OFFLINE_BILDER.forEach(({ hoechstens, sekunden }) => {
      expect(hoechstens).toBeLessThanOrEqual(200);
      expect(sekunden).toBe(30 * 24 * 60 * 60);
    });
  });

  test('alles andere läuft am Vorrat vorbei', () => {
    // Getränkefotos, Einstellungen, Metadaten statt Bild, Hochladen, andere Seiten
    expect(vorrat(`${FIREBASE}drinks%2Fuid%2F1.jpg?alt=media&token=t`)).toBeNull();
    expect(vorrat(`${FIREBASE}settings%2FappLogo.png?alt=media&token=t`)).toBeNull();
    expect(vorrat(`${FIREBASE}recipes%2F1.jpg`)).toBeNull();
    expect(vorrat(`${FIREBASE}recipes%2F1.jpg?alt=media&token=t`, { destination: '' })).toBeNull();
    expect(vorrat('https://storage.googleapis.com/thumbnails/abc.jpg')).toBeNull();
    expect(vorrat('https://beispiel.de/recipes/1.jpg')).toBeNull();
  });

  describe('loescheOfflineBilder', () => {
    const vorher = global.caches;
    afterEach(() => { global.caches = vorher; });

    test('löscht beide Vorräte', async () => {
      global.caches = { delete: jest.fn().mockResolvedValue(true) };
      await loescheOfflineBilder();
      expect(global.caches.delete.mock.calls.map(([name]) => name)).toEqual(['rezeptbilder', 'rezept-vorschaubilder']);
    });

    test('ein Fehler hält das Abmelden nicht auf, ohne Cache-Speicher passiert nichts', async () => {
      const warnung = jest.spyOn(console, 'warn').mockImplementation(() => {});
      global.caches = { delete: jest.fn().mockRejectedValue(new Error('gesperrt')) };
      await expect(loescheOfflineBilder()).resolves.toBeUndefined();
      expect(warnung).toHaveBeenCalled();
      warnung.mockRestore();
      global.caches = undefined;
      await expect(loescheOfflineBilder()).resolves.toBeUndefined();
    });
  });
});
