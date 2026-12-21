/**
 * Notizen eines Rezepts (Tech-Check P39), Client-Seite: buildRecipeFromAiResult schreibt die Hinweise der KI (notes)
 * als notizen ans Rezept. Gleichlauf mit buildRecipeFieldsFromResult in functions/shared/importCore.js: dieselbe
 * Falltabelle steht in functions/importNotizen.test.js, der Vergleich unten hält beide gleich.
 */
import fs from 'fs';
import path from 'path';
import { buildRecipeFromAiResult, notizenFelder } from './ocrParser';

// Gleiche Tabelle wie in functions/importNotizen.test.js
const FAELLE = [
  [{ notes: 'Pfanne vom Herd nehmen.' }, { notizen: 'Pfanne vom Herd nehmen.' }],
  [{ notes: '  Für Kinder halb dosieren.\n' }, { notizen: 'Für Kinder halb dosieren.' }],
  [{ notes: 'Zeile 1\nZeile 2' }, { notizen: 'Zeile 1\nZeile 2' }],
  [{ notizen: 'Aus der API-Form' }, { notizen: 'Aus der API-Form' }],
  [{ notes: 'notes gewinnt', notizen: 'notizen' }, { notizen: 'notes gewinnt' }],
  [{ notes: '' }, {}],
  [{ notes: '   ' }, {}],
  [{ notes: null }, {}],
  [{ notes: 7 }, {}],
  [{}, {}],
  [undefined, {}],
];

const BASIS = { title: 'Rührei', ingredients: ['4 Eier'], steps: ['Verquirlen.'] };

describe('notizenFelder', () => {
  it.each(FAELLE)('%j → %j', (ergebnis, erwartet) => {
    expect(notizenFelder(ergebnis)).toEqual(erwartet);
  });

  it('Falltabelle und Regel gleich wie in den Functions', () => {
    const wurzel = path.join(__dirname, '..', '..', 'functions');
    const testServer = fs.readFileSync(path.join(wurzel, 'importNotizen.test.js'), 'utf8');
    const kern = fs.readFileSync(path.join(wurzel, 'shared', 'importCore.js'), 'utf8');
    const client = fs.readFileSync(path.join(__dirname, 'ocrParser.js'), 'utf8');
    const ohneLeerzeichen = (text) => text.replace(/\s+/g, '');
    const tabelle = (text) => ohneLeerzeichen(text.slice(text.indexOf('const FAELLE'), text.indexOf('];') + 2));
    expect(tabelle(testServer)).toBe(tabelle(fs.readFileSync(__filename, 'utf8')));
    const rumpf = (text) => {
      const start = text.indexOf('function notizenFelder');
      return ohneLeerzeichen(text.slice(text.indexOf('{', start), text.indexOf('\n}', start)));
    };
    expect(rumpf(client)).toBe(rumpf(kern));
  });
});

describe('buildRecipeFromAiResult: notizen', () => {
  it('übernimmt die Notizen der KI, am Rezept nur als notizen', () => {
    const rezept = buildRecipeFromAiResult({ ...BASIS, notes: 'Nicht zu heiß.' });
    expect(rezept.notizen).toBe('Nicht zu heiß.');
    expect(rezept).not.toHaveProperty('notes');
  });

  it('ohne Notizen kein Feld', () => {
    expect(buildRecipeFromAiResult({ ...BASIS, notes: '' })).not.toHaveProperty('notizen');
    expect(buildRecipeFromAiResult(BASIS)).not.toHaveProperty('notizen');
  });
});
