jest.mock('../firebase', () => ({
  db: {},
}));

const mockDoc = jest.fn();
const mockGetDoc = jest.fn();
const mockSetDoc = jest.fn();

jest.mock('firebase/firestore', () => ({
  deleteField: () => 'FELD LÖSCHEN',
  doc: (...args) => mockDoc(...args),
  getDoc: (...args) => mockGetDoc(...args),
  setDoc: (...args) => mockSetDoc(...args),
}));

import {
  getEinfuehrungTexte,
  getOnboardingTestmodeActive,
  saveEinfuehrungTexte,
  saveOnboardingTestmodeActive,
  shouldShowOnboardingOverlay,
} from './onboardingSettings';

describe('onboardingSettings', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockDoc.mockReturnValue({ path: 'appSettings/onboarding' });
  });

  test('returns false when no onboarding settings document exists', async () => {
    mockGetDoc.mockResolvedValue({
      exists: () => false,
    });

    await expect(getOnboardingTestmodeActive()).resolves.toBe(false);
  });

  test('returns stored onboarding testmode flag', async () => {
    mockGetDoc.mockResolvedValue({
      exists: () => true,
      data: () => ({ testmodeActive: true }),
    });

    await expect(getOnboardingTestmodeActive()).resolves.toBe(true);
  });

  test('persists onboarding testmode flag with merge', async () => {
    await saveOnboardingTestmodeActive(true);

    expect(mockSetDoc).toHaveBeenCalledWith(
      { path: 'appSettings/onboarding' },
      { testmodeActive: true },
      { merge: true }
    );
  });

  describe('eigene Sätze der Einführungen (Einstellungen › Allgemein)', () => {
    test('ohne Dokument oder ohne Eintrag gelten die Vorgaben der App', async () => {
      mockGetDoc.mockResolvedValue({ exists: () => false });
      await expect(getEinfuehrungTexte()).resolves.toEqual({});
      mockGetDoc.mockResolvedValue({ exists: () => true, data: () => ({ testmodeActive: true }) });
      await expect(getEinfuehrungTexte()).resolves.toEqual({});
    });

    test('liefert je Schritt nur die Sprachen, in denen wirklich ein Satz steht', async () => {
      mockGetDoc.mockResolvedValue({
        exists: () => true,
        data: () => ({
          einfuehrungTexte: {
            kochbuchSuche: { de: ' Tippe auf die Lupe. ', en: '', fr: '   ' },
            kochbuchFilter: { de: '', en: '' },
            kochbuchWischen: 'kein Objekt',
            kochbuchListe: { de: 7, xx: 'fremde Sprache' },
          },
        }),
      });
      await expect(getEinfuehrungTexte()).resolves.toEqual({ kochbuchSuche: { de: 'Tippe auf die Lupe.' } });
    });

    test('scheitert das Laden, gelten die Vorgaben, und die Einführung läuft trotzdem', async () => {
      const fehler = new Error('offline');
      mockGetDoc.mockRejectedValue(fehler);
      const meldung = jest.spyOn(console, 'error').mockImplementation(() => {});
      await expect(getEinfuehrungTexte()).resolves.toEqual({});
      expect(meldung).toHaveBeenCalledWith('Error getting onboarding settings:', fehler);
      meldung.mockRestore();
    });

    test('speichert nur die Schritte, die sich geändert haben: geändert wird ersetzt, geleert verschwindet, der Rest bleibt unberührt', async () => {
      const vorher = {
        kochbuchSuche: { de: 'Tippe auf die Lupe.', en: 'Tap the magnifier.' },
        kochbuchFilter: { de: 'Wähle eine Küche.' },
        kochbuchListe: { de: 'Bleibt, wie er ist.' },
      };
      await saveEinfuehrungTexte({
        // Englisch geleert: Der Schritt wird ersetzt, nicht ergänzt, sonst bliebe der englische Satz stehen
        kochbuchSuche: { de: 'Tippe auf die Lupe.  ', en: '' },
        kochbuchFilter: { de: '', en: '', fr: '   ' },
        kochbuchListe: { de: 'Bleibt, wie er ist.' },
        kochbuchWischen: { fr: 'x'.repeat(400) },
      }, vorher);
      expect(mockSetDoc).toHaveBeenCalledTimes(1);
      const [, daten, optionen] = mockSetDoc.mock.calls[0];
      expect(daten).toEqual({
        einfuehrungTexte: {
          kochbuchSuche: { de: 'Tippe auf die Lupe.' },
          kochbuchFilter: 'FELD LÖSCHEN',
          kochbuchWischen: { fr: 'x'.repeat(160) },
        },
      });
      // Nur diese Pfade: Der Testmodus und der unveränderte Schritt stehen nicht in der Maske
      expect([...optionen.mergeFields].sort()).toEqual(
        ['einfuehrungTexte.kochbuchFilter', 'einfuehrungTexte.kochbuchSuche', 'einfuehrungTexte.kochbuchWischen']
      );
    });

    test('ließ sich der gespeicherte Stand nicht laden, schreibt ein neuer Satz nur seinen Schritt und nichts sonst weg', async () => {
      await saveEinfuehrungTexte({ kochbuchSuche: { de: 'Tippe auf die Lupe.' } }, {});
      expect(mockSetDoc).toHaveBeenCalledWith(
        { path: 'appSettings/onboarding' },
        { einfuehrungTexte: { kochbuchSuche: { de: 'Tippe auf die Lupe.' } } },
        { mergeFields: ['einfuehrungTexte.kochbuchSuche'] }
      );
    });

    test('ohne Unterschied zum gespeicherten Stand wird nichts geschrieben', async () => {
      await saveEinfuehrungTexte({ kochbuchSuche: { de: 'Tippe auf die Lupe. ', en: '' } }, { kochbuchSuche: { de: 'Tippe auf die Lupe.' } });
      expect(mockSetDoc).not.toHaveBeenCalled();
    });
  });

  test('only shows onboarding when global mode and user permission are enabled', () => {
    expect(shouldShowOnboardingOverlay({ onboardingTestmode: true }, true)).toBe(true);
    expect(shouldShowOnboardingOverlay({ onboardingTestmode: false }, true)).toBe(false);
    expect(shouldShowOnboardingOverlay({ onboardingTestmode: true }, false)).toBe(false);
    expect(shouldShowOnboardingOverlay({ onboardingTestmode: false }, false)).toBe(false);
  });
});
