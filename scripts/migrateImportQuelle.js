#!/usr/bin/env node
/**
 * Migration A der Base64-Bereinigung: räumt bestätigte Rezepte auf, die noch
 * Reste ihres Imports tragen (Tech-Check S33, P34, F26).
 *
 * Je bestätigtem Rezept (isTemp nicht true):
 * - importSource entfernen. Der Schnappschuss der Importquelle (bei Foto-Importen
 *   die Fotos selbst) dient nur dem Neustart eines unfertigen Imports. Seit
 *   PR #3844 entfernt ihn die App beim Bestätigen; ältere Rezepte tragen ihn noch.
 * - sourceUrl aus importSource.url nachtragen, wenn sourceUrl leer ist, nach
 *   derselben Regel wie das Formular (quellenLinkAusImport): nur http(s), keine
 *   Token-Links von Textimport-Seiten.
 * - Importstatus entfernen (importStatus, importError, importErrorKind,
 *   importProgress, importHeartbeatAt), wenn ein später Import-Fehler ihn auf das
 *   schon bestätigte Rezept geschrieben hat (F26).
 * - Ein Vorschaubild (imageThumbnail) als Base64 entfernen. shareRecipe erzeugt
 *   beim nächsten Teilen ein neues in Storage.
 *
 * Unfertige Importe (isTemp == true) bleiben unverändert und stehen als
 * übersprungen in der Ausgabe. updatedAt bleibt unverändert, geschrieben werden
 * nur die genannten Felder. Ein zweiter Lauf findet nichts mehr.
 *
 * Aufruf (Application Default Credentials oder GOOGLE_APPLICATION_CREDENTIALS):
 *   node scripts/migrateImportQuelle.js --projekt broubook
 *       Dry-Run über alle Rezepte, schreibt nichts
 *   node scripts/migrateImportQuelle.js --projekt broubook --nur <rezeptId>
 *       Dry-Run für ein Rezept
 *   node scripts/migrateImportQuelle.js --projekt broubook --nur <rezeptId> --apply
 *       ein Rezept schreiben (vorher Sicherung)
 *   node scripts/migrateImportQuelle.js --projekt broubook --apply
 *       alle betroffenen Rezepte schreiben (vorher Sicherung)
 *   node scripts/migrateImportQuelle.js --projekt broubook --wiederherstellen <datei> [--apply]
 *       Rückweg: die geänderten Felder aus einer Sicherung zurückschreiben
 *
 * Sicherung: Vor jedem Schreiben legt das Skript eine JSON-Datei mit den
 * vollständigen betroffenen Rezepten an, standardmäßig unter
 * ~/recipebook-sicherungen/, sonst mit --sicherung <datei>. Sie enthält Fotos aus
 * Importen und darf nicht ins Repo: Ein Pfad im Repo wird abgelehnt, eine
 * vorhandene Datei nie überschrieben. Nach der Prüfung des Laufs löschen.
 *
 * Exit-Code 1, wenn ein Rezept nicht geschrieben werden konnte.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');

const REPO_ROOT = path.resolve(__dirname, '..');

const IMPORT_STATUS_FELDER = Object.freeze([
  'importStatus',
  'importError',
  'importErrorKind',
  'importProgress',
  'importHeartbeatAt',
]);

// Gleiche Regeln wie normalizeImportedUrl in src/utils/webImportService.js
// (Gleichlauf geprüft in src/migrateImportQuelle.test.js).
const SINGLE_SLASH_PROTOCOL_RE = /^([a-z][a-z0-9+.-]*):\/(?!\/)/i;
const HAS_PROTOCOL_RE = /^[a-z][a-z0-9+.-]*:\/\//i;
const BARE_HOST_RE = /^[\w.-]+\.[a-z]{2,}(?::\d+)?(?:[/?#][^\s]*)?$/i;

function normalisiereUrl(url) {
  if (typeof url !== 'string') return '';
  let normalisiert = url.trim().replace(/\u200B/g, '');
  if (!normalisiert) return '';
  if (SINGLE_SLASH_PROTOCOL_RE.test(normalisiert)) {
    normalisiert = normalisiert.replace(SINGLE_SLASH_PROTOCOL_RE, '$1://');
  } else if (normalisiert.startsWith('//')) {
    normalisiert = `https:${normalisiert}`;
  } else if (!HAS_PROTOCOL_RE.test(normalisiert) && BARE_HOST_RE.test(normalisiert)) {
    normalisiert = `https://${normalisiert}`;
  }
  return normalisiert;
}

/**
 * Rezept-Link aus importSource, wie quellenLinkAusImport im Formular.
 * @param {Object|null|undefined} importSource
 * @returns {string} normalisierte http(s)-URL oder ''
 */
function quellenLink(importSource) {
  const url = normalisiereUrl(importSource && importSource.url);
  if (!url) return '';
  let geparst;
  try {
    geparst = new URL(url);
  } catch {
    return '';
  }
  if (geparst.protocol !== 'http:' && geparst.protocol !== 'https:') return '';
  if (geparst.pathname === '/recipeImportPage' && geparst.searchParams.has('token')) return '';
  return url;
}

const hat = (objekt, feld) => Object.prototype.hasOwnProperty.call(objekt, feld);

/**
 * Was die Migration an einem Rezept ändert.
 * @param {Object} rezept - Dokumentdaten
 * @returns {{aktion: 'aendern'|'ueberspringen'|'nichts', grund?: string,
 *   aenderungen: Object<string, {loeschen: true}|{setzen: *}>, vorher: Object,
 *   merkmale: {importSourceTyp?: string, sourceUrlNachgetragen?: boolean,
 *   importStatus?: string, base64Vorschaubild?: boolean}}}
 */
function planeRezept(rezept) {
  const daten = rezept || {};
  const aenderungen = {};
  const merkmale = {};

  if (hat(daten, 'importSource')) {
    aenderungen.importSource = {loeschen: true};
    merkmale.importSourceTyp = (daten.importSource && daten.importSource.type) || 'unbekannt';
    if (!daten.sourceUrl) {
      const link = quellenLink(daten.importSource);
      if (link) {
        aenderungen.sourceUrl = {setzen: link};
        merkmale.sourceUrlNachgetragen = true;
      }
    }
  }
  if (daten.importStatus !== undefined && daten.importStatus !== null) {
    IMPORT_STATUS_FELDER.filter((feld) => hat(daten, feld)).forEach((feld) => {
      aenderungen[feld] = {loeschen: true};
    });
    merkmale.importStatus = String(daten.importStatus);
  }
  if (typeof daten.imageThumbnail === 'string' && daten.imageThumbnail.startsWith('data:')) {
    aenderungen.imageThumbnail = {loeschen: true};
    merkmale.base64Vorschaubild = true;
  }

  const vorher = {};
  Object.keys(aenderungen).forEach((feld) => {
    if (hat(daten, feld)) vorher[feld] = daten[feld];
  });

  if (Object.keys(aenderungen).length === 0) {
    return {aktion: 'nichts', aenderungen, vorher, merkmale};
  }
  if (daten.isTemp === true) {
    return {aktion: 'ueberspringen', grund: 'unfertiger Import (isTemp)', aenderungen: {}, vorher: {}, merkmale};
  }
  return {aktion: 'aendern', aenderungen, vorher, merkmale};
}

/**
 * Firestore-Update aus den geplanten Änderungen (nur diese Felder, kein updatedAt).
 * @param {Object} aenderungen
 * @param {function(): *} loeschWert - FieldValue.delete
 */
function alsUpdate(aenderungen, loeschWert) {
  const update = {};
  Object.entries(aenderungen).forEach(([feld, aenderung]) => {
    update[feld] = aenderung.loeschen ? loeschWert() : aenderung.setzen;
  });
  return update;
}

/**
 * Rückweg für ein Rezept aus der Sicherung. Ein Feld wird nur zurückgeschrieben,
 * wenn es noch so ist, wie die Migration es hinterlassen hat; sonst Konflikt.
 * @param {{aenderungen: Object, vorher: Object}} eintrag - aus der Sicherung
 * @param {Object|undefined} aktuell - Dokumentdaten jetzt (undefined: gelöscht)
 * @returns {{aenderungen: Object, konflikte: string[]}}
 */
function planeWiederherstellung(eintrag, aktuell) {
  const aenderungen = {};
  const konflikte = [];
  if (!aktuell) return {aenderungen, konflikte: ['Rezept gibt es nicht mehr']};
  Object.entries(eintrag.aenderungen || {}).forEach(([feld, aenderung]) => {
    const unveraendert = aenderung.loeschen ?
      !hat(aktuell, feld) :
      aktuell[feld] === aenderung.setzen;
    if (!unveraendert) {
      konflikte.push(`${feld} seit der Migration geändert`);
      return;
    }
    aenderungen[feld] = hat(eintrag.vorher || {}, feld) ? {setzen: eintrag.vorher[feld]} : {loeschen: true};
  });
  return {aenderungen, konflikte};
}

/**
 * Lehnt einen Sicherungspfad im Repo ab: Das Repo ist öffentlich, die Sicherung
 * enthält Fotos aus Importen.
 * @returns {string} absoluter Pfad
 */
function pruefeSicherungsPfad(datei, repoRoot = REPO_ROOT) {
  const absolut = path.resolve(datei);
  const relativ = path.relative(repoRoot, absolut);
  if (relativ === '' || (!relativ.startsWith('..') && !path.isAbsolute(relativ))) {
    throw new Error(`Sicherung nicht im Repo ablegen (öffentlich): ${absolut}`);
  }
  return absolut;
}

/**
 * JSON für die Sicherung: Zeitstempel und Dokument-Referenzen lesbar und
 * umkehrbar ablegen (eine Referenz ließe JSON.stringify sonst scheitern).
 */
function sicherungsReplacer(_schluessel, wert) {
  if (wert && typeof wert === 'object') {
    if (typeof wert.toDate === 'function' && typeof wert.toMillis === 'function') {
      return {__zeitstempel: wert.toDate().toISOString()};
    }
    if (typeof wert.path === 'string' && wert.firestore) return {__referenz: wert.path};
  }
  return wert;
}

/** Gegenstück zu sicherungsReplacer beim Lesen einer Sicherung. */
function sicherungsReviver(Timestamp, db) {
  return (_schluessel, wert) => {
    if (wert && typeof wert === 'object' && !Array.isArray(wert) && Object.keys(wert).length === 1) {
      if (typeof wert.__zeitstempel === 'string') return Timestamp.fromDate(new Date(wert.__zeitstempel));
      if (typeof wert.__referenz === 'string') return db.doc(wert.__referenz);
    }
    return wert;
  };
}

function standardSicherungsPfad(jetzt = new Date()) {
  const stempel = jetzt.toISOString().replace(/[:.]/g, '-');
  return path.join(os.homedir(), 'recipebook-sicherungen', `migration-a-${stempel}.json`);
}

function beschreibe(plan) {
  const teile = [];
  const a = plan.aenderungen;
  const m = plan.merkmale;
  if (a.importSource) teile.push(`importSource (${m.importSourceTyp}) entfernen`);
  if (a.sourceUrl) teile.push(`sourceUrl nachtragen: ${a.sourceUrl.setzen}`);
  if (m.importStatus !== undefined && a.importStatus) {
    teile.push(`Importstatus „${m.importStatus}“ entfernen (${IMPORT_STATUS_FELDER.filter((f) => a[f]).join(', ')})`);
  }
  if (a.imageThumbnail) teile.push('Base64-Vorschaubild entfernen');
  return teile.join('; ');
}

function titelVon(daten, id) {
  return `„${String((daten && daten.title) || '(ohne Titel)')}“ (${id})`;
}

function leseArgumente(argv) {
  const args = {apply: false, projekt: '', nur: '', sicherung: '', wiederherstellen: ''};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--apply') args.apply = true;
    else if (arg === '--projekt') args.projekt = argv[++i] || '';
    else if (arg === '--nur') args.nur = argv[++i] || '';
    else if (arg === '--sicherung') args.sicherung = argv[++i] || '';
    else if (arg === '--wiederherstellen') args.wiederherstellen = argv[++i] || '';
    else throw new Error(`Unbekanntes Argument: ${arg}`);
  }
  if (!args.projekt) throw new Error('--projekt <id> fehlt (z. B. --projekt broubook)');
  return args;
}

const PRUEF_FELDER = ['title', 'isTemp', 'importSource', 'sourceUrl', 'imageThumbnail', ...IMPORT_STATUS_FELDER];

async function migriere(db, FieldValue, args) {
  console.log(`Migration A (Importreste) · Projekt ${args.projekt} · ${args.apply ? 'SCHREIBMODUS' : 'DRY-RUN, es wird nichts geschrieben'}`);
  const rezepte = db.collection('recipes');

  // 1. Kandidaten suchen, ohne die Bilder herunterzuladen.
  let kandidaten;
  let gelesen;
  if (args.nur) {
    const snap = await rezepte.doc(args.nur).get();
    if (!snap.exists) throw new Error(`Rezept ${args.nur} gibt es nicht`);
    kandidaten = [snap.id];
    gelesen = 1;
  } else {
    const snap = await rezepte.select(...PRUEF_FELDER).get();
    gelesen = snap.size;
    kandidaten = snap.docs.filter((d) => planeRezept(d.data()).aktion !== 'nichts').map((d) => d.id);
  }

  // 2. Je Kandidat das ganze Dokument frisch lesen und planen.
  const geplant = [];
  const uebersprungen = [];
  const fehler = [];
  for (const id of kandidaten) {
    try {
      const snap = await rezepte.doc(id).get();
      if (!snap.exists) {
        fehler.push({id, titel: titelVon(null, id), meldung: 'zwischenzeitlich gelöscht'});
        continue;
      }
      const daten = snap.data();
      const plan = planeRezept(daten);
      if (plan.aktion === 'aendern') geplant.push({id, titel: titelVon(daten, id), snap, daten, plan});
      else if (plan.aktion === 'ueberspringen') uebersprungen.push({id, titel: titelVon(daten, id), plan});
    } catch (error) {
      fehler.push({id, titel: titelVon(null, id), meldung: error.message || String(error)});
    }
  }

  // 3. Zusammenfassung vor dem Schreiben, gleiche Zahlen im Dry-Run und im Schreibmodus.
  const zaehle = (liste, pruefung) => liste.filter(pruefung).length;
  const typen = {};
  geplant.filter((g) => g.plan.aenderungen.importSource).forEach((g) => {
    typen[g.plan.merkmale.importSourceTyp] = (typen[g.plan.merkmale.importSourceTyp] || 0) + 1;
  });
  console.log(`\nRezepte gelesen: ${gelesen}`);
  console.log(`Bestätigte Rezepte mit importSource: ${zaehle(geplant, (g) => g.plan.aenderungen.importSource)} ` +
    `(${Object.entries(typen).sort(([a], [b]) => a.localeCompare(b)).map(([typ, n]) => `${typ} ${n}`).join(', ') || '–'})`);
  console.log(`sourceUrl nachtragen: ${zaehle(geplant, (g) => g.plan.aenderungen.sourceUrl)}`);
  console.log(`Importstatus entfernen: ${zaehle(geplant, (g) => g.plan.aenderungen.importStatus)}`);
  console.log(`Base64-Vorschaubild entfernen: ${zaehle(geplant, (g) => g.plan.aenderungen.imageThumbnail)}`);
  console.log(`Unfertige Importe (übersprungen): ${uebersprungen.length}`);

  console.log(`\nZu ändern (${geplant.length}):`);
  geplant.forEach((g) => console.log(`  [ändern]       ${g.titel}: ${beschreibe(g.plan)}`));
  console.log(`Übersprungen (${uebersprungen.length}):`);
  uebersprungen.forEach((u) => console.log(`  [übersprungen] ${u.titel}: ${u.plan.grund}`));

  if (!args.apply || geplant.length === 0) {
    console.log(`Fehler (${fehler.length}):`);
    fehler.forEach((f) => console.log(`  [fehler]       ${f.titel}: ${f.meldung}`));
    if (!args.apply && geplant.length > 0) {
      console.log('\nDRY-RUN: nichts geschrieben. Erst ein Rezept mit --nur <id> --apply, dann den Rest mit --apply.');
    } else if (geplant.length === 0) {
      console.log('\nNichts zu ändern.');
    }
    return fehler.length === 0;
  }

  // 4. Sicherung vor dem ersten Schreiben; eine vorhandene Datei wird nie überschrieben.
  const datei = pruefeSicherungsPfad(args.sicherung || standardSicherungsPfad());
  fs.mkdirSync(path.dirname(datei), {recursive: true, mode: 0o700});
  const sicherung = {
    migration: 'A (Importreste)',
    projekt: args.projekt,
    erstellt: new Date().toISOString(),
    hinweis: 'Enthält Fotos aus Importen. Nicht ins Repo, nach der Prüfung des Laufs löschen. ' +
      'Rückweg: node scripts/migrateImportQuelle.js --projekt <id> --wiederherstellen <diese Datei> --apply',
    rezepte: geplant.map((g) => ({
      id: g.id,
      titel: g.titel,
      aenderungen: g.plan.aenderungen,
      vorher: g.plan.vorher,
      dokument: g.daten,
    })),
  };
  fs.writeFileSync(datei, JSON.stringify(sicherung, sicherungsReplacer, 1), {flag: 'wx', mode: 0o600});
  console.log(`\nSicherung: ${datei} (${geplant.length} Rezept(e))`);

  // 5. Schreiben: nur die geplanten Felder, nur wenn das Rezept seit dem Lesen unverändert ist.
  const geschrieben = [];
  for (const g of geplant) {
    try {
      await g.snap.ref.update(alsUpdate(g.plan.aenderungen, FieldValue.delete), {lastUpdateTime: g.snap.updateTime});
      geschrieben.push(g);
    } catch (error) {
      fehler.push({id: g.id, titel: g.titel, meldung: error.message || String(error)});
    }
  }
  console.log(`\nGeändert (${geschrieben.length}):`);
  geschrieben.forEach((g) => console.log(`  [geändert]     ${g.titel}`));
  console.log(`Fehler (${fehler.length}):`);
  fehler.forEach((f) => console.log(`  [fehler]       ${f.titel}: ${f.meldung}`));
  if (fehler.length > 0) console.log('\nRezepte mit Fehler: Lauf wiederholen, er setzt dort an, wo er stehen blieb.');
  return fehler.length === 0;
}

async function stelleWiederHer(db, FieldValue, Timestamp, args) {
  console.log(`Migration A, Rückweg · Projekt ${args.projekt} · ${args.apply ? 'SCHREIBMODUS' : 'DRY-RUN, es wird nichts geschrieben'}`);
  const sicherung = JSON.parse(fs.readFileSync(args.wiederherstellen, 'utf8'), sicherungsReviver(Timestamp, db));
  if (sicherung.projekt !== args.projekt) {
    throw new Error(`Sicherung stammt aus Projekt ${sicherung.projekt}, nicht ${args.projekt}`);
  }
  const eintraege = (sicherung.rezepte || []).filter((e) => !args.nur || e.id === args.nur);
  const zurueck = [];
  const uebersprungen = [];
  const fehler = [];
  for (const eintrag of eintraege) {
    try {
      const snap = await db.collection('recipes').doc(eintrag.id).get();
      const plan = planeWiederherstellung(eintrag, snap.exists ? snap.data() : undefined);
      plan.konflikte.forEach((k) => uebersprungen.push({titel: eintrag.titel, grund: k}));
      if (Object.keys(plan.aenderungen).length === 0) continue;
      if (args.apply) {
        await snap.ref.update(alsUpdate(plan.aenderungen, FieldValue.delete), {lastUpdateTime: snap.updateTime});
      }
      zurueck.push({titel: eintrag.titel, felder: Object.keys(plan.aenderungen)});
    } catch (error) {
      fehler.push({titel: eintrag.titel, meldung: error.message || String(error)});
    }
  }
  console.log(`\n${args.apply ? 'Zurückgeschrieben' : 'Würde zurückschreiben'} (${zurueck.length}):`);
  zurueck.forEach((z) => console.log(`  [zurück]       ${z.titel}: ${z.felder.join(', ')}`));
  console.log(`Übersprungen (${uebersprungen.length}):`);
  uebersprungen.forEach((u) => console.log(`  [übersprungen] ${u.titel}: ${u.grund}`));
  console.log(`Fehler (${fehler.length}):`);
  fehler.forEach((f) => console.log(`  [fehler]       ${f.titel}: ${f.meldung}`));
  return fehler.length === 0;
}

async function main() {
  const args = leseArgumente(process.argv.slice(2));
  const {initializeApp} = require('firebase-admin/app');
  const {getFirestore, FieldValue, Timestamp} = require('firebase-admin/firestore');
  initializeApp({projectId: args.projekt});
  const db = getFirestore();
  const ok = args.wiederherstellen ?
    await stelleWiederHer(db, FieldValue, Timestamp, args) :
    await migriere(db, FieldValue, args);
  process.exitCode = ok ? 0 : 1;
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message || error);
    process.exitCode = 1;
  });
}

module.exports = {
  IMPORT_STATUS_FELDER,
  quellenLink,
  planeRezept,
  alsUpdate,
  planeWiederherstellung,
  pruefeSicherungsPfad,
  standardSicherungsPfad,
  sicherungsReplacer,
  sicherungsReviver,
  leseArgumente,
  migriere,
  stelleWiederHer,
};
