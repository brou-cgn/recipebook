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
