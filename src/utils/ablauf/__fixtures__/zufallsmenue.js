/**
 * Ausgedachte, aber plausible Menüs für den Massentest: gleiche Nummer, gleiches Menü. Zusammengewürfelt werden
 * Gerichte, Uhrzeiten, Portionen, Dauer (±15 %) und Regeln. Viele davon sind mit Absicht nicht lösbar.
 */
import { minutenFuerPortionen } from '../../ablaufprofil/schema';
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

// Verlinkte Rezepte für `mitVerlinkten`. Alle außer `boden` lassen sich in ein Gericht einbauen, ohne dass sich eine
// Regel ändert (`eingebaut`): kein Ofen, das Ergebnis kommt aus dem Kühlschrank. `fond` steckt seinerseits in `jus`.
const VERLINKT = {
  fond: [ab('a', 'Ansetzen', 15, 'hand+herd', [], 5), ab('b', 'Köcheln', 120, 'herd', ['a'], 30), ab('c', 'Abkühlen', 60, 'kalt', ['b'], 600, { vorab: true })],
  jus: [ab('a', 'Einkochen', 25, 'hand+herd', [], 5, { rezepte: ['fond'] }), ab('b', 'Kalt stellen', 30, 'kalt', ['a'], 300, { vorab: true })],
  teig: [ab('a', 'Kneten', 15, 'hand', [], 5), ab('b', 'Reifen', 720, 'kalt', ['a'], 240)],
  boden: [ab('a', 'Rühren', 10, 'hand', [], 20), ab('b', 'Backen', 20, 'ofen180', ['a'], 120, { vorab: true })],
  pesto: [ab('a', 'Mixen', 10, 'hand', [], 5), ab('b', 'Durchziehen', 20, 'kalt', ['a'], 480, { vorab: true })],
};

/** Wiederholbarer Zufall (mulberry32) */
export function zufall(start) {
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

/**
 * Dasselbe Menü mit verlinkten Rezepten: Ein Drittel der Abschnitte mit Händen braucht eins, und manches wird am
 * Vortag gekocht.
 */
export function mitVerlinkten(nummer, { vortag = true } = {}) {
  const menue = zufallsmenue(nummer);
  const r = zufall(nummer * 104729);
  const amVortag = () => (vortag && r() < 0.3 ? { vortag: true } : {});
  return {
    ...menue,
    fruehestens: menue.fruehestens === undefined ? undefined : menue.fruehestens - (r() < 0.5 ? 1440 : 0),
    gaenge: menue.gaenge.map((gang) => ({
      ...gang,
      gerichte: gang.gerichte.map((x) => ({
        ...x,
        ...amVortag(),
        abschnitte: x.abschnitte.map((s) => (s.haende && r() < 0.33 ? { ...s, rezepte: [Object.keys(VERLINKT)[Math.floor(r() * 5)]] } : s)),
      })),
    })),
    verlinkt: Object.entries(VERLINKT).map(([id, abschnitte]) => ({ ...gericht(id, abschnitte), ...amVortag() })),
  };
}

/**
 * Damit prüft der Prüfer einen Plan mit `wenigerVorher`: Was am Vortag dran sein sollte, war nur ein Wunsch. So lange halten wie bis dahin
 * darf es weiter.
 */
export function ohneWunschNachVortag(menue) {
  const mit = (x) => ({ ...x, vorher: true, vortag: false });
  return { ...menue, gaenge: menue.gaenge.map((gang) => ({ ...gang, gerichte: gang.gerichte.map(mit) })), verlinkt: (menue.verlinkt || []).map(mit) };
}

/**
 * Baut jedes verlinkte Rezept in das Gericht ein, das es braucht; null, wenn mehrere dasselbe brauchen oder der Ofen
 * ins Spiel kommt (dann ist es nicht mehr dasselbe Menü). Der Planer muss zum selben Urteil kommen.
 */
export function eingebaut({ verlinkt, ...menue }) {
  const verbaut = new Set();
  let geht = true;
  const baue = (abschnitte, vor, rezepteHier) => abschnitte.flatMap((s) => {
    const dazu = [];
    const nach = s.nach.map((id) => vor + id);
    for (const id of s.rezepte) {
      const rezept = verlinkt.find((x) => x.id === id);
      if (!rezepteHier.has(id)) {
        if (verbaut.has(id)) geht = false;
        verbaut.add(id);
        rezepteHier.add(id);
        dazu.push(...baue(rezept.abschnitte, `${id}-`, rezepteHier));
      }
      const gebraucht = new Set(rezept.abschnitte.flatMap((x) => x.nach));
      nach.push(...rezept.abschnitte.filter((x) => !gebraucht.has(x.id)).map((x) => `${id}-${x.id}`));
    }
    return [...dazu, { ...s, id: vor + s.id, nach, rezepte: [] }];
  });
  const gaenge = menue.gaenge.map((gang) => ({
    ...gang,
    gerichte: gang.gerichte.map((x) => {
      // Handarbeit wächst mit den Portionen des Gerichts, die verlinkten Rezepte bleiben bei ihrer Menge.
      const eigene = x.abschnitte.map((s) => ({ ...s, minuten: minutenFuerPortionen(s, x.portionen, x.portionenBasis) }));
      return gericht(x.id, baue(eigene, '', new Set()));
    }),
  }));
  return geht && verbaut.size > 0 && !verbaut.has('boden') ? { ...menue, gaenge } : null;
}

const SCHNEIDET = /schneid|putz|würfel|schäl|hobel|halbier|tranchier|filetier/i;

/** Dasselbe Menü, in dem auch steht, welche Handarbeit mit dem Messer geschieht (`schneiden`) */
export function mitSchneiden(menue) {
  const mit = (x) => ({ ...x, abschnitte: x.abschnitte.map((s) => ({ ...s, schneiden: s.haende && SCHNEIDET.test(s.kurz.de) })) });
  return {
    ...menue,
    gaenge: menue.gaenge.map((gang) => ({ ...gang, gerichte: gang.gerichte.map(mit) })),
    ...(menue.verlinkt ? { verlinkt: menue.verlinkt.map(mit) } : {}),
  };
}

const AUF_HITZE = ['ofen', 'herd', 'grill', 'pizzaofen'];

/**
 * Dasselbe Menü mit Wartestufen: Kurzes Warten behält seine Länge, alles Längere wird kühl, am Vortag machbar oder
 * haltbar. Manches Heiße muss heiß weiter, und in manchen Abschnitten steckt rohes Fleisch oder Hack. Manche Handarbeit
 * steht danach `bereit`, auch wo die Cloud Function es nicht zuließe (Warmes, Rohes).
 */
export function mitStufen(menue, nummer) {
  const r = zufall(nummer * 15485863);
  const bereit = zufall(nummer * 32452843);
  const stufe = ({ wartetHoechstens, vorab }) => {
    if (wartetHoechstens <= 20) return wartetHoechstens <= 5 ? 'sofort' : 'kurz';
    if (vorab) return 'vortag';
    return r() < 0.8 ? 'kuehl' : 'haltbar';
  };
  const mit = (x) => {
    const nurKalt = !x.abschnitte.some(({ geraet }) => AUF_HITZE.includes(geraet));
    return {
      ...x,
      abschnitte: x.abschnitte.map((s) => ({
        ...s,
        stufe: stufe(s),
        heissWeiter: AUF_HITZE.includes(s.geraet) && r() < 0.6,
        empfindlich: s.haende && r() < (nurKalt ? 0.5 : 0.15) ? [...new Set([...s.empfindlich, r() < 0.5 ? 'hackfleisch' : 'fleisch'])] : s.empfindlich,
        ...(s.haende && bereit() < 0.2 ? { stufe: 'bereit' } : {}),
      })),
    };
  };
  return {
    ...menue,
    gaenge: menue.gaenge.map((gang) => ({ ...gang, gerichte: gang.gerichte.map(mit) })),
    ...(menue.verlinkt ? { verlinkt: menue.verlinkt.map(mit) } : {}),
  };
}
