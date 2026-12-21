/**
 * Weiche des Link-Imports (runWebImport): Jede Form eines Instagram-Beitrags geht in den Instagram-Weg, das Rezept
 * bekommt die Grundform als Quelle (Tech-Check P42). Alles andere geht in die Kette für Webseiten.
 */
import { runWebImport } from './importRunners';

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
