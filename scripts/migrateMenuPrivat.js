#!/usr/bin/env node
/**
 * Trägt das Feld privat in Menüs nach, die es nicht als true/false haben (Tech-Check S38).
 *
 * Die App zeigte ein Menü als öffentlich, wenn privat fehlte oder leer war (!menu.privat).
 * Seit S38 lesen Mitglieder fremde Menüs nur noch mit privat == false (firestore.rules), und
 * die App fragt genau das ab (subscribeToMenus). Ohne das Feld verschwände ein bisher
 * öffentliches Menü für alle außer Autor und Admins. Das Skript schreibt deshalb, was die
 * App bisher angenommen hat:
 * - privat fehlt, ist null oder ein anderer leerer Wert ('' , 0): privat = false
 * - privat ist ein anderer gefüllter Wert (z. B. 'ja', 1): privat = true
 * - privat ist schon true oder false: nichts
 * updatedAt bleibt unverändert, andere Felder werden nicht angefasst. Ein zweiter Lauf
 * findet nichts mehr. Vor dem Deploy der neuen Regeln laufen lassen.
 *
 * Aufruf (Application Default Credentials oder GOOGLE_APPLICATION_CREDENTIALS):
 *   node scripts/migrateMenuPrivat.js --projekt broubook
 *       Dry-Run über alle Menüs, schreibt nichts
 *   node scripts/migrateMenuPrivat.js --projekt broubook --nur <menuId> [--apply]
 *       ein Menü
 *   node scripts/migrateMenuPrivat.js --projekt broubook --apply
 *       alle betroffenen Menüs schreiben (vorher Sicherung)
 *   node scripts/migrateMenuPrivat.js --projekt broubook --wiederherstellen <datei> [--apply]
 *       Rückweg: den alten Wert von privat aus einer Sicherung zurückschreiben
 *
 * Sicherung: Vor jedem Schreiben legt das Skript ID, Name und den bisherigen Wert von privat
 * je Menü als JSON ab, standardmäßig unter ~/recipebook-sicherungen/, sonst mit
 * --sicherung <datei>. Nicht ins Repo (wird abgelehnt), nach der Prüfung löschen.
 *
 * Exit-Code 1, wenn ein Menü nicht geschrieben werden konnte.
 */
const fs = require('fs');
const {
  sicherungsReviver,
  standardSicherungsPfad: gemeinsamerSicherungsPfad,
  schreibeSicherung,
} = require('./migrationGemeinsam');

const FELD = 'privat';

const hat = (objekt, feld) => Object.prototype.hasOwnProperty.call(objekt || {}, feld);

/**
 * Was die Migration an einem Menü ändert.
 * @param {Object} menue - Dokumentdaten
 * @returns {{aktion: 'aendern'|'nichts', setzen?: boolean, vorher: Object}}
 *   vorher: {privat: alter Wert}, leer, wenn das Feld fehlte
 */
function planeMenue(menue) {
  const daten = menue || {};
  const wert = daten[FELD];
  if (wert === true || wert === false) return {aktion: 'nichts', vorher: {}};
  const vorher = hat(daten, FELD) ? {[FELD]: wert} : {};
  return {aktion: 'aendern', setzen: Boolean(wert), vorher};
}

/**
 * Rückweg für ein Menü aus der Sicherung: nur, solange privat noch so ist, wie die
 * Migration es hinterlassen hat.
 * @param {{setzen: boolean, vorher: Object}} eintrag - aus der Sicherung
 * @param {Object|undefined} aktuell - Dokumentdaten jetzt (undefined: gelöscht)
 * @param {function(): *} loeschWert - FieldValue.delete
 * @returns {{update: Object|null, konflikt: string|null}}
 */
function planeWiederherstellung(eintrag, aktuell, loeschWert) {
  if (!aktuell) return {update: null, konflikt: 'Menü gibt es nicht mehr'};
  if (aktuell[FELD] !== eintrag.setzen) return {update: null, konflikt: `${FELD} seit der Migration geändert`};
  const update = {[FELD]: hat(eintrag.vorher, FELD) ? eintrag.vorher[FELD] : loeschWert()};
  return {update, konflikt: null};
}

function standardSicherungsPfad(jetzt = new Date()) {
  return gemeinsamerSicherungsPfad('menue-privat', jetzt);
}

function nameVon(daten, id) {
  return `„${String((daten && daten.name) || '(ohne Namen)')}“ (${id})`;
}

function beschreibe(plan) {
  const alt = hat(plan.vorher, FELD) ? `war ${JSON.stringify(plan.vorher[FELD])}` : 'fehlte';
  return `privat = ${plan.setzen} (${alt})`;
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

async function migriere(db, args) {
  console.log(`privat in Menüs nachtragen (S38) · Projekt ${args.projekt} · ${args.apply ? 'SCHREIBMODUS' : 'DRY-RUN, es wird nichts geschrieben'}`);
  const menues = db.collection('menus');

  let kandidaten;
  let gelesen;
  if (args.nur) {
    const snap = await menues.doc(args.nur).get();
    if (!snap.exists) throw new Error(`Menü ${args.nur} gibt es nicht`);
    kandidaten = [snap.id];
    gelesen = 1;
  } else {
    const snap = await menues.select('name', FELD).get();
    gelesen = snap.size;
    kandidaten = snap.docs.filter((d) => planeMenue(d.data()).aktion === 'aendern').map((d) => d.id);
  }

  const geplant = [];
  const fehler = [];
  for (const id of kandidaten) {
    try {
      const snap = await menues.doc(id).get();
      if (!snap.exists) {
        fehler.push({name: nameVon(null, id), meldung: 'zwischenzeitlich gelöscht'});
        continue;
      }
      const daten = snap.data();
      const plan = planeMenue(daten);
      if (plan.aktion === 'aendern') geplant.push({id, name: nameVon(daten, id), snap, plan});
    } catch (error) {
      fehler.push({name: nameVon(null, id), meldung: error.message || String(error)});
    }
  }

  console.log(`\nMenüs gelesen: ${gelesen}`);
  console.log(`privat nachtragen: ${geplant.length} (öffentlich ${geplant.filter((g) => !g.plan.setzen).length}, ` +
    `privat ${geplant.filter((g) => g.plan.setzen).length})`);
  console.log(`\nZu ändern (${geplant.length}):`);
  geplant.forEach((g) => console.log(`  [ändern]       ${g.name}: ${beschreibe(g.plan)}`));

  if (!args.apply || geplant.length === 0) {
    console.log(`Fehler (${fehler.length}):`);
    fehler.forEach((f) => console.log(`  [fehler]       ${f.name}: ${f.meldung}`));
    if (!args.apply && geplant.length > 0) {
      console.log('\nDRY-RUN: nichts geschrieben. Erst ein Menü mit --nur <id> --apply, dann den Rest mit --apply.');
    } else if (geplant.length === 0) {
      console.log('\nNichts zu ändern.');
    }
    return fehler.length === 0;
  }

  const sicherung = {
    migration: 'privat in Menüs nachtragen (Tech-Check S38)',
    projekt: args.projekt,
    erstellt: new Date().toISOString(),
    hinweis: 'Nicht ins Repo, nach der Prüfung des Laufs löschen. ' +
      'Rückweg: node scripts/migrateMenuPrivat.js --projekt <id> --wiederherstellen <diese Datei> --apply',
    menues: geplant.map((g) => ({id: g.id, name: g.name, setzen: g.plan.setzen, vorher: g.plan.vorher})),
  };
  const datei = schreibeSicherung(args.sicherung || standardSicherungsPfad(), sicherung);
  console.log(`\nSicherung: ${datei} (${geplant.length} Menü(s))`);

  const geschrieben = [];
  for (const g of geplant) {
    try {
      await g.snap.ref.update({[FELD]: g.plan.setzen}, {lastUpdateTime: g.snap.updateTime});
      geschrieben.push(g);
    } catch (error) {
      fehler.push({name: g.name, meldung: error.message || String(error)});
    }
  }
  console.log(`\nGeändert (${geschrieben.length}):`);
  geschrieben.forEach((g) => console.log(`  [geändert]     ${g.name}`));
  console.log(`Fehler (${fehler.length}):`);
  fehler.forEach((f) => console.log(`  [fehler]       ${f.name}: ${f.meldung}`));
  if (fehler.length > 0) console.log('\nMenüs mit Fehler: Lauf wiederholen, er setzt dort an, wo er stehen blieb.');
  return fehler.length === 0;
}

async function stelleWiederHer(db, FieldValue, Timestamp, args) {
  console.log(`privat in Menüs, Rückweg · Projekt ${args.projekt} · ${args.apply ? 'SCHREIBMODUS' : 'DRY-RUN, es wird nichts geschrieben'}`);
  const sicherung = JSON.parse(fs.readFileSync(args.wiederherstellen, 'utf8'), sicherungsReviver(Timestamp, db));
  if (sicherung.projekt !== args.projekt) {
    throw new Error(`Sicherung stammt aus Projekt ${sicherung.projekt}, nicht ${args.projekt}`);
  }
  const eintraege = (sicherung.menues || []).filter((e) => !args.nur || e.id === args.nur);
  const zurueck = [];
  const uebersprungen = [];
  const fehler = [];
  for (const eintrag of eintraege) {
    try {
      const snap = await db.collection('menus').doc(eintrag.id).get();
      const plan = planeWiederherstellung(eintrag, snap.exists ? snap.data() : undefined, FieldValue.delete);
      if (plan.konflikt) {
        uebersprungen.push({name: eintrag.name, grund: plan.konflikt});
        continue;
      }
      if (args.apply) await snap.ref.update(plan.update, {lastUpdateTime: snap.updateTime});
      zurueck.push({name: eintrag.name});
    } catch (error) {
      fehler.push({name: eintrag.name, meldung: error.message || String(error)});
    }
  }
  console.log(`\n${args.apply ? 'Zurückgeschrieben' : 'Würde zurückschreiben'} (${zurueck.length}):`);
  zurueck.forEach((z) => console.log(`  [zurück]       ${z.name}`));
  console.log(`Übersprungen (${uebersprungen.length}):`);
  uebersprungen.forEach((u) => console.log(`  [übersprungen] ${u.name}: ${u.grund}`));
  console.log(`Fehler (${fehler.length}):`);
  fehler.forEach((f) => console.log(`  [fehler]       ${f.name}: ${f.meldung}`));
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
    await migriere(db, args);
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
  planeMenue,
  planeWiederherstellung,
  standardSicherungsPfad,
  leseArgumente,
  migriere,
  stelleWiederHer,
};
