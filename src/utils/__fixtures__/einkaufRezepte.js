/**
 * Rezepte für die Tests der Einkaufsliste (Vorhaben Vorrat, docs/vorhaben/vorrat.md).
 *
 * TESTMENUE: das Testmenü des Vorhabens (Maronensuppe, Reh, Kartoffeln, Rotkohl, Crème brûlée) mit
 * Zutaten und IDs wie im Bestand.
 * SONDERFAELLE: alles, worin sich die vier Wege zur Liste unterscheiden oder worüber ein Umbau
 * stolpern kann (Verweise auf andere Rezepte, Wasser, Überschriften, Bereiche, Brüche, Mehrzahl mit
 * „n“, Einheiten ohne Umrechnung, Zeilen ohne ID, Zeilen als reiner Text, abgewählte Zutaten).
 */
const zutaten = (paare) => paare.map(([text, ingredientID]) => (
  ingredientID ? { type: 'ingredient', text, ingredientID } : { type: 'ingredient', text }
));

export const TESTMENUE = [
  {
    id: 'maronensuppe',
    title: 'Getrüffelte Maronensuppe',
    portionen: 4,
    ingredients: zutaten([
      ['600 g Maronen', 'marone'],
      ['2 Schalotten', 'schalotte'],
      ['1 Zehe Knoblauch', 'knoblauch'],
      ['25 g Butter', 'butter'],
      ['80 ml Weißwein', 'weisswein'],
      ['1000 ml Gemüsebrühe', 'gemuesebruehe'],
      ['200 g Sahne', 'sahne'],
      ['50 g Trüffelbutter', 'trueffelbutter'],
      ['Salz', 'salz'],
      ['Pfeffer', 'pfeffer'],
      ['Muskat', 'muskat'],
      ['Cayennepfeffer', 'cayennepfeffer'],
    ]),
  },
  {
    id: 'rehruecken',
    title: 'Rehrücken',
    portionen: 4,
    ingredients: zutaten([
      ['1,2 kg Rehrücken', 'rehruecken'],
      ['Rotwein, trocken', 'rotwein_trocken'],
      ['15 Wacholderbeeren, zerdrückt', 'wachholderbeere'],
      ['20 Pfefferkörner', 'pfeffer'],
      ['0,5 Teelöffel Thymian', 'thymian'],
      ['2 Gewürznelken', 'gewuerznelke'],
      ['2 Lorbeerblätter', 'lorbeerblatt'],
      ['2 Esslöffel Preiselbeeren aus dem Glas', 'preiselbeere'],
      ['1 Zimtstange', 'zimtstange'],
      ['5 cm Ingwerwurzel, in Scheiben geschnitten', 'ingwer'],
      ['2 Esslöffel Pflanzenöl', 'pflanzenoel'],
      ['75 g geräucherter Speck', 'speck'],
      ['50 g Butter', 'butter'],
      ['1 Becher Sahne (200 g)', 'sahne'],
      ['Salz', 'salz'],
      ['Pfeffer', 'pfeffer'],
    ]),
  },
  {
    id: 'faecherkartoffeln',
    title: 'Fächerkartoffeln mit Thymian-Knoblauch-Butter',
    portionen: 4,
    ingredients: zutaten([
      ['1 kg festkochende Kartoffeln', 'kartoffel'],
      ['60 g Butter', 'butter'],
      ['1 Esslöffel Rapsöl', 'rapsoel'],
      ['2 Knoblauchzehen', 'knoblauch'],
      ['5 Zweige Thymian', 'thymian'],
      ['1 Teelöffel Salz', 'salz'],
      ['0,5 Teelöffel Fleur de Sel', 'salz'],
      ['1 Bio-Zitrone', 'zitrone'],
      ['0,5 Bund Schnittlauch', 'schnittlauch'],
    ]),
  },
  {
    id: 'rotkohl',
    title: 'Kirsch-Rotkohl mit Vanille',
    portionen: 4,
    ingredients: zutaten([
      ['1 kleiner Rotkohl', 'rotkohl'],
      ['1 Gemüsezwiebel', 'gemuesezwiebel'],
      ['2 Lorbeerblätter', 'lorbeerblatt'],
      ['5 Wacholderbeeren', 'wachholderbeere'],
      ['1 Vanilleschote', 'vanilleschote'],
      ['250 ml Kirschsaft', 'kirschsaft'],
      ['150 ml Rotwein', 'rotwein_trocken'],
      ['1 Esslöffel Zucker', 'zucker'],
      ['Gänseschmalz', 'gaenseschmalz'],
      ['Agavendicksaft', 'agavendicksaft'],
      ['Gemüsebrühe', 'gemuesebruehe'],
      ['Salz', 'salz'],
      ['Pfeffer', 'pfeffer'],
    ]),
  },
  {
    id: 'cremebrulee',
    title: 'Crème brûlée',
    portionen: 4,
    ingredients: zutaten([
      ['800 ml Schlagsahne', 'sahne'],
      ['80 g Zucker', 'zucker'],
      ['1 Vanilleschote', 'vanilleschote'],
      ['8 Eigelb', 'eigelb'],
      ['Brauner Zucker', 'zucker_braun'],
    ]),
  },
];

export const GRUNDTEIG = {
  id: 'grundteig',
  title: 'Grundteig',
  portionen: 8,
  ingredients: [
    { type: 'heading', text: 'Vorteig' },
    ...zutaten([
      ['500 g Mehl', 'weizenmehl'],
      ['300 ml Wasser', 'wasser'],
      ['10 g Salz', 'salz'],
      ['1 #recipe:gewuerzoel:Gewürzöl'],
      ['1 Würfel Hefe', 'hefe'],
    ]),
  ],
};

export const SONDERFAELLE = {
  id: 'sonderfaelle',
  title: 'Sonderfälle',
  portionen: 4,
  ingredients: [
    { type: 'heading', text: 'Für den Belag' },
    ...zutaten([
      ['1 Zwiebel', 'zwiebel'],
      ['2 Zwiebeln', 'zwiebel'],
      ['2 kleine Zwiebeln', 'zwiebel'],
      ['2-3 EL Zucker', 'zucker'],
      ['1/2 TL Salz', 'salz'],
      ['1 TL Salz', 'salz'],
      ['1 1/2 l Milch', 'milch'],
      ['2 EL Milch', 'milch'],
      ['4 cl Rum', 'rum'],
      ['1 Prise Muskat', 'muskat'],
      ['Wasser', 'wasser'],
      ['100 ml lauwarmes Wasser', 'wasser'],
      ['3 Teile #recipe:grundteig:Grundteig'],
      ['Gewürze (nach Wahl)'],
      ['1 Msp. Backpulver', 'backpulver'],
    ]),
    '100 g Mehl',
    'Salz',
    { type: 'ingredient', text: '1 Dose Tomaten', ingredientID: 'tomate', includedInCalculation: false },
  ],
};

/** Verweis auf ein Rezept, das es nicht (mehr) gibt */
export const VERWEIS_INS_LEERE = {
  id: 'verweis-ins-leere',
  title: 'Verweis ins Leere',
  portionen: 2,
  ingredients: zutaten([
    ['1 #recipe:geloescht:Gelöschtes Rezept'],
    ['3 Tomaten', 'tomate'],
    ['1 Tomate', 'tomate'],
  ]),
};
