/**
 * Ausgedachte, aber plausible Menüs für den Massentest: gleiche Nummer, gleiches Menü. Zusammengewürfelt werden
 * Gerichte, Uhrzeiten, Portionen, Dauer (±15 %) und Regeln. Viele davon sind mit Absicht nicht lösbar.
 */
import { ab, gericht, uhr } from './profil';
import { cremeBrulee, faecherkartoffeln, maronensuppe, rehruecken, rotkohl } from './testmenues';

const VORSPEISEN = {
  maronensuppe,
  feldsalat: [ab('a', 'Salat putzen', 12, 'hand', [], 60), ab('b', 'Speck auslassen', 10, 'hand+herd', [], 30), ab('c', 'Anrichten', 5, 'hand', ['a', 'b'], 2)],
  ziegenkaese: [ab('a', 'Vorbereiten', 10, 'hand', [], 60), ab('b', 'Überbacken', 8, 'grill240', ['a'], 0), ab('c', 'Anrichten', 4, 'hand', ['b'], 2)],
  lachstatar: [
    ab('a', 'Lachs würfeln', 20, 'hand', [], 0, { empfindlich: ['fisch'] }),
    ab('b', 'Durchziehen', 60, 'kalt', ['a'], 240, { empfindlich: ['fisch'], vorab: true }),
    ab('c', 'Anrichten', 6, 'hand', ['b'], 5, { empfindlich: ['fisch'] }),
  ],
  quiche: [
    ab('a', 'Teig kneten', 15, 'hand', [], 0),
    ab('b', 'Teig kühlen', 45, 'kalt', ['a'], 600),
    ab('c', 'Füllen', 15, 'hand+herd', ['b'], 30, { empfindlich: ['sahne'] }),
    ab('d', 'Backen', 40, 'umluft180', ['c'], 25),
    ab('e', 'Schneiden', 3, 'hand', ['d'], 5),
  ],
};
const HAUPTGERICHTE = {
  rehruecken,
  ente: [
    ab('a', 'Ente füllen', 25, 'hand', [], 60, { empfindlich: ['gefluegel'] }),
    ab('b', 'Braten', 150, 'ofen160', ['a'], 10, { betreuung: 'ab_und_zu' }),
    ab('c', 'Knusprig braten', 15, 'ofen220', ['b'], 10),
    ab('d', 'Sauce', 15, 'hand+herd', ['b'], 20),
    ab('e', 'Tranchieren', 5, 'hand', ['c', 'd'], 3),
  ],
  lachs: [ab('a', 'Würzen', 10, 'hand', [], 30, { empfindlich: ['fisch'] }), ab('b', 'Garen', 18, 'umluft180', ['a'], 3), ab('c', 'Anrichten', 3, 'hand', ['b'], 2)],
  risotto: [ab('a', 'Schneiden', 10, 'hand', [], 60), ab('b', 'Rühren', 25, 'hand+herd', ['a'], 2)],
  schmorbraten: [ab('a', 'Anbraten', 25, 'hand+herd', [], 5), ab('b', 'Schmoren', 180, 'ofen150', ['a'], 60, { vorab: true }), ab('c', 'Sauce', 12, 'hand+herd', ['b'], 15)],
  steak: [ab('a', 'Anbraten', 10, 'hand+herd', [], 3), ab('b', 'Nachgaren', 20, 'ofen120', ['a'], 3), ab('c', 'Ruhen', 5, 'ruht', ['b'], 2), ab('d', 'Aufschneiden', 3, 'hand', ['c'], 2)],
  curry: [ab('a', 'Schneiden', 20, 'hand', [], 90), ab('b', 'Anbraten', 10, 'hand+herd', ['a'], 0), ab('c', 'Köcheln', 25, 'herd', ['b'], 60, { vorab: true }), ab('d', 'Abschmecken', 3, 'hand', ['c'], 3)],
  roastbeef: [ab('a', 'Anbraten', 12, 'hand+herd', [], 5), ab('b', 'Braten', 60, 'ofen80', ['a'], 0), ab('c', 'Im ausgeschalteten Ofen ruhen', 15, 'ofenaus', ['b'], 5), ab('d', 'Aufschneiden', 5, 'hand', ['c'], 3)],
  spiesse: [ab('a', 'Spieße stecken', 20, 'hand', [], 60, { empfindlich: ['hackfleisch'] }), ab('b', 'Grillen', 12, 'hand+grill', ['a'], 3), ab('c', 'Anrichten', 3, 'hand', ['b'], 2)],
  forelle: [ab('a', 'Füllen', 10, 'hand', [], 30, { empfindlich: ['fisch'] }), ab('b', 'Indirekt grillen', 25, 'grill', ['a'], 3), ab('c', 'Filetieren', 5, 'hand', ['b'], 2)],
  pizza: [ab('a', 'Belag schneiden', 10, 'hand', [], 60), ab('b', 'Formen und belegen', 5, 'hand', ['a'], 3), ab('c', 'Backen und drehen', 2, 'hand+pizzaofen', ['b'], 1)],
};
const BEILAGEN = {
  faecherkartoffeln,
  rotkohl,
  gratin: [ab('a', 'Hobeln und schichten', 20, 'hand', [], 20, { empfindlich: ['sahne'] }), ab('b', 'Backen', 55, 'ofen180', ['a'], 15)],
  pueree: [ab('a', 'Schälen', 12, 'hand', [], 120), ab('b', 'Kochen', 20, 'herd', ['a'], 3, { griffEnde: 'abseihen' }), ab('c', 'Stampfen', 8, 'hand+herd', ['b'], 15)],
  ofengemuese: [ab('a', 'Schneiden', 15, 'hand', [], 60), ab('b', 'Backen', 35, 'umluft200', ['a'], 8)],
  bohnen: [ab('a', 'Putzen', 8, 'hand', [], 120), ab('b', 'Kochen', 8, 'herd', ['a'], 60, { griffEnde: 'abseihen' }), ab('c', 'Schwenken', 4, 'hand+herd', ['b'], 3)],
  kloesse: [ab('a', 'Formen', 25, 'hand', [], 30, { empfindlich: ['ei'] }), ab('b', 'Ziehen lassen', 20, 'herd', ['a'], 8)],
  salat: [ab('a', 'Putzen', 12, 'hand', [], 60), ab('b', 'Anmachen', 3, 'hand', ['a'], 3)],
  grillgemuese: [ab('a', 'Schneiden', 12, 'hand', [], 60), ab('b', 'Grillen', 15, 'grill', ['a'], 10)],
  maiskolben: [ab('a', 'Einlegen', 5, 'hand', [], 120), ab('b', 'Grillen', 25, 'grill', ['a'], 5, { betreuung: 'ab_und_zu' }), ab('c', 'Buttern', 2, 'hand', ['b'], 5)],
  fladenbrot: [ab('a', 'Formen', 8, 'hand', [], 20), ab('b', 'Backen', 6, 'pizzaofen', ['a'], 10)],
};
const DESSERTS = {
  cremeBrulee,
  mousse: [ab('a', 'Aufschlagen', 20, 'hand+herd', [], 0, { empfindlich: ['ei', 'sahne'] }), ab('b', 'Fest werden', 240, 'kalt', ['a'], 1200, { empfindlich: ['ei', 'sahne'] }), ab('c', 'Anrichten', 5, 'hand', ['b'], 5)],
  fondant: [ab('a', 'Teig rühren', 15, 'hand+herd', [], 60), ab('b', 'Backen', 12, 'ofen200', ['a'], 2), ab('c', 'Stürzen', 3, 'hand', ['b'], 1)],
  crumble: [ab('a', 'Streusel kneten', 15, 'hand', [], 60, { vorab: true }), ab('b', 'Backen', 35, 'ofen180', ['a'], 20), ab('c', 'Anrichten', 3, 'hand', ['b'], 3)],
  pfirsiche: [ab('a', 'Halbieren', 6, 'hand', [], 60), ab('b', 'Grillen', 8, 'grill', ['a'], 5), ab('c', 'Anrichten', 4, 'hand', ['b'], 3)],
  karamell: [ab('a', 'Karamell kochen', 8, 'herd', [], 2, { betreuung: 'dauernd' }), ab('b', 'Mit Sahne aufgießen', 6, 'hand+herd', ['a'], 120, { vorab: true }), ab('c', 'Anrichten', 5, 'hand', ['b'], 5)],
  tarte: [
    ab('a', 'Teig kneten', 20, 'hand', [], 0),
    ab('b', 'Kühlen', 60, 'kalt', ['a'], 600),
    ab('c', 'Belegen', 20, 'hand', ['b'], 10),
    ab('d', 'Backen', 40, 'ofen175', ['c'], 120),
    ab('e', 'Schneiden', 3, 'hand', ['d'], 5),
  ],
};

/** Wiederholbarer Zufall (mulberry32) */
function zufall(start) {
  let zahl = start >>> 0;
  return () => {
    zahl = (zahl + 0x6d2b79f5) >>> 0;
    let t = zahl;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** @returns {{gaenge: Array, fruehestens?: number, regeln: object}} Eingabe für planeAblauf */
export function zufallsmenue(nummer) {
  const r = zufall(nummer * 7919);
  const eins = (liste) => liste[Math.floor(r() * liste.length)];
  const portionen = eins([4, 4, 2, 6, 7]);
  const waehle = (vorrat, zahl) => {
    const namen = new Set();
    for (let i = 0; i < zahl; i++) namen.add(eins(Object.keys(vorrat)));
    return [...namen].map((name) => gericht(name, vorrat[name].map((x) => ({ ...x, minuten: Math.max(1, Math.round(x.minuten * (0.85 + r() * 0.3))) })), portionen));
  };
  const vorspeise = uhr('19:00') + eins([0, 30]);
  const hauptgang = vorspeise + eins([30, 45, 60]);
  const dessert = hauptgang + eins([45, 60, 75]);
  return {
    gaenge: [
      { id: 'vorspeise', art: 'vorspeise', beginn: vorspeise, gerichte: waehle(VORSPEISEN, 1) },
      { id: 'hauptgang', art: 'hauptgang', beginn: hauptgang, gerichte: [...waehle(HAUPTGERICHTE, 1), ...waehle(BEILAGEN, r() < 0.6 ? 2 : 1)] },
      { id: 'dessert', art: 'dessert', beginn: dessert, gerichte: waehle(DESSERTS, 1) },
    ],
    fruehestens: r() < 0.25 ? uhr('10:00') : undefined,
    regeln: { personen: eins([1, 1, 1, 2]), herdplatten: eins([4, 4, 2]), ofenEbenen: eins([2, 2, 1]), grillPlaetze: eins([2, 2, 1]), pizzaofenPlaetze: eins([1, 1, 2]) },
  };
}
