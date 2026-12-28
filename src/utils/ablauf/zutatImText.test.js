/** Welche Zutaten nennt ein Rezepttext? */
import { gleicheZutat, meintAlle, oftMehrfach, sucheZutaten } from './zutatImText';

const ZUTATEN = [
  '200 g Weizenmehl', '2 Knoblauchzehen', '3 EL Olivenöl zum Braten', '1 Bund glatte Petersilie, fein gehackt', '50 g Butter', '2 EL Butterschmalz', '4 Eier', 'Salz und Pfeffer',
  '1 kg Rehrücken', '250 ml Schlagsahne', '200 g Garnelen (TK)', '500 g Äpfel', 'Saft von 1 Zitrone', '100 g getrocknete Tomaten aus dem Glas', '80 g Zucker', '4 EL brauner Zucker', '2 cups flour',
];
const suche = sucheZutaten(ZUTATEN);
const nennt = (text) => [...suche(text).keys()].sort((a, b) => a - b).map((nr) => ZUTATEN[nr]);

describe('sucheZutaten', () => {
  it.each([
    ['Das Mehl mit den Eiern verrühren.', ['200 g Weizenmehl', '4 Eier']],
    ['Knoblauch hacken und in Öl anbraten.', ['2 Knoblauchzehen', '3 EL Olivenöl zum Braten']],
    ['Den Apfel mit Zitronensaft beträufeln.', ['500 g Äpfel', 'Saft von 1 Zitrone']],
    ['Das Reh trocken tupfen.', ['1 kg Rehrücken']],
    ['Eigelb und Sahne verquirlen.', ['4 Eier', '250 ml Schlagsahne']],
    ['Sift the flour.', ['2 cups flour']],
  ])('%s', (text, zutaten) => {
    expect(nennt(text)).toEqual(zutaten);
  });

  it('salzen, würzen und abschmecken heißt Salz und Pfeffer', () => {
    for (const text of ['Leicht salzen.', 'Das Fleisch würzen.', 'Zum Schluss abschmecken.']) expect(nennt(text)).toEqual(['Salz und Pfeffer']);
  });

  it('nimmt die ähnlichste Zeile: Butterschmalz ist nicht die Butter, brauner Zucker nicht der weiße', () => {
    expect(nennt('Im Butterschmalz anbraten')).toEqual(['2 EL Butterschmalz']);
    expect(nennt('Die Butter schmelzen')).toEqual(['50 g Butter']);
    expect(nennt('Mit dem braunen Zucker bestreuen')).toEqual(['4 EL brauner Zucker']);
    // Ohne nähere Angabe kann es jeder von beiden sein
    expect([...suche('Zucker zugeben').values()]).toEqual([{ uebrig: false, sicher: false }, { uebrig: false, sicher: false }]);
    expect([...suche('Mit dem braunen Zucker bestreuen').values()]).toEqual([{ uebrig: false, sicher: true }]);
  });

  it('merkt, wenn vom Rest die Rede ist', () => {
    const treffer = suche('Die Petersilie zugeben und mit der restlichen Butter bestreichen.');
    expect(treffer.get(ZUTATEN.indexOf('50 g Butter')).uebrig).toBe(true);
    expect(treffer.get(ZUTATEN.indexOf('1 Bund glatte Petersilie, fein gehackt')).uebrig).toBe(false);
  });

  it('hält gewöhnliche Wörter nicht für Zutaten', () => {
    expect(nennt('Alles gar kochen, in Scheiben schneiden und auf dem Teller anrichten.')).toEqual([]);
    expect(nennt('Im Glas servieren.')).toEqual([]);
    expect(suche(undefined).size).toBe(0);
    expect(sucheZutaten([])('Mehl sieben').size).toBe(0);
  });
});

it('meintAlle: Der Schritt nimmt, was er nicht nennt', () => {
  expect(['Alle Zutaten verrühren', 'die restlichen Zutaten zugeben', 'alle trockenen Zutaten mischen', 'Mix all the ingredients'].map(meintAlle)).toEqual([true, true, true, true]);
  expect(['Die Zutaten abwiegen', 'Alles mischen', null].map(meintAlle)).toEqual([false, false, false]);
});

it('oftMehrfach: Davon bleibt oft etwas übrig', () => {
  expect(ZUTATEN.filter(oftMehrfach)).toEqual(ZUTATEN.filter((x) => !/Rehrücken|Garnelen|Äpfel|Tomaten/.test(x)));
});

it('gleicheZutat: dieselbe in zwei Zeilen', () => {
  expect(gleicheZutat('50 g Butter', '20 g Butter für die Form')).toBe(true);
  expect(gleicheZutat('1 rote Zwiebel', '3 Zwiebeln')).toBe(true);
  expect(gleicheZutat('50 g Butter', '2 EL Butterschmalz')).toBe(false);
});
