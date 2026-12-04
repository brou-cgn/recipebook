/**
 * Zwischenüberschriften bei Importen (Client-Seite): gemeinsamer Helfer, Konsistenz mit
 * functions/shared/rezeptUeberschriften.js und die Importwege, die im Client enden
 * (KI-Ergebnis, JSON-/Notion-Datei, Text-Fallback ohne KI).
 */
import {
  mitUeberschriften,
  istUeberschrift,
  anzahlOhneUeberschriften,
  bereinigeUeberschrift,
  istAbschnittsname,
  UEBERSCHRIFT_PRAEFIX,
} from './rezeptUeberschriften';
import { buildRecipeFromAiResult, parseOcrText } from './ocrParser';
import { importFromJSON, importFromNotionMarkdown } from './recipeImport';

const functionsSeite = require('../../functions/shared/rezeptUeberschriften');

const FAELLE = [
  [['### Für den Teig', '200 g Mehl', '## Füllung:', '100 g Quark'], 'ingredient'],
  [['### Teig', 'Mehl und Eier verkneten.'], 'step'],
  [['Für den Teig:', '200 g Mehl', '2 Esslöffel:'], 'ingredient'],
  [['Vorbereiten:', 'Ofen vorheizen.'], 'step'],
  [['# 1 Ofen vorheizen', '  ', 'Backen.'], 'step'],
  [[{ type: 'heading', text: ' Sauce ' }, { type: 'ingredient', text: '1 Zwiebel' }, { text: '2 Tomaten' },
    { type: 'heading', text: '' }, { foo: 'bar' }, null, 4, '### Zutaten für 4 Personen', 'Zutaten:'], 'ingredient'],
  [['200 g Mehl', '2 Eier'], 'ingredient'],
  [undefined, 'step'],
];

describe('Konsistenz mit functions/shared/rezeptUeberschriften.js', () => {
  test.each(FAELLE)('mitUeberschriften(%j, %s) liefert dasselbe', (liste, art) => {
    expect(mitUeberschriften(liste, art)).toEqual(functionsSeite.mitUeberschriften(liste, art));
    expect(anzahlOhneUeberschriften(liste, art)).toBe(functionsSeite.anzahlOhneUeberschriften(liste, art));
  });

  test('gleiche Schreibweise und Erkennung', () => {
    expect(UEBERSCHRIFT_PRAEFIX).toBe(functionsSeite.UEBERSCHRIFT_PRAEFIX);
    for (const text of ['### Teig', '## Teig:', 'Für den Teig:', 'Zutaten', 'Zubereitung für 4', '2 EL:', 'Teig']) {
      expect(istUeberschrift(text, 'ingredient')).toBe(functionsSeite.istUeberschrift(text, 'ingredient'));
      expect(istUeberschrift(text, 'step')).toBe(functionsSeite.istUeberschrift(text, 'step'));
      expect(bereinigeUeberschrift(text)).toBe(functionsSeite.bereinigeUeberschrift(text));
      expect(istAbschnittsname(text)).toBe(functionsSeite.istAbschnittsname(text));
    }
  });
});

describe('mitUeberschriften', () => {
  test('„### Teig“ wird zur Überschrift, alle Einträge werden Objekte', () => {
    expect(mitUeberschriften(['### Für den Teig', '200 g Mehl'], 'ingredient')).toEqual([
      { type: 'heading', text: 'Für den Teig' },
      { type: 'ingredient', text: '200 g Mehl' },
    ]);
  });

  test('ohne Überschrift bleiben es Texte', () => {
    expect(mitUeberschriften(['Kneten.', 'Backen.'], 'step')).toEqual(['Kneten.', 'Backen.']);
  });
});

describe('Importwege im Client', () => {
  test('buildRecipeFromAiResult (Web-Import, Foto-Scan, Universal-Import, Instagram)', () => {
    const recipe = buildRecipeFromAiResult({
      title: 'Käsekuchen',
      ingredients: ['### Für den Boden', '200 g Mehl', '### Für die Füllung', '500 g Quark'],
      steps: ['### Boden', 'Boden backen.', '### Füllung', 'Füllung verteilen.'],
    });
    expect(recipe.ingredients).toEqual([
      { type: 'heading', text: 'Für den Boden' },
      { type: 'ingredient', text: '200 g Mehl' },
      { type: 'heading', text: 'Für die Füllung' },
      { type: 'ingredient', text: '500 g Quark' },
    ]);
    expect(recipe.steps).toEqual([
      { type: 'heading', text: 'Boden' },
      { type: 'step', text: 'Boden backen.' },
      { type: 'heading', text: 'Füllung' },
      { type: 'step', text: 'Füllung verteilen.' },
    ]);
  });

  test('buildRecipeFromAiResult ohne Überschrift wie bisher', () => {
    const recipe = buildRecipeFromAiResult({ title: 'Rührei', ingredients: ['4 Eier'], steps: ['Braten.'] });
    expect(recipe.ingredients).toEqual(['4 Eier']);
    expect(recipe.steps).toEqual(['Braten.']);
  });

  test('JSON-Datei: Überschrift als Objekt oder „###“, kein "[object Object]"', () => {
    const recipe = importFromJSON(JSON.stringify({
      title: 'Käsekuchen',
      ingredients: [{ type: 'heading', text: 'Boden' }, '200 g Mehl', '### Füllung', '500 g Quark'],
      steps: [{ type: 'step', text: 'Backen.' }],
    }));
    expect(recipe.ingredients).toEqual([
      { type: 'heading', text: 'Boden' },
      { type: 'ingredient', text: '200 g Mehl' },
      { type: 'heading', text: 'Füllung' },
      { type: 'ingredient', text: '500 g Quark' },
    ]);
    expect(recipe.steps).toEqual(['Backen.']);
  });

  test('JSON-Datei: nur Überschriften ohne Zutat reichen nicht', () => {
    expect(() => importFromJSON(JSON.stringify({
      title: 'Leer', ingredients: ['### Teig'], steps: ['Backen.'],
    }))).toThrow('mindestens eine Zutat');
  });

  test('Notion-Markdown: „### …“ und „…:“ im Abschnitt werden Überschriften', () => {
    const recipe = importFromNotionMarkdown([
      '# Zwetschgenkuchen',
      '## Zutaten',
      '### Für den Teig',
      '- 300 g Mehl',
      '- 1 Ei',
      'Für den Belag:',
      '- 1 kg Zwetschgen',
      '## Zubereitung',
      '### Teig',
      '1. Kneten.',
      '### Belag',
      '2. Belegen und backen.',
    ].join('\n'));
    expect(recipe.ingredients).toEqual([
      { type: 'heading', text: 'Für den Teig' },
      { type: 'ingredient', text: '300 g Mehl' },
      { type: 'ingredient', text: '1 Ei' },
      { type: 'heading', text: 'Für den Belag' },
      { type: 'ingredient', text: '1 kg Zwetschgen' },
    ]);
    expect(recipe.steps).toEqual([
      { type: 'heading', text: 'Teig' },
      { type: 'step', text: 'Kneten.' },
      { type: 'heading', text: 'Belag' },
      { type: 'step', text: 'Belegen und backen.' },
    ]);
  });

  test('Text-Fallback ohne KI (parseOcrText): Abschnitte bleiben eigene Einträge', () => {
    const parsed = parseOcrText([
      'Zwetschgenkuchen',
      'Zutaten:',
      'Für den Teig:',
      '300 g Mehl',
      'Zubereitung:',
      'Für den Teig:',
      'Mehl und Ei',
      'verkneten.',
      'Für den Belag:',
      'Zwetschgen verteilen.',
    ].join('\n'), 'de');
    const recipe = buildRecipeFromAiResult({ title: parsed.title, ingredients: parsed.ingredients, steps: parsed.steps });
    expect(recipe.ingredients[0]).toEqual({ type: 'heading', text: 'Für den Teig' });
    expect(recipe.steps).toEqual([
      { type: 'heading', text: 'Für den Teig' },
      { type: 'step', text: 'Mehl und Ei verkneten.' },
      { type: 'heading', text: 'Für den Belag' },
      { type: 'step', text: 'Zwetschgen verteilen.' },
    ]);
  });
});
