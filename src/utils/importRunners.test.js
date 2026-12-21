/**
 * Weiche des Link-Imports (runWebImport): Jede Form eines Instagram-Beitrags geht in den Instagram-Weg, das Rezept
 * bekommt die Grundform als Quelle (Tech-Check P42). Alles andere geht in die Kette für Webseiten.
 *
 * Teilen-Dialog (runUniversalImport, Paket 4): Ein Link mit kurzem Text nimmt denselben Weg, ein langer Text geht als
 * Text an die KI (Tech-Check P41), ein Link darin wird nur als Quelle gespeichert.
 */
import { runWebImport, runUniversalImport } from './importRunners';
import { processHtmlWithGemini, recognizeRecipeWithAI } from './aiOcrService';

const mockImportInstagramReel = jest.fn();
const mockImportRecipeFromUrl = jest.fn();

jest.mock('./webImportService', () => {
  const echt = jest.requireActual('./webImportService');
  return {
    ...echt,
    importInstagramReel: (...args) => mockImportInstagramReel(...args),
    importRecipeFromUrl: (...args) => mockImportRecipeFromUrl(...args),
  };
});

jest.mock('./aiOcrService', () => ({
  recognizeRecipeWithAI: jest.fn(),
  scanRecipesWithAI: jest.fn(),
  processHtmlWithGemini: jest.fn(),
}));

const KI_ERGEBNIS = { title: 'Pasta', ingredients: ['200 g Nudeln'], steps: ['Kochen.'] };

beforeEach(() => {
  mockImportInstagramReel.mockReset().mockResolvedValue(KI_ERGEBNIS);
  mockImportRecipeFromUrl.mockReset().mockResolvedValue(KI_ERGEBNIS);
});

describe('runWebImport', () => {
  test.each([
    'https://www.instagram.com/reels/DTXPDu9DHHb/',
    'https://www.instagram.com/kochprofi/reel/DTXPDu9DHHb/?igsh=MWx0ZnB',
    'https://m.instagram.com/reel/DTXPDu9DHHb/',
  ])('%s geht in den Instagram-Weg, Quelle ist die Grundform', async (url) => {
    const rezept = await runWebImport(url, 'u1', () => {}, null);
    expect(mockImportInstagramReel).toHaveBeenCalledTimes(1);
    expect(mockImportRecipeFromUrl).not.toHaveBeenCalled();
    expect(rezept.sourceUrl).toBe('https://www.instagram.com/reel/DTXPDu9DHHb/');
  });

  test('Teilen-Link geht in den Instagram-Weg und behält seine Kennung', async () => {
    const rezept = await runWebImport('https://www.instagram.com/share/reel/BAbC123xyz/', 'u1', () => {}, null);
    expect(mockImportInstagramReel).toHaveBeenCalledTimes(1);
    expect(rezept.sourceUrl).toBe('https://www.instagram.com/share/reel/BAbC123xyz/');
  });

  test('Rezeptseite geht in die Kette für Webseiten, der Link bleibt, wie er ist', async () => {
    const url = 'https://www.chefkoch.de/rezepte/123/pasta.html?utm_source=x';
    const rezept = await runWebImport(url, 'u1', () => {}, null);
    expect(mockImportRecipeFromUrl).toHaveBeenCalledTimes(1);
    expect(mockImportInstagramReel).not.toHaveBeenCalled();
    expect(rezept.sourceUrl).toBe(url);
  });
});

describe('runUniversalImport (Teilen-Dialog)', () => {
  const JOB = { jobId: 'job1', authorId: 'u1' };
  const schritte = Array.from({ length: 7 }, (_, i) => `${i + 1}. Schritt: alles gut verrühren und kurz ruhen lassen.`);
  const TEXT_3000 = `Pasta al Forno\n\nZutaten\n500 g Nudeln\n\nZubereitung\n${schritte.join('\n\n')}`.padEnd(3000, ' Fertig.');

  beforeEach(() => {
    processHtmlWithGemini.mockReset().mockResolvedValue(KI_ERGEBNIS);
    recognizeRecipeWithAI.mockReset().mockResolvedValue(KI_ERGEBNIS);
    jest.spyOn(document, 'createElement');
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('ein Text von 3.000 Zeichen geht vollständig als Text an die KI, kein Bild', async () => {
    expect(TEXT_3000).toHaveLength(3000);
    const rezept = await runUniversalImport({ images: [], text: TEXT_3000, url: '' }, () => {}, JOB);
    expect(processHtmlWithGemini).toHaveBeenCalledTimes(1);
    expect(processHtmlWithGemini.mock.calls[0][0]).toBe(TEXT_3000);
    // der einzige Weg darf den Auftrag selbst abschließen
    expect(processHtmlWithGemini.mock.calls[0][3]).toBe(JOB);
    expect(recognizeRecipeWithAI).not.toHaveBeenCalled();
    expect(document.createElement).not.toHaveBeenCalledWith('canvas');
    expect(rezept.sourceUrl).toBeUndefined();
  });

  test('geteilter Instagram-Link im Text geht in den Instagram-Weg, Quelle in Grundform', async () => {
    const rezept = await runUniversalImport({
      images: [],
      text: 'Pasta-Reel von @kochprofi https://www.instagram.com/kochprofi/reel/DTXPDu9DHHb/?igsh=MWx0',
      url: '',
    }, () => {}, JOB);
    expect(mockImportInstagramReel).toHaveBeenCalledTimes(1);
    expect(mockImportInstagramReel.mock.calls[0][2]).toBe(JOB);
    expect(processHtmlWithGemini).not.toHaveBeenCalled();
    expect(rezept.sourceUrl).toBe('https://www.instagram.com/reel/DTXPDu9DHHb/');
  });

  test('Link im Feld geht durch die Kette des Web-Imports statt über ein Bildschirmfoto', async () => {
    const url = 'https://www.chefkoch.de/rezepte/123/pasta.html';
    const rezept = await runUniversalImport({ images: [], text: '', url }, () => {}, JOB);
    expect(mockImportRecipeFromUrl).toHaveBeenCalledWith(url, expect.any(Function), JOB);
    expect(recognizeRecipeWithAI).not.toHaveBeenCalled();
    expect(rezept.sourceUrl).toBe(url);
  });

  test('langer Text mit Link: Text an die KI, Link nur als Quelle, nicht abgerufen', async () => {
    const text = `${TEXT_3000}\nhttps://www.instagram.com/reel/DTXPDu9DHHb/?igsh=MWx0`;
    const rezept = await runUniversalImport({ images: [], text, url: '' }, () => {}, JOB);
    expect(mockImportInstagramReel).not.toHaveBeenCalled();
    expect(mockImportRecipeFromUrl).not.toHaveBeenCalled();
    expect(processHtmlWithGemini).toHaveBeenCalledWith(text, 'de', expect.any(Function), JOB,
      'https://www.instagram.com/reel/DTXPDu9DHHb/');
    expect(rezept.sourceUrl).toBe('https://www.instagram.com/reel/DTXPDu9DHHb/');
  });

  test('Link und Bild: zwei Wege, keiner schließt den Auftrag allein ab', async () => {
    await runUniversalImport({ images: ['data:image/png;base64,AAA'], text: '', url: 'https://www.chefkoch.de/r/1' }, () => {}, JOB);
    expect(mockImportRecipeFromUrl.mock.calls[0][2]).toBeNull();
    expect(recognizeRecipeWithAI.mock.calls[0][1].jobMeta).toBeNull();
  });

  test('scheitert der einzige Weg, kommt dessen Fehler durch', async () => {
    mockImportInstagramReel.mockRejectedValue(new Error('Instagram verlangt eine Anmeldung.'));
    await expect(runUniversalImport({ images: [], text: 'https://www.instagram.com/reel/ABC/', url: '' }, () => {}, JOB))
      .rejects.toThrow('Instagram verlangt eine Anmeldung.');
  });
});
