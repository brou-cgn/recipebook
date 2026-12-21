/**
 * Welches KI-Modell ein Rezept importiert hat (Tech-Check F29), Client-Seite: Gleichlauf mit
 * buildRecipeFieldsFromResult in functions/shared/importCore.js (functions/importModell.test.js).
 */
import { buildRecipeFromAiResult, importModellFelder } from './ocrParser';

const BASIS = { title: 'Rührei', ingredients: ['4 Eier'], steps: ['Verquirlen.'] };

describe('buildRecipeFromAiResult: importModell', () => {
  it('übernimmt angefragtes und antwortendes Modell mit Präfix', () => {
    const rezept = buildRecipeFromAiResult({ ...BASIS, modell: 'gemini-a', modellAntwort: 'gemini-b-001' });
    expect(rezept.importModell).toBe('gemini-a');
    expect(rezept.importModellAntwort).toBe('gemini-b-001');
    expect(rezept).not.toHaveProperty('modell');
  });

  it('ohne KI (JSON-LD, Rezeptseite) oder ohne Angabe keine Schlüssel', () => {
    for (const ohne of [BASIS, { ...BASIS, modell: null, modellAntwort: null }, { ...BASIS, modell: '  ' },
      { ...BASIS, modell: 7 }, { ...BASIS, modell: 'x'.repeat(101) }]) {
      const rezept = buildRecipeFromAiResult(ohne);
      expect(rezept).not.toHaveProperty('importModell');
      expect(rezept).not.toHaveProperty('importModellAntwort');
    }
  });

  it('nur das angefragte Modell, wenn die Antwort keins nennt', () => {
    expect(importModellFelder({ modell: ' gemini-a ', modellAntwort: null })).toEqual({ importModell: 'gemini-a' });
    expect(importModellFelder(undefined)).toEqual({});
  });
});
