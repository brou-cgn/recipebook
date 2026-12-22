/** Testmenüs mit bekanntem Ergebnis (Paket 7). Texte gekürzt und in eigenen Worten. */
import { ab, gericht, uhr } from './profil';

export const maronensuppe = [
  ab('s1', 'Schalotten und Knoblauch hacken', 8, 'hand', [], 120),
  ab('s2', 'Andünsten, Maronen dazu, ablöschen', 7, 'hand+herd', ['s1'], 0),
  ab('s3', 'Mit Brühe aufkochen', 10, 'herd', ['s2'], 30),
  ab('s4', 'Pürieren, Sahne und Trüffelbutter', 8, 'hand', ['s3'], 180, { empfindlich: ['sahne'] }),
  ab('s5', 'Erwärmen und anrichten', 6, 'hand+herd', ['s4'], 2),
];

export const rehruecken = [
  ab('r1', 'Enthäuten und in die Marinade legen', 25, 'hand', [], 1440),
  ab('r2', 'Marinieren, mindestens über Nacht', 720, 'kalt', ['r1'], 720),
  ab('r3', 'Speck ausbraten, Reh würzen', 15, 'hand+herd', ['r2'], 5),
  ab('r4', 'Reh braten, ab und zu begießen', 38, 'ofen200', ['r3'], 0, { betreuung: 'ab_und_zu' }),
  ab('r5', 'Reh im ausgeschalteten Ofen ruhen lassen', 14, 'ofenaus', ['r4'], 3),
  ab('r6', 'Sauce einkochen', 12, 'hand+herd', ['r4'], 10),
];

export const faecherkartoffeln = [
  ab('k1', 'Kartoffeln einschneiden', 20, 'hand', [], 30),
  ab('k2', 'Würzbutter schmelzen', 10, 'hand+herd', [], 90),
  ab('k3', 'Kartoffeln backen', 25, 'ofen200', ['k1', 'k2'], 0),
  ab('k4', 'Butter nachstreichen', 3, 'hand', ['k3'], 0),
  ab('k5', 'Kartoffeln fertig backen', 28, 'ofen200', ['k4'], 5),
  ab('k6', 'Schnittlauch und Zitrone', 5, 'hand', [], 180),
  ab('k7', 'Anrichten', 2, 'hand', ['k5', 'k6'], 1),
];

export const rotkohl = [
  ab('b1', 'Rotkohl hobeln, Zwiebel würfeln', 15, 'hand', [], 60),
  ab('b2', 'Karamellisieren und ansetzen', 12, 'hand+herd', ['b1'], 0),
  ab('b3', 'Köcheln', 60, 'herd', ['b2'], 1440, { vorab: true, betreuung: 'ab_und_zu' }),
  ab('b4', 'Erhitzen und abschmecken', 5, 'hand+herd', ['b3'], 20),
];

export const cremeBrulee = [
  ab('c1', 'Vanillesahne kochen, Eigelb einrühren', 15, 'hand+herd', [], 15, { empfindlich: ['sahne'] }),
  ab('c2', 'Förmchen ins Wasserbad', 8, 'hand', ['c1'], 5, { empfindlich: ['sahne'] }),
  ab('c3', 'Im Ofen stocken lassen', 45, 'ofen150', ['c2'], 30, { empfindlich: ['sahne'] }),
  ab('c4', 'Kalt stellen, mindestens 4 Stunden', 240, 'kalt', ['c3'], 1200, { empfindlich: ['sahne'], vorab: true }),
  ab('c5', 'Zuckern und abflämmen', 10, 'hand', ['c4'], 5),
];

/** Fünf Gerichte in drei Gängen; geht nur auf, wenn das Reh in Folie ruht. */
export const wildmenue = (portionen = 4) => [
  { id: 'vorspeise', art: 'vorspeise', beginn: uhr('19:30'), gerichte: [gericht('maronensuppe', maronensuppe, portionen)] },
  {
    id: 'hauptgang',
    art: 'hauptgang',
    beginn: uhr('20:15'),
    gerichte: [gericht('rehruecken', rehruecken, portionen), gericht('faecherkartoffeln', faecherkartoffeln, portionen), gericht('rotkohl', rotkohl, portionen)],
  },
  { id: 'dessert', art: 'dessert', beginn: uhr('21:15'), gerichte: [gericht('creme-brulee', cremeBrulee, portionen)] },
];

// --- Festmenü für 12 bis 16 Gäste. Zeiten aus den Rezepten, wo sie eine nennen, sonst geschätzt (kein bestätigter
// Ablauf). Der Lachs gart auf dem Grill im Freien, der Ofen bleibt für die Kartoffeln. ---
const rotebeteSuppe = [
  ab('s1', 'Rote Bete und Zwiebel schneiden', 12, 'hand', [], 60),
  ab('s2', 'Andünsten und ablöschen', 7, 'hand+herd', ['s1'], 0),
  ab('s3', 'Weich garen', 20, 'herd', ['s2'], 60, { vorab: true }),
  ab('s4', 'Pürieren, Sahne dazu', 5, 'hand', ['s3'], 60, { vorab: true, empfindlich: ['sahne'] }),
  ab('s5', 'Parmesan aufs Blech', 6, 'hand', [], 60),
  ab('s6', 'Parmesanchips backen', 7, 'umluft140', ['s5'], 2),
  ab('s7', 'Chips ablösen', 2, 'hand', ['s6'], 240),
  ab('s8', 'Erwärmen, einfüllen, Tatar anlegen', 8, 'hand+herd', ['s4', 's7'], 3, { rezepte: ['tatar'], empfindlich: ['hackfleisch', 'sahne'] }),
];
const lachsVomGrill = [
  ab('l1', 'Butter würfeln, Gemüse vierteln', 6, 'hand', [], 240),
  ab('l2', 'Sud köcheln und einkochen', 20, 'herd', ['l1'], 120, { betreuung: 'ab_und_zu', empfindlich: ['fisch'] }),
  ab('l3', 'Lachs portionieren und salzen', 8, 'hand', [], 30, { empfindlich: ['fisch'] }),
  ab('l5', 'Lachs direkt grillen', 4, 'hand+grill', ['l3'], 0, { empfindlich: ['fisch'] }),
  ab('l6', 'Lachs indirekt garen', 10, 'grill', ['l5'], 2, { empfindlich: ['fisch'] }),
  ab('l7', 'Sauce aufschlagen', 6, 'hand+herd', ['l2'], 5, { empfindlich: ['sahne', 'fisch'] }),
  ab('l8', 'Anrichten', 3, 'hand', ['l6', 'l7'], 2, { empfindlich: ['sahne', 'fisch'] }),
];
const fondantKartoffeln = [
  ab('f1', 'Kartoffeln rund schneiden', 12, 'hand', [], 60),
  ab('f2', 'Von beiden Seiten anbraten', 14, 'hand+herd', ['f1'], 0),
  ab('f3', 'Butter, Kräuter und Brühe dazu', 4, 'hand+herd', ['f2'], 0),
  ab('f4', 'Zugedeckt köcheln', 28, 'herd', ['f3'], 10),
  ab('f5', 'Anrichten', 2, 'hand', ['f4'], 2),
];
const feldsalat = [
  ab('w1', 'Salat putzen, Orangen filetieren', 14, 'hand', [], 90),
  ab('w2', 'Dressing rühren', 3, 'hand', [], 240, { vorab: true }),
  ab('w3', 'Anrichten', 4, 'hand', ['w1', 'w2'], 5),
];
const orangencreme = [
  ab('d1', 'Lebkuchen hacken', 4, 'hand', [], 1440),
  ab('d2', 'Orangensirup einkochen', 8, 'hand+herd', [], 0),
  ab('d3', 'Sirup abkühlen', 30, 'ruht', ['d2'], 240),
  ab('d4', 'Creme aufschlagen', 9, 'hand', ['d3'], 10, { empfindlich: ['sahne'], vorab: true }),
  ab('d5', 'Schichten', 6, 'hand', ['d1', 'd4'], 60, { empfindlich: ['sahne'], vorab: true, rezepte: ['karamell'] }),
];
const cocktail = [
  ab('c1', 'Gläser kühlen', 5, 'kalt', [], 240),
  ab('c2', 'Limetten pressen', 2, 'hand', [], 60),
  ab('c3', 'Shaken und eingießen', 3, 'hand', ['c1', 'c2'], 0, { rezepte: ['sirup'] }),
];
const fuer = (id, abschnitte, portionenBasis, portionen) => ({ id, abschnitte, portionenBasis, portionen });

/** Sieben Gerichte, 38 Abschnitte. Allein nicht zu schaffen, zu zweit nur mit weniger Beilagen oder später. */
export const festmenue = ({ hauptgang = '20:30', dessert = '21:45', ohne = [] } = {}) => [
  { id: 'aperitif', art: 'aperitif', beginn: uhr('18:30'), gerichte: [fuer('cocktail', cocktail, 1, 12)] },
  { id: 'vorspeise', art: 'vorspeise', beginn: uhr('19:15'), gerichte: [fuer('suppe', rotebeteSuppe, 6, 12)] },
  {
    id: 'hauptgang',
    art: 'hauptgang',
    beginn: uhr(hauptgang),
    gerichte: [
      fuer('lachs', lachsVomGrill, 4, 16),
      fuer('faecherkartoffeln', faecherkartoffeln, 6, 15),
      fuer('fondantkartoffeln', fondantKartoffeln, 4, 12),
      fuer('feldsalat', feldsalat, 4, 16),
    ].filter(({ id }) => !ohne.includes(id)),
  },
  { id: 'dessert', art: 'dessert', beginn: uhr(dessert), gerichte: [fuer('orangencreme', orangencreme, 4, 12)] },
];

// --- Pizza-Abend. Der Pizzaofen fasst eine Pizza. ---
const backen = (id, nach, wartet) => ab(id, 'Backen und drehen', 2, 'hand+pizzaofen', [nach], wartet);
const formen = (id, nach) => ab(id, 'Teig formen und belegen', 5, 'hand', [nach], 3, { rezepte: ['pizzateig', 'pizzasauce'] });
const PIZZEN = {
  salame: [ab('p1', 'Belag vorbereiten', 3, 'hand', [], 60), formen('p2', 'p1'), backen('p3', 'p2', 1)],
  burrata: [
    ab('p1', 'Pistazien und Avocado vorbereiten', 5, 'hand', [], 30), formen('p2', 'p1'), backen('p3', 'p2', 0),
    ab('p4', 'Mit Burrata belegen', 1, 'hand', ['p3'], 1),
  ],
  formaggi: [
    ab('p1', 'Käse zerteilen und reiben', 5, 'hand', [], 0), ab('p2', 'Mozzarella abtropfen', 30, 'ruht', ['p1'], 60),
    formen('p3', 'p2'), backen('p4', 'p3', 0), ab('p5', 'Parmesan und Öl darüber', 1, 'hand', ['p4'], 1),
  ],
};

/** Die verlinkten Rezepte dazu, für `verlinkt`. Zeiten nach den Rezepten, wo sie eine nennen (kein bestätigter Ablauf). */
export const pizzateig = [
  ab('t1', 'Teig kneten', 15, 'hand', [], 10),
  ab('t2', 'Bei Raumtemperatur ruhen', 60, 'ruht', ['t1'], 60),
  ab('t3', 'Im Kühlschrank reifen', 1200, 'kalt', ['t2'], 240, { vorab: true }),
  ab('t4', 'Kugeln formen', 10, 'hand', ['t3'], 10),
  ab('t5', 'Kugeln gehen lassen', 90, 'ruht', ['t4'], 90),
];
export const pizzasauce = [
  ab('s1', 'Zwiebel dünsten, Tomaten dazu', 12, 'hand+herd', [], 0),
  ab('s2', 'Sauce köcheln', 90, 'herd', ['s1'], 120, { vorab: true, betreuung: 'ab_und_zu' }),
];
export const gluehweinsirup = [
  ab('g1', 'Sirup einkochen', 15, 'hand+herd', [], 0),
  ab('g2', 'Abkühlen', 60, 'kalt', ['g1'], 1440, { vorab: true }),
];
export const festRezepte = () => [
  gericht('tatar', [ab('a', 'Fein schneiden und abschmecken', 20, 'hand', [], 30, { empfindlich: ['hackfleisch'] })]),
  gericht('karamell', [ab('a', 'Karamell kochen', 20, 'hand+herd', [], 300)]),
  gericht('sirup', gluehweinsirup),
];
export const pizzaRezepte = () => [gericht('pizzateig', pizzateig), gericht('pizzasauce', pizzasauce), gericht('sirup', gluehweinsirup)];

/** Drei Pizzen, je zweimal. Mit `runden` kommt alle 15 Minuten eine Sorte, und niemand muss am Tisch sitzen bleiben. */
export const pizzaabend = ({ runden = false } = {}) => {
  const sorten = Object.entries(PIZZEN).map(([id, abschnitte]) => fuer(id, abschnitte, 1, 2));
  return [
    { id: 'aperitif', art: 'aperitif', beginn: uhr('18:30'), gerichte: [fuer('cocktail', cocktail, 1, 1)] },
    ...(runden
      ? sorten.map((sorte, i) => ({ id: `runde${i + 1}`, art: 'hauptgang', tischMinuten: 0, beginn: uhr('19:15') + 15 * i, gerichte: [sorte] }))
      : [{ id: 'hauptgang', art: 'hauptgang', beginn: uhr('19:15'), gerichte: sorten }]),
  ];
};
