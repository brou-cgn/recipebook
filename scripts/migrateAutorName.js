#!/usr/bin/env node
/**
 * Entfernt das alte Feld authorName aus den Rezepten (Tech-Check S39).
 *
 * Der frühere CSV-Import schrieb den Autor als Vor- und Nachnamen in Textform
 * ins Rezept. Die App liest das Feld nicht (sie löst authorId auf), lieferte es
 * aber an Mitglieder, Gäste und Freigabe-Links aus. Seit S39 schreibt der Import
 * es nicht mehr und die Functions halten es zurück (rezeptFuerAusgabe); dieses
 * Skript entfernt es aus dem Bestand.
 *
 * Je Rezept mit dem Feld authorName (auch leer): nur authorName löschen.
 * updatedAt bleibt unverändert, andere Felder werden nicht angefasst. Ein
 * zweiter Lauf findet nichts mehr. Die Ausgabe nennt keine Namen, nur Titel,
 * IDs und Zahlen.
 *
 * Aufruf (Application Default Credentials oder GOOGLE_APPLICATION_CREDENTIALS):
 *   node scripts/migrateAutorName.js --projekt broubook
 *       Dry-Run über alle Rezepte, schreibt nichts
 *   node scripts/migrateAutorName.js --projekt broubook --nur <rezeptId>
 *       Dry-Run für ein Rezept
 *   node scripts/migrateAutorName.js --projekt broubook --nur <rezeptId> --apply
 *       ein Rezept schreiben (vorher Sicherung)
 *   node scripts/migrateAutorName.js --projekt broubook --apply
 *       alle betroffenen Rezepte schreiben (vorher Sicherung)
 *   node scripts/migrateAutorName.js --projekt broubook --wiederherstellen <datei> [--apply]
 *       Rückweg: authorName aus einer Sicherung zurückschreiben
 *
 * Sicherung: Vor jedem Schreiben legt das Skript eine JSON-Datei mit ID, Titel
 * und dem bisherigen authorName je Rezept an, standardmäßig unter
 * ~/recipebook-sicherungen/, sonst mit --sicherung <datei>. Sie enthält die
 * Namen und darf nicht ins Repo: Ein Pfad im Repo wird abgelehnt, eine
 * vorhandene Datei nie überschrieben. Nach der Prüfung des Laufs löschen.
 *
 * Die alten Fassungen im BigQuery-Export (recipes_raw_changelog, Spalten data
 * und old_data) ändert das Skript nicht; die bereinigt S34.
 *
 * Exit-Code 1, wenn ein Rezept nicht geschrieben werden konnte.
 */
const fs = require('fs');
const {
  sicherungsReviver,
  standardSicherungsPfad: gemeinsamerSicherungsPfad,
  schreibeSicherung,
} = require('./migrationGemeinsam');

const FELD = 'authorName';

const hat = (objekt, feld) => Object.prototype.hasOwnProperty.call(objekt || {}, feld);

/**
 * Was die Migration an einem Rezept ändert.
 * @param {Object} rezept - Dokumentdaten
 * @returns {{aktion: 'aendern'|'nichts', vorher: Object, mitName: boolean}}
 */
function planeRezept(rezept) {
  if (!hat(rezept, FELD)) return {aktion: 'nichts', vorher: {}, mitName: false};
  const wert = rezept[FELD];
  const mitName = typeof wert === 'string' ? wert.trim() !== '' : wert !== null && wert !== undefined;
  return {aktion: 'aendern', vorher: {[FELD]: wert}, mitName};
}

/**
 * Rückweg für ein Rezept aus der Sicherung: nur, solange authorName seit der
 * Migration nicht wieder gesetzt wurde.
 * @param {{vorher: Object}} eintrag - aus der Sicherung
 * @param {Object|undefined} aktuell - Dokumentdaten jetzt (undefined: gelöscht)
 * @returns {{setzen: Object|null, konflikt: string|null}}
 */
function planeWiederherstellung(eintrag, aktuell) {
  if (!aktuell) return {setzen: null, konflikt: 'Rezept gibt es nicht mehr'};
  if (hat(aktuell, FELD)) return {setzen: null, konflikt: `${FELD} seit der Migration wieder gesetzt`};
  if (!hat(eintrag && eintrag.vorher, FELD)) return {setzen: null, konflikt: `${FELD} fehlt in der Sicherung`};
  return {setzen: {[FELD]: eintrag.vorher[FELD]}, konflikt: null};
}

function standardSicherungsPfad(jetzt = new Date()) {
  return gemeinsamerSicherungsPfad('autorname', jetzt);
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

async function migriere(db, FieldValue, args) {
  console.log(`authorName entfernen (S39) · Projekt ${args.projekt} · ${args.apply ? 'SCHREIBMODUS' : 'DRY-RUN, es wird nichts geschrieben'}`);
  const rezepte = db.collection('recipes');

  // 1. Kandidaten suchen, nur Titel und authorName lesen.
  let kandidaten;
  let gelesen;
  if (args.nur) {
    const snap = await rezepte.doc(args.nur).get();
    if (!snap.exists) throw new Error(`Rezept ${args.nur} gibt es nicht`);
    kandidaten = [snap.id];
    gelesen = 1;
  } else {
    const snap = await rezepte.select('title', FELD).get();
    gelesen = snap.size;
    kandidaten = snap.docs.filter((d) => planeRezept(d.data()).aktion === 'aendern').map((d) => d.id);
  }

  // 2. Je Kandidat frisch lesen (updateTime für die Vorbedingung beim Schreiben).
  const geplant = [];
  const fehler = [];
  for (const id of kandidaten) {
    try {
      const snap = await rezepte.doc(id).get();
      if (!snap.exists) {
        fehler.push({titel: titelVon(null, id), meldung: 'zwischenzeitlich gelöscht'});
        continue;
      }
      const daten = snap.data();
      const plan = planeRezept(daten);
      if (plan.aktion === 'aendern') geplant.push({id, titel: titelVon(daten, id), snap, plan});
    } catch (error) {
      fehler.push({titel: titelVon(null, id), meldung: error.message || String(error)});
    }
  }

  // 3. Zusammenfassung ohne Namen, gleiche Zahlen im Dry-Run und im Schreibmodus.
  const namen = new Set(geplant.filter((g) => g.plan.mitName).map((g) => String(g.plan.vorher[FELD]).trim()));
  console.log(`\nRezepte gelesen: ${gelesen}`);
  console.log(`Rezepte mit authorName: ${geplant.length} (mit Namen ${geplant.filter((g) => g.plan.mitName).length}, ` +
    `leer ${geplant.filter((g) => !g.plan.mitName).length})`);
  console.log(`Verschiedene Namen: ${namen.size}`);
  console.log(`\nZu ändern (${geplant.length}):`);
  geplant.forEach((g) => console.log(`  [ändern]       ${g.titel}: authorName ${g.plan.mitName ? '' : '(leer) '}entfernen`));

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
  const sicherung = {
    migration: 'authorName entfernen (Tech-Check S39)',
    projekt: args.projekt,
    erstellt: new Date().toISOString(),
    hinweis: 'Enthält Namen von Nutzern. Nicht ins Repo, nach der Prüfung des Laufs löschen. ' +
      'Rückweg: node scripts/migrateAutorName.js --projekt <id> --wiederherstellen <diese Datei> --apply',
    rezepte: geplant.map((g) => ({id: g.id, titel: g.titel, vorher: g.plan.vorher})),
  };
  const datei = schreibeSicherung(args.sicherung || standardSicherungsPfad(), sicherung);
  console.log(`\nSicherung: ${datei} (${geplant.length} Rezept(e))`);

  // 5. Schreiben: nur authorName, nur wenn das Rezept seit dem Lesen unverändert ist.
  const geschrieben = [];
  for (const g of geplant) {
    try {
      await g.snap.ref.update({[FELD]: FieldValue.delete()}, {lastUpdateTime: g.snap.updateTime});
      geschrieben.push(g);
    } catch (error) {
      fehler.push({titel: g.titel, meldung: error.message || String(error)});
    }
  }
  console.log(`\nGeändert (${geschrieben.length}):`);
  geschrieben.forEach((g) => console.log(`  [geändert]     ${g.titel}`));
  console.log(`Fehler (${fehler.length}):`);
  fehler.forEach((f) => console.log(`  [fehler]       ${f.titel}: ${f.meldung}`));
  if (fehler.length > 0) console.log('\nRezepte mit Fehler: Lauf wiederholen, er setzt dort an, wo er stehen blieb.');
  return fehler.length === 0;
}

async function stelleWiederHer(db, Timestamp, args) {
  console.log(`authorName, Rückweg · Projekt ${args.projekt} · ${args.apply ? 'SCHREIBMODUS' : 'DRY-RUN, es wird nichts geschrieben'}`);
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
      if (plan.konflikt) {
        uebersprungen.push({titel: eintrag.titel, grund: plan.konflikt});
        continue;
      }
      if (args.apply) await snap.ref.update(plan.setzen, {lastUpdateTime: snap.updateTime});
      zurueck.push({titel: eintrag.titel});
    } catch (error) {
      fehler.push({titel: eintrag.titel, meldung: error.message || String(error)});
    }
  }
  console.log(`\n${args.apply ? 'Zurückgeschrieben' : 'Würde zurückschreiben'} (${zurueck.length}):`);
  zurueck.forEach((z) => console.log(`  [zurück]       ${z.titel}`));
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
    await stelleWiederHer(db, Timestamp, args) :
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
  FELD,
  planeRezept,
  planeWiederherstellung,
  standardSicherungsPfad,
  leseArgumente,
  migriere,
  stelleWiederHer,
};
