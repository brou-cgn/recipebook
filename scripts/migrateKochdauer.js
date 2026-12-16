#!/usr/bin/env node
/**
 * Überträgt die Kochdauer-Vorschlagsliste (CSV) auf die Rezepte.
 *
 * Die Liste ist eine Tabelle mit den Spalten „Rezept“, „Kochdauer alt“, „Kochdauer neu“, „Übernehmen“ und
 * „Rezept-ID“ (in beliebiger Reihenfolge, weitere Spalten werden ignoriert). Übertragen werden nur Zeilen mit Häkchen
 * in „Übernehmen“ (TRUE, WAHR, ja, x). Geschrieben wird nur das Feld kochdauer; updatedAt bleibt.
 *
 * Je Rezept mit Häkchen:
 * - Rezept fehlt oder ist ein unfertiger Import (isTemp): übersprungen.
 * - Steht der neue Wert schon drin: nichts zu tun („schon übernommen“).
 * - Steht noch der alte Wert drin: kochdauer = neu.
 * - Sonst wurde das Rezept seit der Liste geändert: übersprungen („inzwischen geändert“).
 *
 * Die Liste wird vollständig geprüft, bevor das Skript liest oder schreibt. Es bricht mit Zeilennummer (wie in der
 * Tabelle, Kopfzeile = 1) ab, wenn eine Spalte fehlt, eine ID doppelt ist, eine Zeile mit Häkchen keine ID hat,
 * „Kochdauer neu“ in einer Zeile mit Häkchen keine ganze Zahl von 1 bis 1000 ist, „Kochdauer alt“ weder leer noch
 * eine ganze Zahl ist oder „Übernehmen“ einen unbekannten Wert hat. Trennzeichen Semikolon, Komma oder Tabulator
 * (aus der Kopfzeile erkannt), Felder in Anführungszeichen, BOM. „780,0“ und „780.0“ gelten als 780; „1.000“ ist
 * mehrdeutig (Tausenderpunkt oder Nachkommastellen) und führt zum Abbruch.
 *
 * Aufruf (Application Default Credentials oder GOOGLE_APPLICATION_CREDENTIALS):
 *   node scripts/migrateKochdauer.js --projekt broubook --liste <datei.csv>
 *       Probelauf, schreibt nichts
 *   node scripts/migrateKochdauer.js --projekt broubook --liste <datei.csv> --nur <rezeptId> --apply
 *       ein Rezept schreiben (vorher Sicherung)
 *   node scripts/migrateKochdauer.js --projekt broubook --liste <datei.csv> --apply
 *       alle Rezepte mit Häkchen schreiben (vorher Sicherung)
 *   node scripts/migrateKochdauer.js --projekt broubook --wiederherstellen <sicherung.json> [--apply]
 *       Rückweg: den alten Wert zurückschreiben, wo noch der neue steht
 *
 * Sicherung: Vor dem Schreiben legt das Skript eine JSON-Datei (ID, Titel, alt, neu) an, standardmäßig unter
 * ~/recipebook-sicherungen/, sonst mit --sicherung <datei>. Das Repo ist öffentlich: Sicherung und Liste enthalten
 * echte Titel und IDs und gehören nicht hinein. Ein Sicherungspfad im Repo wird abgelehnt.
 *
 * Exit-Code 1, wenn die Liste fehlerhaft ist oder ein Rezept nicht geschrieben werden konnte.
 */
const fs = require('fs');
const path = require('path');
const {REPO_ROOT, standardSicherungsPfad, schreibeSicherung} = require('./migrationGemeinsam');

const SPALTEN = Object.freeze({
  rezept: 'Rezept',
  alt: 'Kochdauer alt',
  neu: 'Kochdauer neu',
  uebernehmen: 'Übernehmen',
  id: 'Rezept-ID',
});
const JA = new Set(['true', 'wahr', 'ja', 'x']);
const NEIN = new Set(['', 'false', 'falsch', 'nein']);
const KOCHDAUER_MAX = 1000;
const LESE_PAKET = 100;
const LESE_FELDER = ['title', 'kochdauer', 'isTemp'];

const STATUS = Object.freeze({
  aendern: 'wird geändert',
  geaendert: 'geändert',
  schonNeu: 'schon übernommen',
  ohneHaekchen: 'übersprungen: kein Häkchen',
  fehlt: 'übersprungen: Rezept fehlt',
  isTemp: 'übersprungen: unfertiger Import (isTemp)',
  geaendertSeither: 'übersprungen: inzwischen geändert',
  fehler: 'Fehler',
  zuruecksetzen: 'wird zurückgesetzt',
  zurueckgesetzt: 'zurückgesetzt',
  schonAlt: 'schon zurückgesetzt',
});

class ListenFehler extends Error {
  constructor(meldungen) {
    super(`Liste fehlerhaft, nichts gelesen oder geschrieben:\n${meldungen.map((m) => `  ${m}`).join('\n')}`);
    this.meldungen = meldungen;
  }
}

/** Trennzeichen aus der Kopfzeile: das häufigste von ; , Tab außerhalb von Anführungszeichen. */
function erkenneTrennzeichen(text) {
  const zaehler = {';': 0, ',': 0, '\t': 0};
  let inAnfuehrung = false;
  for (const zeichen of text) {
    if (zeichen === '"') inAnfuehrung = !inAnfuehrung;
    else if (!inAnfuehrung && (zeichen === '\n' || zeichen === '\r')) break;
    else if (!inAnfuehrung && zeichen in zaehler) zaehler[zeichen] += 1;
  }
  return Object.entries(zaehler).sort(([, a], [, b]) => b - a)[0][0];
}

/**
 * Zerlegt CSV nach RFC 4180 (Anführungszeichen, "" als ", Zeilenumbrüche in Feldern). Leere Zeilen fallen weg.
 * @param {string} text
 * @returns {{trennzeichen: string, zeilen: {nummer: number, felder: string[]}[]}} nummer: Tabellenzeile ab 1
 */
function zerlegeCsv(text) {
  const inhalt = String(text).replace(/^﻿/, '');
  const trennzeichen = erkenneTrennzeichen(inhalt);
  const zeilen = [];
  let felder = [];
  let feld = '';
  let inAnfuehrung = false;
  let nummer = 1;
  const zeileFertig = () => {
    felder.push(feld);
    if (felder.some((f) => f.trim() !== '')) zeilen.push({nummer, felder});
    felder = [];
    feld = '';
    nummer += 1;
  };
  for (let i = 0; i < inhalt.length; i += 1) {
    const zeichen = inhalt[i];
    if (inAnfuehrung) {
      if (zeichen === '"' && inhalt[i + 1] === '"') {
        feld += '"';
        i += 1;
      } else if (zeichen === '"') {
        inAnfuehrung = false;
      } else {
        feld += zeichen;
      }
    } else if (zeichen === '"') {
      inAnfuehrung = true;
    } else if (zeichen === trennzeichen) {
      felder.push(feld);
      feld = '';
    } else if (zeichen === '\r' || zeichen === '\n') {
      if (zeichen === '\r' && inhalt[i + 1] === '\n') i += 1;
      zeileFertig();
    } else {
      feld += zeichen;
    }
  }
  if (inAnfuehrung) throw new ListenFehler([`Zeile ${nummer}: Anführungszeichen nicht geschlossen`]);
  if (feld !== '' || felder.length > 0) zeileFertig();
  return {trennzeichen, zeilen};
}

const normalisiereName = (name) => String(name).normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();

/**
 * Ganze Zahl aus einer Zelle. „780,0“ und „780.0“ gelten als 780, „1.000“ und „1,000“ sind mehrdeutig.
 * @param {string} zelle
 * @returns {{leer: true}|{wert: number}|{fehler: string}}
 */
function ganzeZahl(zelle) {
  const text = String(zelle ?? '').trim();
  if (text === '') return {leer: true};
  if (/^\d+[.,]000$/.test(text)) return {fehler: `„${text}“ ist mehrdeutig (Tausenderpunkt oder Nachkommastellen)`};
  const treffer = /^(\d+)(?:[.,]0+)?$/.exec(text);
  if (!treffer) return {fehler: `„${text}“ ist keine ganze Zahl`};
  return {wert: Number(treffer[1])};
}

/**
 * Häkchen in „Übernehmen“.
 * @returns {{wert: boolean}|{fehler: string}}
 */
function haekchen(zelle) {
  const text = String(zelle ?? '').trim().toLowerCase();
  if (JA.has(text)) return {wert: true};
  if (NEIN.has(text)) return {wert: false};
  return {fehler: `Übernehmen „${String(zelle).trim()}“ unbekannt (erlaubt: WAHR/FALSCH, TRUE/FALSE, ja/nein, x, leer)`};
}

/**
 * Liest und prüft die Vorschlagsliste. Wirft ListenFehler mit allen Fehlern samt Zeilennummer.
 * @param {string} text - CSV
 * @returns {{nummer: number, rezept: string, id: string, alt: number|null, neu: number|null, uebernehmen: boolean}[]}
 */
function leseListe(text) {
  const {zeilen} = zerlegeCsv(text);
  if (zeilen.length === 0) throw new ListenFehler(['Liste ist leer']);
  const [kopf, ...daten] = zeilen;
  const meldungen = [];

  const index = {};
  Object.entries(SPALTEN).forEach(([schluessel, name]) => {
    const treffer = kopf.felder
      .map((f, i) => (normalisiereName(f) === normalisiereName(name) ? i : -1))
      .filter((i) => i >= 0);
    if (treffer.length === 0) meldungen.push(`Zeile ${kopf.nummer}: Spalte „${name}“ fehlt`);
    else if (treffer.length > 1) meldungen.push(`Zeile ${kopf.nummer}: Spalte „${name}“ doppelt`);
    else index[schluessel] = treffer[0];
  });
  if (meldungen.length > 0) throw new ListenFehler(meldungen);

  const zelle = (zeile, schluessel) => zeile.felder[index[schluessel]] ?? '';
  const ersteZeileJeId = new Map();
  const ergebnis = daten.map((zeile) => {
    const fehler = (text) => meldungen.push(`Zeile ${zeile.nummer}: ${text}`);
    const id = zelle(zeile, 'id').trim();
    const rezept = zelle(zeile, 'rezept').trim();

    const haken = haekchen(zelle(zeile, 'uebernehmen'));
    if (haken.fehler) fehler(haken.fehler);
    const uebernehmen = haken.wert === true;

    const alt = ganzeZahl(zelle(zeile, 'alt'));
    if (alt.fehler) fehler(`Kochdauer alt ${alt.fehler}`);

    const neu = ganzeZahl(zelle(zeile, 'neu'));
    if (uebernehmen) {
      if (neu.leer) fehler('Kochdauer neu fehlt');
      else if (neu.fehler) fehler(`Kochdauer neu ${neu.fehler}`);
      else if (neu.wert < 1 || neu.wert > KOCHDAUER_MAX) fehler(`Kochdauer neu ${neu.wert} liegt nicht zwischen 1 und ${KOCHDAUER_MAX}`);
    }

    if (id) {
      if (id.includes('/')) fehler(`Rezept-ID „${id}“ enthält „/“`);
      if (ersteZeileJeId.has(id)) fehler(`Rezept-ID „${id}“ doppelt (schon in Zeile ${ersteZeileJeId.get(id)})`);
      else ersteZeileJeId.set(id, zeile.nummer);
    } else if (uebernehmen) {
      fehler('Rezept-ID fehlt');
    }

    return {
      nummer: zeile.nummer,
      rezept,
      id,
      alt: alt.wert ?? null,
      neu: neu.wert ?? null,
      uebernehmen,
    };
  });
  if (meldungen.length > 0) throw new ListenFehler(meldungen);
  return ergebnis;
}

/**
 * Kochdauer aus Firestore vergleichbar machen: Zahl, Text mit Ziffern als Zahl, fehlend/leer als null,
 * alles andere unverändert (stimmt dann mit keinem Wert der Liste überein).
 */
function normalisiereKochdauer(wert) {
  if (wert === undefined || wert === null) return null;
  if (typeof wert === 'number') return Number.isFinite(wert) ? wert : String(wert);
  if (typeof wert === 'string') {
    const text = wert.trim();
    if (text === '') return null;
    if (/^\d+$/.test(text)) return Number(text);
  }
  return wert;
}

const zeigeWert = (wert) => (wert === null || wert === undefined ? 'leer' : typeof wert === 'string' ? `„${wert}“` : String(wert));

/**
 * Status einer Zeile mit Häkchen nach dem Lesen des Rezepts.
 * @param {{alt: number|null, neu: number}} zeile
 * @param {Object|undefined} rezept - title, kochdauer, isTemp (undefined: fehlt)
 * @returns {{status: string, detail?: string}}
 */
function planeZeile(zeile, rezept) {
  if (!rezept) return {status: STATUS.fehlt};
  if (rezept.isTemp === true) return {status: STATUS.isTemp};
  const aktuell = normalisiereKochdauer(rezept.kochdauer);
  if (aktuell === zeile.neu) return {status: STATUS.schonNeu};
  if (aktuell === zeile.alt) return {status: STATUS.aendern};
  return {status: STATUS.geaendertSeither, detail: `jetzt ${zeigeWert(rezept.kochdauer)}`};
}

/**
 * Rückweg für einen Eintrag der Sicherung.
 * @param {{alt: *, neu: number}} eintrag - alt: Wert vor dem Lauf, null wenn das Feld fehlte
 * @param {Object|undefined} rezept
 * @returns {{status: string, detail?: string}}
 */
function planeWiederherstellung(eintrag, rezept) {
  if (!rezept) return {status: STATUS.fehlt};
  const aktuell = normalisiereKochdauer(rezept.kochdauer);
  if (aktuell === eintrag.neu) return {status: STATUS.zuruecksetzen};
  if (aktuell === normalisiereKochdauer(eintrag.alt)) return {status: STATUS.schonAlt};
  return {status: STATUS.geaendertSeither, detail: `jetzt ${zeigeWert(rezept.kochdauer)}`};
}

/** Liest Rezepte mit Feldmaske in Paketen; Ergebnis je ID: Snapshot. */
async function leseRezepte(db, ids) {
  const rezepte = db.collection('recipes');
  const snaps = new Map();
  for (let start = 0; start < ids.length; start += LESE_PAKET) {
    const refs = ids.slice(start, start + LESE_PAKET).map((id) => rezepte.doc(id));
    if (refs.length === 0) continue;
    const ergebnis = await db.getAll(...refs, {fieldMask: LESE_FELDER});
    ergebnis.forEach((snap) => snaps.set(snap.id, snap));
  }
  return snaps;
}

const kuerze = (text, laenge) => (text.length > laenge ? `${text.slice(0, laenge - 1)}…` : text);

/** Tabelle (Zeile, Rezept, Kochdauer alt, Kochdauer neu, Status) und Summen je Status. */
function gibAus(eintraege) {
  const kopf = ['Zeile', 'Rezept', 'Kochdauer alt', 'Kochdauer neu', 'Status'];
  const zeilen = eintraege.map((e) => [
    String(e.nummer ?? '–'),
    kuerze(String(e.titel || '(ohne Titel)'), 40),
    e.alt === null || e.alt === undefined ? '–' : String(e.alt),
    e.neu === null || e.neu === undefined ? '–' : String(e.neu),
    e.detail ? `${e.status} (${e.detail})` : e.status,
  ]);
  const breiten = kopf.map((k, i) => Math.max(k.length, ...zeilen.map((z) => z[i].length)));
  const zeile = (felder) => felder.map((f, i) => (i === felder.length - 1 ? f : f.padEnd(breiten[i]))).join('  ').trimEnd();
  console.log(`\n${zeile(kopf)}`);
  console.log(breiten.map((b) => '-'.repeat(b)).join('  '));
  zeilen.forEach((z) => console.log(zeile(z)));

  const summen = new Map();
  eintraege.forEach((e) => summen.set(e.status, (summen.get(e.status) || 0) + 1));
  console.log('\nSummen:');
  [...summen.entries()].forEach(([status, anzahl]) => console.log(`  ${status}: ${anzahl}`));
  console.log(`  gesamt: ${eintraege.length}`);
}

function liegtImRepo(datei, repoRoot = REPO_ROOT) {
  const relativ = path.relative(repoRoot, path.resolve(datei));
  return relativ === '' || (!relativ.startsWith('..') && !path.isAbsolute(relativ));
}

function leseArgumente(argv) {
  const args = {apply: false, projekt: '', liste: '', nur: '', sicherung: '', wiederherstellen: ''};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--apply') args.apply = true;
    else if (arg === '--projekt') args.projekt = argv[++i] || '';
    else if (arg === '--liste') args.liste = argv[++i] || '';
    else if (arg === '--nur') args.nur = argv[++i] || '';
    else if (arg === '--sicherung') args.sicherung = argv[++i] || '';
    else if (arg === '--wiederherstellen') args.wiederherstellen = argv[++i] || '';
    else throw new Error(`Unbekanntes Argument: ${arg}`);
  }
  if (!args.projekt) throw new Error('--projekt <id> fehlt (z. B. --projekt broubook)');
  if (args.liste && args.wiederherstellen) throw new Error('--liste und --wiederherstellen nicht zusammen angeben');
  if (!args.liste && !args.wiederherstellen) throw new Error('--liste <datei.csv> fehlt (oder --wiederherstellen <sicherung.json>)');
  return args;
}

/**
 * Überträgt die Liste. Probelauf ohne --apply.
 * @returns {Promise<boolean>} true, wenn kein Rezept mit Fehler
 */
async function uebertrage(db, args, {listenText} = {}) {
  const text = listenText ?? fs.readFileSync(args.liste, 'utf8');
  const liste = leseListe(text);
  if (args.nur && !liste.some((z) => z.id === args.nur)) {
    throw new ListenFehler([`Rezept-ID „${args.nur}“ (--nur) steht nicht in der Liste`]);
  }
  console.log(`Kochdauer übertragen · Projekt ${args.projekt} · ${args.apply ? 'SCHREIBMODUS' : 'PROBELAUF, es wird nichts geschrieben'}`);
  if (args.liste && liegtImRepo(args.liste)) {
    console.log('Hinweis: Die Liste liegt im Repo. Nicht committen (echte Titel und IDs), nach dem Lauf löschen.');
  }

  const auswahl = liste.filter((z) => !args.nur || z.id === args.nur);
  const zuLesen = auswahl.filter((z) => z.uebernehmen).map((z) => z.id);
  const snaps = await leseRezepte(db, zuLesen);

  const eintraege = auswahl.map((z) => {
    const basis = {nummer: z.nummer, id: z.id, titel: z.rezept, alt: z.alt, neu: z.neu};
    if (!z.uebernehmen) return {...basis, status: STATUS.ohneHaekchen};
    const snap = snaps.get(z.id);
    const rezept = snap && snap.exists ? snap.data() : undefined;
    const titel = (rezept && rezept.title) || z.rezept;
    return {...basis, titel, snap, vorher: rezept ? rezept.kochdauer : undefined, ...planeZeile(z, rezept)};
  });

  const zuAendern = eintraege.filter((e) => e.status === STATUS.aendern);
  let ok = true;
  if (args.apply && zuAendern.length > 0) {
    const datei = schreibeSicherung(args.sicherung || standardSicherungsPfad('kochdauer'), {
      migration: 'kochdauer',
      projekt: args.projekt,
      erstellt: new Date().toISOString(),
      hinweis: 'Enthält echte Rezepttitel und IDs. Nicht ins Repo. ' +
        'Rückweg: node scripts/migrateKochdauer.js --projekt <id> --wiederherstellen <diese Datei> --apply',
      rezepte: zuAendern.map((e) => ({
        zeile: e.nummer,
        id: e.id,
        titel: e.titel,
        alt: e.vorher === undefined ? null : e.vorher,
        neu: e.neu,
      })),
    });
    console.log(`Sicherung: ${datei} (${zuAendern.length} Rezept(e))`);

    for (const e of zuAendern) {
      try {
        await e.snap.ref.update({kochdauer: e.neu}, {lastUpdateTime: e.snap.updateTime});
        e.status = STATUS.geaendert;
      } catch (error) {
        e.status = STATUS.fehler;
        e.detail = error.message || String(error);
        ok = false;
      }
    }
  }

  gibAus(eintraege);
  if (!ok) console.log('\nRezepte mit Fehler: Lauf wiederholen. Schon übernommene Rezepte werden nicht noch einmal geschrieben.');
  else if (!args.apply && zuAendern.length > 0) {
    console.log('\nPROBELAUF: nichts geschrieben. Erst ein Rezept mit --nur <id> --apply, dann den Rest mit --apply.');
  } else if (zuAendern.length === 0) console.log('\nNichts zu ändern.');
  return ok;
}

/**
 * Rückweg aus einer Sicherung. Probelauf ohne --apply.
 * @returns {Promise<boolean>}
 */
async function stelleWiederHer(db, FieldValue, args) {
  console.log(`Kochdauer, Rückweg · Projekt ${args.projekt} · ${args.apply ? 'SCHREIBMODUS' : 'PROBELAUF, es wird nichts geschrieben'}`);
  const sicherung = JSON.parse(fs.readFileSync(args.wiederherstellen, 'utf8'));
  if (sicherung.migration !== 'kochdauer') throw new Error('Datei ist keine Sicherung von migrateKochdauer.js');
  if (sicherung.projekt !== args.projekt) {
    throw new Error(`Sicherung stammt aus Projekt ${sicherung.projekt}, nicht ${args.projekt}`);
  }
  const auswahl = (sicherung.rezepte || []).filter((e) => !args.nur || e.id === args.nur);
  if (args.nur && auswahl.length === 0) throw new Error(`Rezept-ID „${args.nur}“ (--nur) steht nicht in der Sicherung`);
  const snaps = await leseRezepte(db, auswahl.map((e) => e.id));

  let ok = true;
  const eintraege = [];
  for (const e of auswahl) {
    const snap = snaps.get(e.id);
    const rezept = snap && snap.exists ? snap.data() : undefined;
    const eintrag = {nummer: e.zeile, titel: (rezept && rezept.title) || e.titel, alt: e.alt, neu: e.neu,
      ...planeWiederherstellung(e, rezept)};
    if (args.apply && eintrag.status === STATUS.zuruecksetzen) {
      try {
        const wert = e.alt === null || e.alt === undefined ? FieldValue.delete() : e.alt;
        await snap.ref.update({kochdauer: wert}, {lastUpdateTime: snap.updateTime});
        eintrag.status = STATUS.zurueckgesetzt;
      } catch (error) {
        eintrag.status = STATUS.fehler;
        eintrag.detail = error.message || String(error);
        ok = false;
      }
    }
    eintraege.push(eintrag);
  }
  gibAus(eintraege);
  if (!args.apply && eintraege.some((e) => e.status === STATUS.zuruecksetzen)) {
    console.log('\nPROBELAUF: nichts geschrieben. Mit --apply zurückschreiben.');
  }
  return ok;
}

async function main() {
  const args = leseArgumente(process.argv.slice(2));
  const {initializeApp} = require('firebase-admin/app');
  const {getFirestore, FieldValue} = require('firebase-admin/firestore');
  initializeApp({projectId: args.projekt});
  const db = getFirestore();
  const ok = args.wiederherstellen ? await stelleWiederHer(db, FieldValue, args) : await uebertrage(db, args);
  process.exitCode = ok ? 0 : 1;
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message || error);
    process.exitCode = 1;
  });
}

module.exports = {
  SPALTEN,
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
};
