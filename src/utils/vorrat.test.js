import { ordneNachVorrat, GRUNDZUTATEN } from './vorrat';
import { sammleZutaten, rechneZeilen } from './einkaufsliste';
import { DEFAULT_CONVERSION_TABLE } from './customLists';
import vorratTexte from '../i18n/texte/vorrat';
import { TESTMENUE } from './__fixtures__/einkaufRezepte';

const zeile = (text, ...ingredientIDs) => ({ text, ingredientIDs });

describe('ordneNachVorrat', () => {
  test('eine Zeile gehört nur dann zum Vorrat, wenn alle ihre Zutaten dazugehören', () => {
    expect(ordneNachVorrat([
      zeile('Salz', 'salz'),
      zeile('102 g Zucker', 'zucker', 'zucker_braun'),
      zeile('3 Zwiebeln', 'zwiebel'),
      zeile('102 g Zucker', 'zucker', 'rohrzucker'),
      zeile('Pfeffer', 'pfeffer', null),
      zeile('Salz', null),
      zeile('Salz'),
    ], GRUNDZUTATEN)).toEqual(['da', 'da', 'kaufen', 'kaufen', 'kaufen', 'kaufen', 'kaufen']);
  });

  test('leerer Vorrat: alles bleibt auf der Liste', () => {
    expect(ordneNachVorrat([zeile('Salz', 'salz'), zeile('1 kg Mehl', 'weizenmehl')], [])).toEqual(['kaufen', 'kaufen']);
  });

  test.each([
    ['820 g Mehl', 'weizenmehl', 'gross'],
    ['500 g Mehl', 'weizenmehl', 'gross'],
    ['499 g Mehl', 'weizenmehl', 'da'],
    ['100 g Mehl', 'weizenmehl', 'da'],
    ['1 1/2 kg Zucker', 'zucker', 'gross'],
    ['0,5 kg Zucker', 'zucker', 'gross'],
    ['400-600 g Puderzucker', 'puderzucker', 'gross'],
    ['600 g Brauner Zucker', 'zucker_braun', 'gross'],
    ['Mehl', 'weizenmehl', 'da'],
    ['1000 ml Gemüsebrühe', 'gemuesebruehe', 'da'],
    ['500 g Honig', 'honig', 'da'],
  ])('500-g-Regel: %s', (text, id, erwartet) => {
    expect(ordneNachVorrat([zeile(text, id)], GRUNDZUTATEN)).toEqual([erwartet]);
  });

  test('500-g-Regel: Zeilen derselben Zutat zählen zusammen, andere nicht', () => {
    expect(ordneNachVorrat([
      zeile('300 g Mehl', 'weizenmehl'),
      zeile('250 g Mehl (Type 405)', 'weizenmehl'),
      zeile('300 g Zucker', 'zucker'),
      zeile('300 g Puderzucker', 'puderzucker'),
    ], GRUNDZUTATEN)).toEqual(['gross', 'gross', 'da', 'da']);
  });

  test('500-g-Regel: Was nicht zum Vorrat gehört, ist einfach zu kaufen', () => {
    expect(ordneNachVorrat([zeile('1 kg Mehl', 'weizenmehl')], ['salz'])).toEqual(['kaufen']);
  });
});

test('jede Grundzutat hat in jeder Sprache einen Namen', () => {
  Object.values(vorratTexte).forEach((texte) => {
    GRUNDZUTATEN.forEach((id) => expect(texte[`zutat_${id}`]).toEqual(expect.any(String)));
  });
});

// Abnahme des Vorhabens: „Testmenü mindestens acht Zeilen kürzer, und keine Zutat verschwindet still“
test('Testmenü: mindestens acht Zeilen kürzer, und jede Zeile steht an genau einem Ort', () => {
  const { zeilen } = rechneZeilen(TESTMENUE.flatMap((r) => sammleZutaten(r)), DEFAULT_CONVERSION_TABLE);
  const platz = ordneNachVorrat(zeilen, GRUNDZUTATEN);
  expect(platz).toHaveLength(zeilen.length);
  const da = zeilen.filter((_, i) => platz[i] === 'da').map((z) => z.text);
  expect(da).toEqual([
    '1000 ml Gemüsebrühe', 'Salz', 'Pfeffer', 'Muskat', '20 Pfefferkörner', '4 Lorbeerblätter', 'Pflanzenöl',
    '6 g Salz', 'Fleur de Sel', '92 g Zucker', 'Gemüsebrühe', 'Brauner Zucker',
  ]);
  expect(da.length).toBeGreaterThanOrEqual(8);
  expect(platz.filter((p) => p === 'gross')).toHaveLength(0);
  expect(zeilen.length - da.length).toBe(34);
});
