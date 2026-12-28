/**
 * Speisekategorien aus Importen (Tech-Check P67): was auf die Liste passt, was entfällt, und dass App und Server
 * dasselbe tun.
 */
import { findeSpeisekategorien } from './speisekategorie';

const { findeSpeisekategorien: aufDemServer } = require('../../functions/shared/speisekategorie');

// Liste aus den Einstellungen, Stand 28.12.2026
const LISTE = [
  'Appetizer', 'Vorspeisen', 'Salate', 'Suppen & Eintöpfe', 'Hauptspeisen', 'Pizzen', 'Grillrezepte', 'Desserts', 'Drinks',
  'Beilagen & Grundrezepte', 'Gebäcke & Teige', 'Dips & Saucen', 'Kuchen & Torten', 'Baby- & Kleinkindküche',
];

const FAELLE = [
  // Die Werte, die im Dezember 2026 an 16 Rezepten standen
  ['Dessert', ['Desserts']],
  ['Hauptgericht', ['Hauptspeisen']],
  ['Beilage', ['Beilagen & Grundrezepte']],
  ['Vorspeise', ['Vorspeisen']],
  ['Beverage', ['Drinks']],
  ['Side Dish', ['Beilagen & Grundrezepte']],
  ['Snack', []],
  // Genau wie in der Liste, auch mit „&“
  ...LISTE.map((name) => [name, [name]]),
  ['suppen & eintöpfe', ['Suppen & Eintöpfe']],
  // Einzahl, Mehrzahl, andere Wörter, andere Sprache
  ['Suppe', ['Suppen & Eintöpfe']],
  ['Eintopf', ['Suppen & Eintöpfe']],
  ['Pizza', ['Pizzen']],
  ['Kuchen', ['Kuchen & Torten']],
  ['Gebäck', ['Gebäcke & Teige']],
  ['Soße', ['Dips & Saucen']],
  ['Süßspeisen', ['Desserts']],
  ['Nachtisch', ['Desserts']],
  ['Getränke', ['Drinks']],
  ['Main Courses', ['Hauptspeisen']],
  ['Soup', ['Suppen & Eintöpfe']],
  // Mehrere auf einmal, ohne Dubletten
  ['Vorspeise, Salat', ['Vorspeisen', 'Salate']],
  ['Hauptgericht und Beilage', ['Hauptspeisen', 'Beilagen & Grundrezepte']],
  [['Dessert', 'Kuchen & Torten', 'Desserts'], ['Desserts', 'Kuchen & Torten']],
  // Nichts Brauchbares
  ['Frühstück', []],
  ['constructor', []],
  ['  ', []],
  ['', []],
  [null, []],
  [undefined, []],
  [[], []],
];

test.each(FAELLE)('%j wird zu %j', (roh, erwartet) => {
  expect(findeSpeisekategorien(roh, LISTE)).toEqual(erwartet);
  expect(aufDemServer(roh, LISTE)).toEqual(erwartet);
});

test('passt ein Wort zu zwei Kategorien, entfällt es', () => {
  expect(findeSpeisekategorien('Salat', ['Salate & Bowls', 'Salate & Rohkost'])).toEqual([]);
  expect(aufDemServer('Salat', ['Salate & Bowls', 'Salate & Rohkost'])).toEqual([]);
});

test('eine Liste mit anderen Namen für dasselbe', () => {
  expect(findeSpeisekategorien(['Dessert', 'Drink'], ['Nachspeisen', 'Getränke'])).toEqual(['Nachspeisen', 'Getränke']);
});
