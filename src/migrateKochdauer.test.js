/**
 * Kochdauer-Vorschlagsliste übernehmen (scripts/migrateKochdauer.js): Die Liste wird vollständig geprüft, bevor
 * gelesen oder geschrieben wird; übertragen werden nur Zeilen mit Häkchen, deren Rezept noch den alten Wert hat.
 * Probelauf ist Standard, vor dem Schreiben gibt es eine Sicherung außerhalb des Repos, der Rückweg stellt den alten
 * Wert wieder her. Alle Titel und IDs hier sind erfunden.
 */
import fs from 'fs';
import os from 'os';
import path from 'path';

const {
  STATUS,
  ListenFehler,
  zerlegeCsv,
  ganzeZahl,
  haekchen,
  leseListe,
  normalisiereKochdauer,
  planeZeile,
  planeWiederherstellung,
  leseArgumente,
  uebertrage,
  stelleWiederHer,
} = require('../scripts/migrateKochdauer');

const REPO_ROOT = path.resolve(__dirname, '..');
const LOESCHEN = '__geloescht__';
const FieldValue = { delete: () => LOESCHEN };
const kopie = (wert) => JSON.parse(JSON.stringify(wert));

// Firestore im Speicher: updateTime ist eine Versionsnummer, update prüft sie wie lastUpdateTime.
// getAll beachtet die Feldmaske und merkt sich jeden Aufruf. nachDemLesen(store) läuft nach jedem getAll,
// um eine gleichzeitige Änderung nachzustellen.
function fakeDb(dokumente, { nachDemLesen = () => {} } = {}) {
  const store = new Map(Object.entries(dokumente).map(([id, daten]) => [id, { daten: kopie(daten), version: 1 }]));
  const writes = [];
  const lesen = [];
  const ref = (id) => ({
    id,
    update: async (update, vorbedingung) => {
      const aktuell = store.get(id);
      if (!aktuell) throw new Error('NOT_FOUND');
      if (!vorbedingung || vorbedingung.lastUpdateTime !== aktuell.version) throw new Error('FAILED_PRECONDITION');
      writes.push({ id, update });
      Object.entries(update).forEach(([feld, wert]) => {
        if (wert === LOESCHEN) delete aktuell.daten[feld];
        else aktuell.daten[feld] = wert;
      });
      aktuell.version += 1;
    },
  });
  return {
    store,
    writes,
    lesen,
    daten: (id) => store.get(id) && store.get(id).daten,
    collection: (name) => {
      if (name !== 'recipes') throw new Error(`unerwartete Collection ${name}`);
      return { doc: ref };
    },
    getAll: async (...argumente) => {
      const optionen = argumente.pop();
      lesen.push({ ids: argumente.map((r) => r.id), fieldMask: optionen && optionen.fieldMask });
      const snaps = argumente.map((r) => {
        const eintrag = store.get(r.id);
        const daten = eintrag ? kopie(eintrag.daten) : undefined;
        const sichtbar = daten && Object.fromEntries(Object.entries(daten).filter(([f]) => optionen.fieldMask.includes(f)));
        return { id: r.id, exists: Boolean(eintrag), updateTime: eintrag && eintrag.version, data: () => sichtbar, ref: r };
      });
      nachDemLesen(store);
      return snaps;
    },
  };
}

// de-DE-Export: Semikolon, WAHR/FALSCH, „780,0“, BOM, zusätzliche Spalte, andere Reihenfolge.
const LISTE = [
  '﻿Rezept-ID;Rezept;Quelle;Kochdauer alt;Kochdauer neu;Übernehmen',
  'r-suppe;Linsensuppe;Web;30;40;WAHR',
  'r-brot;Bauernbrot;Foto;30;780,0;WAHR',
  'r-salat;Gurkensalat;Web;;15;WAHR',
  'r-kuchen;Rührkuchen;Web;30;75;FALSCH',
  'r-temp;Unfertiger Import;Web;30;45;WAHR',
  'r-weg;Gelöschtes Rezept;Web;30;20;WAHR',
  'r-anders;Schon angepasst;Web;30;60;WAHR',
  'r-fertig;Schon übernommen;Web;30;90;WAHR',
  'r-text;Als Text;Web;30;35;WAHR',
  '',
].join('\r\n');

const BESTAND = {
  'r-suppe': { title: 'Linsensuppe', kochdauer: 30, updatedAt: 'vorher', portionen: 4 },
  'r-brot': { title: 'Bauernbrot', kochdauer: 30 },
  'r-salat': { title: 'Gurkensalat' },
  'r-kuchen': { title: 'Rührkuchen', kochdauer: 30 },
  'r-temp': { title: 'Unfertiger Import', kochdauer: 30, isTemp: true },
  'r-anders': { title: 'Schon angepasst', kochdauer: 25 },
  'r-fertig': { title: 'Schon übernommen', kochdauer: 90 },
  'r-text': { title: 'Als Text', kochdauer: '30' },
};

let ausgabe;
let tmp;
beforeEach(() => {
  ausgabe = [];
  jest.spyOn(console, 'log').mockImplementation((...teile) => ausgabe.push(teile.join(' ')));
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kochdauer-'));
});
afterEach(() => {
  jest.restoreAllMocks();
  fs.rmSync(tmp, { recursive: true, force: true });
});
const alleZeilen = () => ausgabe.join('\n').split('\n').map((z) => z.trimEnd());
const tabellenZeile = (nummer) => alleZeilen().find((z) => z.startsWith(`${nummer} `));
const args = (weitere = {}) => ({
  apply: false, projekt: 'testprojekt', liste: '', nur: '', sicherung: path.join(tmp, 'sicherung.json'), wiederherstellen: '', ...weitere,
});
const meldungenVon = (text) => {
  try {
    leseListe(text);
  } catch (error) {
    expect(error).toBeInstanceOf(ListenFehler);
    return error.meldungen;
  }
  throw new Error('kein Abbruch');
};

describe('zerlegeCsv', () => {
  test('erkennt Semikolon, Komma und Tabulator aus der Kopfzeile', () => {
    expect(zerlegeCsv('a;b;c\n1;2;3').trennzeichen).toBe(';');
    expect(zerlegeCsv('a,b,c\n1,2,3').trennzeichen).toBe(',');
    expect(zerlegeCsv('a\tb\tc\n1\t2\t3').trennzeichen).toBe('\t');
    expect(zerlegeCsv('"a;x",b,c\n1,2,3').trennzeichen).toBe(',');
  });

  test('Felder in Anführungszeichen mit "", Trennzeichen und Zeilenumbruch; Zeilennummer wie in der Tabelle', () => {
    const { zeilen } = zerlegeCsv('﻿Rezept,ID\r\n"Brot, ""rustikal""",a\r\n\r\n"zwei\nZeilen",b\r\nc,d');
    expect(zeilen).toEqual([
      { nummer: 1, felder: ['Rezept', 'ID'] },
      { nummer: 2, felder: ['Brot, "rustikal"', 'a'] },
      { nummer: 4, felder: ['zwei\nZeilen', 'b'] },
      { nummer: 5, felder: ['c', 'd'] },
    ]);
  });

  test('bricht bei offenem Anführungszeichen ab', () => {
    expect(() => zerlegeCsv('a;b\n"offen;1')).toThrow('Zeile 2: Anführungszeichen nicht geschlossen');
  });
});

describe('ganzeZahl und haekchen', () => {
  test.each([
    ['780', 780], ['780,0', 780], ['780.0', 780], [' 45 ', 45], ['12.00', 12],
  ])('„%s“ ist %i', (zelle, wert) => {
    expect(ganzeZahl(zelle)).toEqual({ wert });
  });

  test('leer, mehrdeutig, keine ganze Zahl', () => {
    expect(ganzeZahl('')).toEqual({ leer: true });
    expect(ganzeZahl('  ')).toEqual({ leer: true });
    expect(ganzeZahl('1.000').fehler).toContain('mehrdeutig');
    expect(ganzeZahl('1,000').fehler).toContain('mehrdeutig');
    ['12,5', '7.25', 'abc', '-5', '1e3', '30 Min.'].forEach((zelle) => {
      expect(ganzeZahl(zelle).fehler).toContain('keine ganze Zahl');
    });
  });

  test('Häkchen: TRUE, WAHR, ja, x; kein Häkchen: FALSE, FALSCH, nein, leer; sonst Fehler', () => {
    ['TRUE', 'true', 'WAHR', 'Wahr ', 'ja', 'x', 'X'].forEach((z) => expect(haekchen(z)).toEqual({ wert: true }));
    ['FALSE', 'FALSCH', 'nein', '', '  '].forEach((z) => expect(haekchen(z)).toEqual({ wert: false }));
    expect(haekchen('vielleicht').fehler).toContain('unbekannt');
  });
});

describe('leseListe', () => {
  test('liest den de-DE-Export: Spalten über die Überschrift, weitere Spalten ignoriert', () => {
    const liste = leseListe(LISTE);
    expect(liste).toHaveLength(9);
    expect(liste[0]).toEqual({ nummer: 2, rezept: 'Linsensuppe', id: 'r-suppe', alt: 30, neu: 40, uebernehmen: true });
    expect(liste[1]).toMatchObject({ id: 'r-brot', neu: 780 });
    expect(liste[2]).toMatchObject({ id: 'r-salat', alt: null, neu: 15 });
    expect(liste[3]).toMatchObject({ id: 'r-kuchen', uebernehmen: false });
  });

  test('liest auch Komma-Trennung mit Titel in Anführungszeichen und Überschriften in anderer Schreibweise', () => {
    const liste = leseListe('rezept , KOCHDAUER  ALT,Kochdauer neu,übernehmen,rezept-id\n"Brot, hell",60,90.0,TRUE,r-1\n');
    expect(liste).toEqual([{ nummer: 2, rezept: 'Brot, hell', id: 'r-1', alt: 60, neu: 90, uebernehmen: true }]);
  });

  test('fehlende Spalten: Abbruch mit Zeile 1 und allen fehlenden Namen', () => {
    expect(meldungenVon('Rezept;Kochdauer alt;Übernehmen\nA;30;WAHR')).toEqual([
      'Zeile 1: Spalte „Kochdauer neu“ fehlt',
      'Zeile 1: Spalte „Rezept-ID“ fehlt',
    ]);
    expect(meldungenVon('Rezept;Rezept;Kochdauer alt;Kochdauer neu;Übernehmen;Rezept-ID')).toEqual([
      'Zeile 1: Spalte „Rezept“ doppelt',
    ]);
  });

  test('doppelte ID führt immer zum Abbruch, auch ohne Häkchen', () => {
    const kopf = 'Rezept;Kochdauer alt;Kochdauer neu;Übernehmen;Rezept-ID';
    expect(meldungenVon(`${kopf}\nA;30;40;FALSCH;r-1\nB;30;40;WAHR;r-2\nC;30;40;FALSCH;r-1`)).toEqual([
      'Zeile 4: Rezept-ID „r-1“ doppelt (schon in Zeile 2)',
    ]);
  });

  test('fehlende ID nur in Zeilen mit Häkchen ein Fehler; ID mit „/“ immer', () => {
    const kopf = 'Rezept;Kochdauer alt;Kochdauer neu;Übernehmen;Rezept-ID';
    expect(leseListe(`${kopf}\nA;30;40;FALSCH;`)).toHaveLength(1);
    expect(meldungenVon(`${kopf}\nA;30;40;WAHR;\nB;30;40;FALSCH;x/y`)).toEqual([
      'Zeile 2: Rezept-ID fehlt',
      'Zeile 3: Rezept-ID „x/y“ enthält „/“',
    ]);
  });

  test('„Kochdauer neu“ nur mit Häkchen geprüft: ganze Zahl von 1 bis 1000; alle Fehler auf einmal', () => {
    const kopf = 'Rezept;Kochdauer alt;Kochdauer neu;Übernehmen;Rezept-ID';
    const zeilen = [
      'A;30;0;WAHR;a', 'B;30;1001;WAHR;b', 'C;30;12,5;WAHR;c', 'D;30;;WAHR;d', 'E;30;1.000;WAHR;e',
      'F;30;abc;FALSCH;f', 'G;30;1000;WAHR;g', 'H;30;1;WAHR;h',
    ];
    expect(meldungenVon([kopf, ...zeilen].join('\n'))).toEqual([
      'Zeile 2: Kochdauer neu 0 liegt nicht zwischen 1 und 1000',
      'Zeile 3: Kochdauer neu 1001 liegt nicht zwischen 1 und 1000',
      'Zeile 4: Kochdauer neu „12,5“ ist keine ganze Zahl',
      'Zeile 5: Kochdauer neu fehlt',
      'Zeile 6: Kochdauer neu „1.000“ ist mehrdeutig (Tausenderpunkt oder Nachkommastellen)',
    ]);
  });

  test('„Kochdauer alt“ muss leer oder eine ganze Zahl sein, „Übernehmen“ ein bekannter Wert', () => {
    const kopf = 'Rezept;Kochdauer alt;Kochdauer neu;Übernehmen;Rezept-ID';
    expect(meldungenVon(`${kopf}\nA;30 Min.;40;FALSCH;a\nB;30;40;vielleicht;b`)).toEqual([
      'Zeile 2: Kochdauer alt „30 Min.“ ist keine ganze Zahl',
      'Zeile 3: Übernehmen „vielleicht“ unbekannt (erlaubt: WAHR/FALSCH, TRUE/FALSE, ja/nein, x, leer)',
    ]);
  });

  test('leere Liste', () => {
    expect(meldungenVon('﻿\r\n')).toEqual(['Liste ist leer']);
  });
});

describe('planeZeile', () => {
  const zeile = { alt: 30, neu: 40 };
  test.each([
    ['Rezept fehlt', undefined, STATUS.fehlt],
    ['unfertiger Import', { kochdauer: 30, isTemp: true }, STATUS.isTemp],
    ['neuer Wert steht schon drin', { kochdauer: 40 }, STATUS.schonNeu],
    ['alter Wert', { kochdauer: 30 }, STATUS.aendern],
    ['alter Wert als Text', { kochdauer: ' 30 ' }, STATUS.aendern],
    ['anderer Wert', { kochdauer: 25 }, STATUS.geaendertSeither],
    ['Feld fehlt, alt war nicht leer', {}, STATUS.geaendertSeither],
    ['Text ohne Zahl', { kochdauer: '30 Min.' }, STATUS.geaendertSeither],
  ])('%s', (_name, rezept, status) => {
    expect(planeZeile(zeile, rezept).status).toBe(status);
  });

  test('leeres alt passt zu fehlendem oder leerem Feld', () => {
    expect(planeZeile({ alt: null, neu: 15 }, {}).status).toBe(STATUS.aendern);
    expect(planeZeile({ alt: null, neu: 15 }, { kochdauer: null }).status).toBe(STATUS.aendern);
    expect(planeZeile({ alt: null, neu: 15 }, { kochdauer: '' }).status).toBe(STATUS.aendern);
  });

  test('inzwischen geändert nennt den aktuellen Wert', () => {
    expect(planeZeile(zeile, { kochdauer: 25 }).detail).toBe('jetzt 25');
    expect(planeZeile(zeile, {}).detail).toBe('jetzt leer');
    expect(normalisiereKochdauer('30 Min.')).toBe('30 Min.');
  });
});

describe('leseArgumente', () => {
  test('Projekt Pflicht, Liste oder Sicherung, nicht beides', () => {
    expect(leseArgumente(['--projekt', 'p', '--liste', 'l.csv', '--nur', 'r-1', '--apply'])).toMatchObject({
      projekt: 'p', liste: 'l.csv', nur: 'r-1', apply: true,
    });
    expect(() => leseArgumente(['--liste', 'l.csv'])).toThrow('--projekt');
    expect(() => leseArgumente(['--projekt', 'p'])).toThrow('--liste');
    expect(() => leseArgumente(['--projekt', 'p', '--liste', 'l', '--wiederherstellen', 's'])).toThrow('nicht zusammen');
    expect(() => leseArgumente(['--projekt', 'p', '--liste', 'l', '--alles'])).toThrow('Unbekanntes Argument');
  });
});

describe('uebertrage', () => {
  test('Probelauf: liest nur Zeilen mit Häkchen mit Feldmaske, schreibt nichts, Tabelle und Summen', async () => {
    const db = fakeDb(BESTAND);

    const ok = await uebertrage(db, args(), { listenText: LISTE });

    expect(ok).toBe(true);
    expect(db.writes).toEqual([]);
    expect(fs.existsSync(path.join(tmp, 'sicherung.json'))).toBe(false);
    expect(db.lesen).toEqual([{
      ids: ['r-suppe', 'r-brot', 'r-salat', 'r-temp', 'r-weg', 'r-anders', 'r-fertig', 'r-text'],
      fieldMask: ['title', 'kochdauer', 'isTemp'],
    }]);
    expect(alleZeilen()).toContain('Zeile  Rezept             Kochdauer alt  Kochdauer neu  Status');
    expect(tabellenZeile(2)).toBe('2      Linsensuppe        30             40             wird geändert');
    expect(tabellenZeile(4)).toBe('4      Gurkensalat        –              15             wird geändert');
    expect(tabellenZeile(5)).toMatch(/übersprungen: kein Häkchen$/);
    expect(tabellenZeile(6)).toMatch(/übersprungen: unfertiger Import \(isTemp\)$/);
    expect(tabellenZeile(7)).toMatch(/übersprungen: Rezept fehlt$/);
    expect(tabellenZeile(8)).toMatch(/übersprungen: inzwischen geändert \(jetzt 25\)$/);
    expect(tabellenZeile(9)).toMatch(/schon übernommen$/);
    expect(tabellenZeile(10)).toMatch(/wird geändert$/);
    expect(alleZeilen()).toEqual(expect.arrayContaining([
      '  wird geändert: 4',
      '  übersprungen: kein Häkchen: 1',
      '  übersprungen: unfertiger Import (isTemp): 1',
      '  übersprungen: Rezept fehlt: 1',
      '  übersprungen: inzwischen geändert: 1',
      '  schon übernommen: 1',
      '  gesamt: 9',
    ]));
    expect(alleZeilen().join('\n')).toContain('PROBELAUF: nichts geschrieben');
  });

  test('Schreiblauf: nur kochdauer, mit lastUpdateTime, Sicherung vorher; zweiter Lauf schreibt nichts', async () => {
    const db = fakeDb(BESTAND);

    const ok = await uebertrage(db, args({ apply: true }), { listenText: LISTE });

    expect(ok).toBe(true);
    expect(db.writes).toEqual([
      { id: 'r-suppe', update: { kochdauer: 40 } },
      { id: 'r-brot', update: { kochdauer: 780 } },
      { id: 'r-salat', update: { kochdauer: 15 } },
      { id: 'r-text', update: { kochdauer: 35 } },
    ]);
    expect(db.daten('r-suppe')).toEqual({ title: 'Linsensuppe', kochdauer: 40, updatedAt: 'vorher', portionen: 4 });
    expect(db.daten('r-kuchen')).toEqual(BESTAND['r-kuchen']);
    expect(db.daten('r-temp')).toEqual(BESTAND['r-temp']);
    expect(db.daten('r-anders')).toEqual(BESTAND['r-anders']);
    expect(tabellenZeile(2)).toMatch(/ geändert$/);

    const datei = path.join(tmp, 'sicherung.json');
    const sicherung = JSON.parse(fs.readFileSync(datei, 'utf8'));
    expect(sicherung).toMatchObject({ migration: 'kochdauer', projekt: 'testprojekt' });
    expect(sicherung.rezepte).toEqual([
      { zeile: 2, id: 'r-suppe', titel: 'Linsensuppe', alt: 30, neu: 40 },
      { zeile: 3, id: 'r-brot', titel: 'Bauernbrot', alt: 30, neu: 780 },
      { zeile: 4, id: 'r-salat', titel: 'Gurkensalat', alt: null, neu: 15 },
      { zeile: 10, id: 'r-text', titel: 'Als Text', alt: '30', neu: 35 },
    ]);
    expect(fs.statSync(datei).mode & 0o777).toBe(0o600);

    db.writes.length = 0;
    ausgabe.length = 0;
    await uebertrage(db, args({ apply: true, sicherung: path.join(tmp, 'zweiter.json') }), { listenText: LISTE });
    expect(db.writes).toEqual([]);
    expect(fs.existsSync(path.join(tmp, 'zweiter.json'))).toBe(false);
    expect(alleZeilen()).toEqual(expect.arrayContaining(['  schon übernommen: 5', 'Nichts zu ändern.']));
  });

  test('--nur: liest und schreibt genau ein Rezept', async () => {
    const db = fakeDb(BESTAND);

    await uebertrage(db, args({ apply: true, nur: 'r-brot' }), { listenText: LISTE });

    expect(db.lesen.map((l) => l.ids)).toEqual([['r-brot']]);
    expect(db.writes).toEqual([{ id: 'r-brot', update: { kochdauer: 780 } }]);
    expect(alleZeilen()).toContain('  gesamt: 1');
  });

  test('--nur für eine Zeile ohne Häkchen schreibt nichts', async () => {
    const db = fakeDb(BESTAND);

    await uebertrage(db, args({ apply: true, nur: 'r-kuchen' }), { listenText: LISTE });

    expect(db.writes).toEqual([]);
    expect(tabellenZeile(5)).toMatch(/übersprungen: kein Häkchen$/);
  });

  test('bricht vor jedem Lesen ab: fehlerhafte Liste, --nur nicht in der Liste', async () => {
    const db = fakeDb(BESTAND);
    const kaputt = LISTE.replace('r-brot;Bauernbrot;Foto;30;780,0', 'r-brot;Bauernbrot;Foto;30;12,5');

    await expect(uebertrage(db, args({ apply: true }), { listenText: kaputt }))
      .rejects.toThrow('Zeile 3: Kochdauer neu „12,5“ ist keine ganze Zahl');
    await expect(uebertrage(db, args({ apply: true, nur: 'r-unbekannt' }), { listenText: LISTE }))
      .rejects.toThrow('„r-unbekannt“ (--nur) steht nicht in der Liste');
    expect(db.lesen).toEqual([]);
    expect(db.writes).toEqual([]);
    expect(fs.existsSync(path.join(tmp, 'sicherung.json'))).toBe(false);
  });

  test('Änderung zwischen Lesen und Schreiben: Fehler statt Überschreiben, Exit-Status false', async () => {
    const db = fakeDb(BESTAND, {
      nachDemLesen: (store) => {
        const eintrag = store.get('r-suppe');
        eintrag.daten.kochdauer = 35;
        eintrag.version += 1;
      },
    });

    const ok = await uebertrage(db, args({ apply: true }), { listenText: LISTE });

    expect(ok).toBe(false);
    expect(db.daten('r-suppe').kochdauer).toBe(35);
    expect(tabellenZeile(2)).toMatch(/Fehler \(FAILED_PRECONDITION\)$/);
    expect(db.writes.map((w) => w.id)).toEqual(['r-brot', 'r-salat', 'r-text']);
  });

  test('Sicherung im Repo wird abgelehnt, eine vorhandene nie überschrieben; dann wird nichts geschrieben', async () => {
    const db = fakeDb(BESTAND);
    await expect(uebertrage(db, args({ apply: true, sicherung: path.join(REPO_ROOT, 'kochdauer.json') }), { listenText: LISTE }))
      .rejects.toThrow('Sicherung nicht im Repo ablegen');
    const vorhanden = path.join(tmp, 'vorhanden.json');
    fs.writeFileSync(vorhanden, 'alt');
    await expect(uebertrage(db, args({ apply: true, sicherung: vorhanden }), { listenText: LISTE })).rejects.toThrow('EEXIST');
    expect(db.writes).toEqual([]);
    expect(fs.existsSync(path.join(REPO_ROOT, 'kochdauer.json'))).toBe(false);
  });

  test('liest die Liste aus der Datei und in Paketen zu 100', async () => {
    const zeilen = ['Rezept;Kochdauer alt;Kochdauer neu;Übernehmen;Rezept-ID'];
    const bestand = {};
    for (let i = 1; i <= 250; i += 1) {
      zeilen.push(`Rezept ${i};30;40;x;r-${i}`);
      bestand[`r-${i}`] = { title: `Rezept ${i}`, kochdauer: 30 };
    }
    const liste = path.join(tmp, 'liste.csv');
    fs.writeFileSync(liste, zeilen.join('\n'));
    const db = fakeDb(bestand);

    await uebertrage(db, args({ liste }));

    expect(db.lesen.map((l) => l.ids.length)).toEqual([100, 100, 50]);
    expect(alleZeilen()).toContain('  wird geändert: 250');
  });
});

describe('Rückweg aus der Sicherung', () => {
  async function nachDemLauf() {
    const db = fakeDb(BESTAND);
    await uebertrage(db, args({ apply: true }), { listenText: LISTE });
    db.writes.length = 0;
    ausgabe.length = 0;
    return db;
  }
  const rueckArgs = (weitere = {}) => args({ wiederherstellen: path.join(tmp, 'sicherung.json'), ...weitere });

  test('Probelauf schreibt nichts', async () => {
    const db = await nachDemLauf();

    await stelleWiederHer(db, FieldValue, rueckArgs());

    expect(db.writes).toEqual([]);
    expect(alleZeilen()).toContain('  wird zurückgesetzt: 4');
  });

  test('stellt den alten Wert wieder her, löscht das Feld, wo es fehlte; ein geändertes Rezept bleibt', async () => {
    const db = await nachDemLauf();
    db.store.get('r-brot').daten.kochdauer = 120;

    const ok = await stelleWiederHer(db, FieldValue, rueckArgs({ apply: true }));

    expect(ok).toBe(true);
    expect(db.writes).toEqual([
      { id: 'r-suppe', update: { kochdauer: 30 } },
      { id: 'r-salat', update: { kochdauer: LOESCHEN } },
      { id: 'r-text', update: { kochdauer: '30' } },
    ]);
    expect(db.daten('r-suppe')).toEqual(BESTAND['r-suppe']);
    expect(db.daten('r-salat')).toEqual(BESTAND['r-salat']);
    expect(db.daten('r-text')).toEqual(BESTAND['r-text']);
    expect(db.daten('r-brot').kochdauer).toBe(120);
    expect(tabellenZeile(3)).toMatch(/übersprungen: inzwischen geändert \(jetzt 120\)$/);

    db.writes.length = 0;
    ausgabe.length = 0;
    await stelleWiederHer(db, FieldValue, rueckArgs({ apply: true }));
    expect(db.writes).toEqual([]);
    expect(alleZeilen()).toContain('  schon zurückgesetzt: 3');
  });

  test('--nur und falsches Projekt', async () => {
    const db = await nachDemLauf();

    await stelleWiederHer(db, FieldValue, rueckArgs({ apply: true, nur: 'r-suppe' }));
    expect(db.writes).toEqual([{ id: 'r-suppe', update: { kochdauer: 30 } }]);

    await expect(stelleWiederHer(db, FieldValue, rueckArgs({ nur: 'r-gibtsnicht' }))).rejects.toThrow('nicht in der Sicherung');
    await expect(stelleWiederHer(db, FieldValue, rueckArgs({ projekt: 'anderes' }))).rejects.toThrow('nicht anderes');
  });

  test('planeWiederherstellung vergleicht wie die Übertragung', () => {
    expect(planeWiederherstellung({ alt: 30, neu: 40 }, undefined).status).toBe(STATUS.fehlt);
    expect(planeWiederherstellung({ alt: 30, neu: 40 }, { kochdauer: '40' }).status).toBe(STATUS.zuruecksetzen);
    expect(planeWiederherstellung({ alt: null, neu: 40 }, {}).status).toBe(STATUS.schonAlt);
  });
});
