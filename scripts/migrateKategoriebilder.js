#!/usr/bin/env node
/**
 * Migration B der Base64-Bereinigung (Tech-Check P34): entfernt gespeicherte Kategoriebilder aus den Rezepten.
 *
 * Seit PR 2a (#3854) leitet die App das Kategoriebild bei der Anzeige aus der Speisekategorie ab, seit PR 2b (#3859)
 * schreibt sie es nicht mehr ins Rezept. Ältere Rezepte tragen es noch als Base64 in image und images. Je Rezept:
 * - Ein Bild in image oder images, das exakt einem Bild aus categoryImages entspricht, fällt weg. Ohne eigenes Foto
 *   bleiben image '' und images [] (wie beim Speichern in der App). Eigene Fotos bleiben unangetastet; fällt das
 *   Standardbild weg, wird das erste eigene Foto Standard (dieselbe Regel wie ohneGespeicherteKategoriebilder in
 *   src/utils/rezeptBilder.js, Gleichlauf geprüft in src/migrateKategoriebilder.test.js).
 * - Ändert sich dabei das Hauptbild, fällt das Vorschaubild zum Teilen (imageThumbnail) weg, wie beim Speichern in
 *   der App. Die Datei in Storage wird nur gelöscht, wenn sie beim Teilen dieses Rezepts erzeugt wurde
 *   (thumbnails/<Rezept-ID>_…, shareRecipe) und kein anderes Rezept in imageThumbnail auf sie verweist; sonst bleibt
 *   sie und steht mit Grund in der Ausgabe. Gab es im Lauf einen Lesefehler, wird keine Datei gelöscht: Sie steht
 *   als offen im Protokoll, --fortsetzen holt sie nach.
 * - Base64-Bilder ohne Treffer in categoryImages werden nicht geändert, sondern gemeldet. Ein Rezept, das neben einem
 *   Kategoriebild noch so ein Bild trägt, bleibt ganz unverändert und steht unter „gemeldet“.
 * - Unfertige Importe (isTemp) bleiben unverändert.
 *
 * Geschrieben werden nur image, images und imageThumbnail; updatedAt bleibt. Jedes Schreiben setzt voraus, dass das
 * Rezept seit dem Lesen unverändert ist (lastUpdateTime). Ein zweiter Lauf findet nichts mehr.
 *
 * Titelübersetzung: Der Trigger uebersetzeRezeptTitel übersetzt bei jedem Schreiben neu, wenn die Übersetzung veraltet
 * ist. Deshalb zählt das Skript die zu ändernden Rezepte, die noch eine Übersetzung brauchen (dieselbe Regel wie der
 * Trigger, functions/shared/titelUebersetzung.js), und schreibt nur, wenn es 0 sind. Vorher in den Einstellungen
 * „Titelübersetzungen nachtragen“ ausführen.
 *
 * Lesen (Lehren aus Migration A: Die Cloud Shell blieb bei großen Antworten hängen, Läufe wurden mit jedem Rezept
 * langsamer, ein neuer Prozess lief sofort wieder):
 * - Erst die Kategoriebilder einzeln und die Rezeptliste nur mit IDs und kleinen Feldern, dann jedes Rezept einzeln;
 *   mit --nur nur die genannten Rezepte.
 * - Jeder Zugriff hat ein Zeitlimit (Standard 30 s, --zeitlimit <s>) und bis zu 4 Versuche mit wachsender Pause.
 * - Nach jeder Zeitüberschreitung und alle 20 Rezepte kommt ein neuer Firestore-Client mit eigener Verbindung.
 * - Die Entscheidung je Rezept (ohne Bilddaten) landet in einem Zwischenstand. Ein neuer Start liest nur Rezepte neu,
 *   die sich seitdem geändert haben oder noch fehlen. Vor dem Schreiben wird jedes Rezept frisch gelesen.
 *
 * Aufruf (Application Default Credentials oder GOOGLE_APPLICATION_CREDENTIALS):
 *   node scripts/migrateKategoriebilder.js --projekt broubook
 *       Probelauf über alle Rezepte, schreibt nichts
 *   node scripts/migrateKategoriebilder.js --projekt broubook --nur <id>[,<id>…] [--apply]
 *       nur diese Rezepte lesen und (mit --apply, vorher Sicherung) schreiben
 *   node scripts/migrateKategoriebilder.js --projekt broubook --apply
 *       alle betroffenen Rezepte schreiben (vorher Sicherung)
 *   node scripts/migrateKategoriebilder.js --projekt broubook --apply --fortsetzen <ordner>
 *       nach einem Abbruch: in dieselbe Sicherung weiterschreiben, offene Löschungen nachholen
 *   node scripts/migrateKategoriebilder.js --projekt broubook --wiederherstellen <ordner> [--nur <id>,…] [--apply]
 *       Rückweg: Felder und Vorschaubild-Dateien aus der Sicherung zurück
 *   Weitere Schalter: --zeitlimit <s>, --zwischenstand <datei>, --neu (Zwischenstand verwerfen)
 *
 * Sicherung: ein Ordner, standardmäßig ~/recipebook-sicherungen/migration-b-<Zeit>/, sonst --sicherung <ordner>.
 * Vor dem Schreiben eines Rezepts hängt das Skript seine alten Werte an rezepte.jsonl an und legt eine zu löschende
 * Vorschaubild-Datei unter dateien/ ab; protokoll.jsonl hält fest, was geschrieben und gelöscht ist. Der Ordner
 * enthält echte Titel, IDs und Bilder und darf nicht ins (öffentliche) Repo: ein Pfad im Repo wird abgelehnt, ein
 * vorhandener Ordner nie überschrieben (außer mit --fortsetzen), Ordner 700, Dateien 600. Nach der Prüfung löschen.
 * Der Zwischenstand (~/recipebook-sicherungen/migration-b-<projekt>-zwischenstand.jsonl) enthält IDs und
 * Entscheidungen, keine Bilder; auch er gehört nicht ins Repo.
 *
 * Exit-Code 1, wenn ein Rezept nicht gelesen oder geschrieben werden konnte, etwas offen blieb, die Titel-Sperre
 * greift oder der Prozess ohne Abschlusszeile („ENDE: …“) endet.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const {
  REPO_ROOT,
  pruefeSicherungsPfad,
  sicherungsReplacer,
  sicherungsReviver,
  standardSicherungsPfad: gemeinsamerSicherungsPfad,
} = require('./migrationGemeinsam');
const {brauchtTitelUebersetzung} = require('../functions/shared/titelUebersetzung');

const MIGRATION = 'B (Kategoriebilder)';
const REZEPTE = 'recipes';
const KATEGORIEBILDER = 'categoryImages';
const LESE_PAKET = 100;
// Erste Runde: nur IDs und kleine Felder (imageThumbnail ist eine URL, seit Migration A kein Base64 mehr)
const KLEINE_FELDER = Object.freeze(['title', 'isTemp', 'importStatus', 'titelUebersetzung', 'imageThumbnail']);
// Je Rezept einzeln: dazu die Bildfelder
const BILD_FELDER = Object.freeze([...KLEINE_FELDER, 'image', 'images']);
const ZEITLIMIT_S = 30;
const VERSUCHE = 4;
const ERSTE_PAUSE_MS = 2000;
const FORTSCHRITT_ALLE = 25;
const ERNEUERN_ALLE = 20;
const SCHLIESSEN_MS = 5000;
const ZWISCHENSTAND_VERSION = 1;
const SICHERUNG = Object.freeze({info: 'info.json', rezepte: 'rezepte.jsonl', protokoll: 'protokoll.jsonl', dateien: 'dateien'});
// Eigener Verbindungspool je Client. Ohne ihn teilen sich alle Clients die TCP-Verbindung im globalen Pool von
// grpc-js, und ein neuer Client bekäme keine neue Verbindung (am Emulator nachgezählt). firebase-admin reicht die
// Option nicht durch, deshalb db.settings().
const EIGENE_VERBINDUNG = Object.freeze({'grpc.use_local_subchannel_pool': 1});

const hat = (objekt, feld) => Boolean(objekt) && Object.prototype.hasOwnProperty.call(objekt, feld);
const istDatenUrl = (url) => typeof url === 'string' && url.startsWith('data:');
const gleich = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const kb = (text) => Math.max(1, Math.round(Buffer.byteLength(text, 'utf8') / 1024));
const kurzHash = (text) => crypto.createHash('sha256').update(text, 'utf8').digest('hex').slice(0, 12);
const datenTyp = (url) => (/^data:([^;,]+)/.exec(url) || [null, 'data'])[1];
const titelVon = (daten, id) => `„${String((daten && daten.title) || '(ohne Titel)')}“ (${id})`;
const meldung = (fehler) => (fehler && fehler.message) || String(fehler);
// Ohne unref(): Eine Pause muss den Prozess am Leben halten. Sonst beendet sich Node mitten in der Wiederholung mit
// Exit-Code 0, wenn gerade keine Verbindung offen ist. Der Timer endet mit der Pause.
const schlafe = (ms) => new Promise((resolve) => {
  setTimeout(resolve, ms);
});
const nurIds = (nur) => [...new Set(String(nur || '').split(',').map((id) => id.trim()).filter(Boolean))];

// ---------------------------------------------------------------------------
// Planen (ohne Zugriffe, getestet in src/migrateKategoriebilder.test.js)
// ---------------------------------------------------------------------------

/**
 * Kategoriebilder zum exakten Vergleich.
 * @param {Array<{id: string, image?: string, categories?: string[]}>} liste
 * @returns {Map<string, {id: string, categories: string[]}>} Bild (Daten- oder Storage-URL) → Kategoriebild
 */
function kategorieBildIndex(liste) {
  const index = new Map();
  (liste || []).forEach((eintrag) => {
    if (!eintrag || typeof eintrag.image !== 'string' || !eintrag.image || index.has(eintrag.image)) return;
    index.set(eintrag.image, {id: eintrag.id, categories: Array.isArray(eintrag.categories) ? eintrag.categories : []});
  });
  return index;
}

/** Fingerabdruck der Kategoriebilder: Ändern sie sich, gilt der Zwischenstand nicht mehr. */
function kategorieStand(liste) {
  const teile = (liste || [])
    .map((k) => `${k.id}:${typeof k.image === 'string' ? kurzHash(k.image) : '-'}:${(k.categories || []).join('/')}`)
    .sort();
  return crypto.createHash('sha256').update(teile.join('\n')).digest('hex').slice(0, 16);
}

/**
 * Was die Migration an einem Rezept ändert.
 * @param {Object} daten - Rezeptdaten (mindestens BILD_FELDER)
 * @param {Map<string, Object>} kategorieBilder - kategorieBildIndex
 * @returns {{aktion: 'aendern'|'nichts'|'ueberspringen'|'melden', grund?: string,
 *   aenderungen: Object<string, {setzen: *}|{loeschen: true}>, vorher: Object, merkmale: Object}}
 */
function planeRezept(daten, kategorieBilder) {
  const rezept = daten || {};
  const treffer = (url) => typeof url === 'string' && url !== '' && kategorieBilder.has(url);
  const image = typeof rezept.image === 'string' ? rezept.image : '';
  const liste = Array.isArray(rezept.images) ? rezept.images : [];
  const istObjekt = (bild) => Boolean(bild) && typeof bild === 'object' && !Array.isArray(bild);
  const istKategorieEintrag = (bild) => istObjekt(bild) && (bild.kategoriebild === true || treffer(bild.url));

  const base64OhneTreffer = [];
  const melde = (feld, url) => base64OhneTreffer.push({feld, typ: datenTyp(url), kb: kb(url), hash: kurzHash(url)});
  if (istDatenUrl(image) && !treffer(image)) melde('image', image);
  liste.forEach((bild, i) => {
    if (!istObjekt(bild)) return;
    if (istDatenUrl(bild.url) && !treffer(bild.url)) melde(`images[${i}].url`, bild.url);
    if (istDatenUrl(bild.thumbnailUrl) && !treffer(bild.thumbnailUrl)) melde(`images[${i}].thumbnailUrl`, bild.thumbnailUrl);
  });

  const kategorieImImage = treffer(image);
  const kategorieEintraege = liste.filter(istKategorieEintrag);
  const eigene = liste.filter((bild) => istObjekt(bild) && !istKategorieEintrag(bild));
  const unbekannt = liste.some((bild) => !istObjekt(bild) || typeof bild.url !== 'string');
  const kategorien = new Set();
  [kategorieImImage ? image : null, ...kategorieEintraege.map((bild) => bild.url)].forEach((url) => {
    const bild = url && kategorieBilder.get(url);
    if (bild) kategorien.add(bild.categories.length > 0 ? bild.categories.join('/') : bild.id);
  });
  const merkmale = {
    kategoriebild: kategorieImImage || kategorieEintraege.length > 0,
    kategorien: [...kategorien],
    eigenesFoto: eigene.length > 0 || (image !== '' && !kategorieImImage),
    ohneBild: image === '' && liste.length === 0,
    base64OhneTreffer,
  };

  if (!merkmale.kategoriebild) return {aktion: 'nichts', aenderungen: {}, vorher: {}, merkmale};
  if (rezept.isTemp === true) {
    return {aktion: 'ueberspringen', grund: 'unfertiger Import (isTemp)', aenderungen: {}, vorher: {}, merkmale};
  }
  if (unbekannt) return {aktion: 'melden', grund: 'images in unbekanntem Format', aenderungen: {}, vorher: {}, merkmale};
  if (base64OhneTreffer.length > 0) {
    return {aktion: 'melden', grund: 'enthält auch Base64 ohne Treffer in categoryImages', aenderungen: {}, vorher: {}, merkmale};
  }

  const mitStandard = eigene.length === 0 || eigene.some((bild) => bild.isDefault) ?
    eigene :
    eigene.map((bild, index) => ({...bild, isDefault: index === 0}));
  const standard = mitStandard.find((bild) => bild.isDefault) || mitStandard[0];
  const neuesImage = (standard && standard.url) || (kategorieImImage ? '' : image);
  const aenderungen = {image: {setzen: neuesImage}, images: {setzen: mitStandard}};
  // Wie vorschaubildVeraltet in der App: das Teilen-Vorschaubild gehört zum alten Hauptbild
  if (hat(rezept, 'imageThumbnail') && neuesImage !== image) aenderungen.imageThumbnail = {loeschen: true};

  const vorher = {};
  Object.keys(aenderungen).forEach((feld) => {
    if (hat(rezept, feld)) vorher[feld] = rezept[feld];
  });
  return {aktion: 'aendern', aenderungen, vorher, merkmale};
}

/** Die Entscheidung je Rezept ohne Bilddaten: für Zusammenfassung und Zwischenstand. */
function kurzPlan(plan) {
  return {
    aktion: plan.aktion,
    ...(plan.grund ? {grund: plan.grund} : {}),
    felder: Object.keys(plan.aenderungen || {}),
    merkmale: plan.merkmale,
  };
}

/** Firestore-Update aus den geplanten Änderungen (nur diese Felder, kein updatedAt). */
function alsUpdate(aenderungen, loeschWert) {
  const update = {};
  Object.entries(aenderungen).forEach(([feld, aenderung]) => {
    update[feld] = aenderung.loeschen ? loeschWert() : aenderung.setzen;
  });
  return update;
}

/** Stehen die Felder, die die Migration ändert, noch auf dem alten Stand? */
function nochWieVorher(daten, {aenderungen, vorher}) {
  return Object.keys(aenderungen || {}).every((feld) => (hat(vorher, feld) ?
    hat(daten, feld) && gleich(daten[feld], vorher[feld]) :
    !hat(daten, feld)));
}

/** Steht im Rezept, was die Migration schreiben wollte? */
function entsprichtZiel(daten, aenderungen) {
  return Object.entries(aenderungen).every(([feld, aenderung]) => (aenderung.loeschen ?
    !hat(daten, feld) :
    hat(daten, feld) && gleich(daten[feld], aenderung.setzen)));
}

/**
 * Datei in Storage hinter einer URL (Download-URL von Firebase oder öffentliche URL von Cloud Storage).
 * @param {string} url
 * @returns {{bucket: string, pfad: string}|null}
 */
function storageOrt(url) {
  if (typeof url !== 'string' || !/^https?:\/\//i.test(url)) return null;
  let adresse;
  try {
    adresse = new URL(url);
  } catch {
    return null;
  }
  const firebase = /^\/v0\/b\/([^/]+)\/o\/([^/]+)$/.exec(adresse.pathname);
  if (firebase && ['firebasestorage.googleapis.com', '127.0.0.1', 'localhost'].includes(adresse.hostname)) {
    return {bucket: decodeURIComponent(firebase[1]), pfad: decodeURIComponent(firebase[2])};
  }
  if (adresse.hostname === 'storage.googleapis.com') {
    const [bucket, ...teile] = adresse.pathname.slice(1).split('/');
    if (bucket && teile.length > 0 && teile.join('/')) return {bucket, pfad: decodeURIComponent(teile.join('/'))};
  }
  return null;
}

const ortSchluessel = (ort) => `${ort.bucket}/${ort.pfad}`;

/** Storage-Dateien, auf die ein Rezept verweist (image, images[].url/thumbnailUrl, imageThumbnail). */
function storageVerweise(daten) {
  const verweise = [];
  const merke = (url, feld) => {
    const ort = storageOrt(url);
    if (ort) verweise.push({schluessel: ortSchluessel(ort), feld});
  };
  if (daten) {
    merke(daten.image, 'image');
    if (Array.isArray(daten.images)) {
      daten.images.forEach((bild, i) => {
        if (bild && typeof bild === 'object') {
          merke(bild.url, `images[${i}].url`);
          merke(bild.thumbnailUrl, `images[${i}].thumbnailUrl`);
        } else {
          merke(bild, `images[${i}]`);
        }
      });
    }
    merke(daten.imageThumbnail, 'imageThumbnail');
  }
  return verweise;
}

/**
 * Verweisverzeichnis: Storage-Datei → ['<id>:<feld>', …]. Aus der kleinen Rezeptliste sind das die Vorschaubilder
 * (imageThumbnail) aller Rezepte, auch wenn mit --nur nur einzelne Rezepte ganz gelesen werden.
 */
function verweisIndex(rezepte) {
  const index = new Map();
  rezepte.forEach(({id, daten}) => {
    storageVerweise(daten).forEach(({schluessel, feld}) => {
      if (!index.has(schluessel)) index.set(schluessel, []);
      index.get(schluessel).push(`${id}:${feld}`);
    });
  });
  return index;
}

/**
 * Was mit der Datei eines wegfallenden Vorschaubilds geschieht.
 * @param {string} id - Rezept
 * @param {string} url - imageThumbnail
 * @param {Map<string, string[]>} verweise - verweisIndex
 * @returns {{art: 'loeschen'|'behalten'|'keine', grund?: string, ort?: {bucket: string, pfad: string}}}
 */
function dateiEntscheidung(id, url, verweise) {
  const ort = storageOrt(url);
  if (!ort) return {art: 'keine', grund: istDatenUrl(url) ? 'Base64, keine Datei' : 'keine Storage-Adresse'};
  if (!ort.pfad.startsWith(`thumbnails/${id}_`)) return {art: 'behalten', grund: `nicht beim Teilen dieses Rezepts erzeugt (${ort.pfad})`, ort};
  const andere = (verweise.get(ortSchluessel(ort)) || []).filter((verweis) => verweis !== `${id}:imageThumbnail`);
  if (andere.length > 0) return {art: 'behalten', grund: `auch verwendet von ${andere.slice(0, 3).join(', ')}`, ort};
  return {art: 'loeschen', ort};
}

/**
 * Rückweg für ein Rezept aus der Sicherung, alles oder nichts: nur wenn alle Felder noch so sind, wie die Migration
 * sie hinterlassen hat; sonst Konflikt und keine Änderung.
 * @param {{aenderungen: Object, vorher: Object}} eintrag
 * @param {Object|undefined} aktuell - Dokumentdaten jetzt (undefined: gelöscht)
 * @returns {{aenderungen: Object, konflikte: string[]}}
 */
function planeWiederherstellung(eintrag, aktuell) {
  if (!aktuell) return {aenderungen: {}, konflikte: ['Rezept gibt es nicht mehr']};
  const konflikte = [];
  const aenderungen = {};
  Object.entries(eintrag.aenderungen || {}).forEach(([feld, aenderung]) => {
    const unveraendert = aenderung.loeschen ? !hat(aktuell, feld) : hat(aktuell, feld) && gleich(aktuell[feld], aenderung.setzen);
    if (!unveraendert) konflikte.push(`${feld} seit der Migration geändert`);
    aenderungen[feld] = hat(eintrag.vorher || {}, feld) ? {setzen: eintrag.vorher[feld]} : {loeschen: true};
  });
  return konflikte.length > 0 ? {aenderungen: {}, konflikte} : {aenderungen, konflikte};
}

// ---------------------------------------------------------------------------
// Zeitlimit, Wiederholung, Verbindung, Abschluss
// ---------------------------------------------------------------------------

class Zeitueberschreitung extends Error {}
/** Ein Lesezugriff ist auch nach allen Versuchen gescheitert. */
class Lesefehler extends Error {}

/** Wie versprechen, aber höchstens ms lang; der Timer wird danach gelöscht. */
function mitZeitlimit(versprechen, ms, was) {
  let timer;
  const zeit = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Zeitueberschreitung(`${was}: keine Antwort nach ${Math.round(ms / 1000)} s`)), ms);
  });
  return Promise.race([versprechen, zeit]).finally(() => clearTimeout(timer));
}

// gRPC-Codes (Firestore) und HTTP-Status (Storage), bei denen ein neuer Versuch sinnvoll ist
const WIEDERHOLBAR = new Set([
  4, 8, 10, 13, 14, 'DEADLINE_EXCEEDED', 'RESOURCE_EXHAUSTED', 'ABORTED', 'INTERNAL', 'UNAVAILABLE',
  408, 429, 500, 502, 503, 504, 'ECONNRESET', 'ETIMEDOUT', 'ECONNREFUSED', 'EAI_AGAIN', 'EPIPE', 'ENOTFOUND',
]);
const istWiederholbar = (fehler) => fehler instanceof Zeitueberschreitung || WIEDERHOLBAR.has(fehler && fehler.code);
const istVorbedingung = (fehler) => Boolean(fehler) && (fehler.code === 9 || fehler.code === 'FAILED_PRECONDITION');
const istNichtGefunden = (fehler) => Boolean(fehler) && (fehler.code === 404 || fehler.code === 5 || fehler.code === 'NOT_FOUND');

/**
 * Führt aufgabe mit Zeitlimit aus und wiederholt sie bei Zeitüberschreitung oder vorübergehendem Fehler. Nach einer
 * Zeitüberschreitung ruft sie u.nachZeitueberschreitung (neue Verbindung); aufgabe holt sich den Client deshalb bei
 * jedem Versuch neu.
 * @param {string} was - für die Ausgabe
 * @param {function(): Promise<*>} aufgabe
 * @param {{zeitlimitMs: number, versuche: number, pauseMs: number, schlafe: Function, log: Function,
 *   nachZeitueberschreitung?: Function}} u
 */
async function mitWiederholung(was, aufgabe, u) {
  for (let versuch = 1; ; versuch += 1) {
    try {
      return await mitZeitlimit(Promise.resolve().then(aufgabe), u.zeitlimitMs, was);
    } catch (fehler) {
      if (versuch >= u.versuche || !istWiederholbar(fehler)) throw fehler;
      const warten = u.pauseMs * 2 ** (versuch - 1);
      u.log(`  ${was}: ${meldung(fehler)} – Versuch ${versuch + 1}/${u.versuche} in ${Math.round(warten / 1000)} s`);
      if (fehler instanceof Zeitueberschreitung && u.nachZeitueberschreitung) u.nachZeitueberschreitung(was);
      await u.schlafe(warten);
    }
  }
}

/** Lesen mit Wiederholung; scheitert es endgültig, ist es ein Lesefehler. */
async function lies(was, aufgabe, u) {
  try {
    return await mitWiederholung(was, aufgabe, u);
  } catch (fehler) {
    throw fehler instanceof Lesefehler ? fehler : Object.assign(new Lesefehler(meldung(fehler)), {ursache: fehler});
  }
}

/**
 * Firestore-Verbindung, die sich erneuern lässt: nach einer Zeitüberschreitung und alle u.erneuernAlle Rezepte ein
 * neuer Client (neuerClient), der alte wird mit Zeitlimit im Hintergrund geschlossen.
 * @param {function(): {db: Object, schliesse: function(): Promise<void>}} neuerClient
 * @param {{erneuernAlle: number, log: Function}} u
 */
function neueVerbindung(neuerClient, u) {
  let client = neuerClient();
  let nummer = 1;
  let seitErneuerung = 0;
  let nachZeit = 0;
  const schliessend = [];
  const schliesse = (alt) => {
    schliessend.push(mitZeitlimit(Promise.resolve().then(() => alt.schliesse()), SCHLIESSEN_MS, 'Verbindung schließen').catch(() => {}));
  };
  const erneuere = () => {
    const alt = client;
    client = neuerClient();
    nummer += 1;
    seitErneuerung = 0;
    schliesse(alt);
  };
  return {
    get db() {
      return client.db;
    },
    get nummer() {
      return nummer;
    },
    nachZeitueberschreitung(was) {
      erneuere();
      nachZeit += 1;
      u.log(`  Neue Verbindung ${nummer} nach Zeitüberschreitung (${was})`);
    },
    nachRezept() {
      seitErneuerung += 1;
      if (seitErneuerung >= u.erneuernAlle) erneuere();
    },
    bericht() {
      return `Verbindungen: ${nummer} (neu alle ${u.erneuernAlle} Rezepte und nach jeder Zeitüberschreitung, davon ${nachZeit} nach Zeitüberschreitung)`;
    },
    async beende() {
      schliesse(client);
      await Promise.all(schliessend);
    },
  };
}

/**
 * Exit-Code 1, wenn der Prozess ohne Abschlusszeile endet: Die Ereignisschleife läuft leer (etwa eine verlorene
 * Pause) oder jemand ruft process.exit(0), bevor schliesseAb kam.
 * @param {NodeJS.Process} prozess
 * @param {function(string): void} melde - für die Abbruchmeldung (stderr)
 * @returns {{schliesseAb: function(boolean, Function): void}}
 */
function ueberwacheAbschluss(prozess = process, melde = (text) => console.error(text)) {
  let abgeschlossen = false;
  // 'exit' kommt bei leerer Ereignisschleife ebenso wie bei process.exit(0); ein dort gesetzter
  // exitCode gilt. Exit-Codes ungleich 0 bleiben, wie sie sind.
  prozess.on('exit', (code) => {
    if (abgeschlossen || code !== 0) return;
    melde('\nABBRUCH: Das Skript endete ohne Abschlusszeile. Exit-Code 1. Denselben Aufruf neu starten ' +
      '(der Zwischenstand bleibt), nach einem Schreiblauf mit --fortsetzen <Sicherungsordner>.');
    prozess.exitCode = 1;
  });
  return {
    schliesseAb(ok, log) {
      abgeschlossen = true;
      log(`\nENDE: ${ok ? 'fertig, ohne Fehler' : 'fertig, mit Fehlern oder Offenem (Exit-Code 1)'}`);
    },
  };
}

// ---------------------------------------------------------------------------
// Lesen (der Client wird bei jedem Versuch neu geholt, er kann inzwischen erneuert sein)
// ---------------------------------------------------------------------------

/** Updatezeit als Text, zum Vergleich mit dem Zwischenstand (Firestore-Timestamp oder Testwert). */
function zeitSchluessel(zeit) {
  if (zeit && typeof zeit.seconds === 'number' && typeof zeit.nanoseconds === 'number') {
    return `${zeit.seconds}.${String(zeit.nanoseconds).padStart(9, '0')}`;
  }
  return zeit === undefined || zeit === null ? null : String(zeit);
}

async function leseKategorieBilder(z, u) {
  // select() ohne Felder: nur die IDs; danach jedes Bild einzeln
  const ids = await lies('Kategoriebilder auflisten',
    async () => (await z.verbindung.db.collection(KATEGORIEBILDER).select().get()).docs.map((d) => d.id), u);
  const liste = [];
  for (const id of ids) {
    const [snap] = await lies(`Kategoriebild ${id}`, () => {
      const db = z.verbindung.db;
      return db.getAll(db.collection(KATEGORIEBILDER).doc(id), {fieldMask: ['image', 'categories']});
    }, u);
    if (snap && snap.exists) liste.push({id, ...snap.data()});
  }
  return liste;
}

/** Alle Rezepte mit ID, Updatezeit und kleinen Feldern, seitenweise. */
async function leseRezeptListe(z, u) {
  const liste = [];
  let letzte = null;
  for (;;) {
    const ab = letzte;
    const seite = await lies(`Rezeptliste ab ${ab || 'Anfang'}`, () => {
      let abfrage = z.verbindung.db.collection(REZEPTE).orderBy(z.FieldPath.documentId()).select(...KLEINE_FELDER).limit(LESE_PAKET);
      if (ab) abfrage = abfrage.startAfter(ab);
      return abfrage.get();
    }, u);
    seite.docs.forEach((d) => liste.push({id: d.id, daten: d.data(), zeit: zeitSchluessel(d.updateTime)}));
    u.log(`  Rezeptliste: ${liste.length}`);
    if (seite.docs.length < LESE_PAKET) return liste;
    letzte = seite.docs[seite.docs.length - 1].id;
  }
}

async function leseRezept(z, id, u) {
  const [snap] = await lies(`Rezept ${id}`, () => {
    const db = z.verbindung.db;
    return db.getAll(db.collection(REZEPTE).doc(id), {fieldMask: [...BILD_FELDER]});
  }, u);
  return snap;
}

// ---------------------------------------------------------------------------
// Dateien: Sicherung, Protokoll, Zwischenstand
// ---------------------------------------------------------------------------

function standardSicherungsOrdner(jetzt = new Date()) {
  return gemeinsamerSicherungsPfad('migration-b', jetzt).replace(/\.json$/, '');
}

function standardZwischenstand(projekt) {
  return path.join(path.dirname(gemeinsamerSicherungsPfad('migration-b')), `migration-b-${projekt}-zwischenstand.jsonl`);
}

/** Legt den Sicherungsordner an: außerhalb des Repos, 700, nie einen vorhandenen. */
function legeSicherungAn(ordner, info, repoRoot = REPO_ROOT) {
  const absolut = pruefeSicherungsPfad(ordner, repoRoot);
  fs.mkdirSync(path.dirname(absolut), {recursive: true, mode: 0o700});
  fs.mkdirSync(absolut, {mode: 0o700});
  fs.mkdirSync(path.join(absolut, SICHERUNG.dateien), {mode: 0o700});
  fs.writeFileSync(path.join(absolut, SICHERUNG.info), JSON.stringify(info, null, 1), {flag: 'wx', mode: 0o600});
  return absolut;
}

/**
 * Hängt eine Zeile an und wartet, bis sie auf der Platte ist. Endet die Datei nach einem Abbruch mitten in einer
 * Zeile, beginnt die neue Zeile trotzdem in einer eigenen Zeile.
 */
function haengeAn(datei, eintrag) {
  const fd = fs.openSync(datei, 'a+', 0o600);
  try {
    const groesse = fs.fstatSync(fd).size;
    let anfang = '';
    if (groesse > 0) {
      const letztes = Buffer.alloc(1);
      fs.readSync(fd, letztes, 0, 1, groesse - 1);
      if (letztes[0] !== 0x0a) anfang = '\n';
    }
    fs.writeSync(fd, `${anfang}${JSON.stringify(eintrag, sicherungsReplacer)}\n`);
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
}

/**
 * Liest eine JSONL-Datei. Eine unvollständige Zeile (Abbruch mitten im Schreiben) wird übersprungen: Sicherung und
 * Zwischenstand werden vor dem Schreiben angehängt, eine abgeschnittene Zeile gehört also zu nichts Geschriebenem.
 */
function leseZeilen(datei, reviver, u) {
  if (!fs.existsSync(datei)) return [];
  const zeilen = [];
  let unvollstaendig = 0;
  fs.readFileSync(datei, 'utf8').split('\n').forEach((zeile) => {
    if (!zeile.trim()) return;
    try {
      zeilen.push(JSON.parse(zeile, reviver));
    } catch {
      unvollstaendig += 1;
    }
  });
  if (unvollstaendig > 0 && u) u.log(`  Hinweis: ${unvollstaendig} unvollständige Zeile(n) in ${datei} übersprungen (Abbruch beim Schreiben)`);
  return zeilen;
}

function oeffneSicherung(ordner, projekt, repoRoot = REPO_ROOT) {
  const absolut = pruefeSicherungsPfad(ordner, repoRoot);
  const infoDatei = path.join(absolut, SICHERUNG.info);
  if (!fs.existsSync(infoDatei)) throw new Error(`Keine Sicherung von Migration B: ${absolut}`);
  const info = JSON.parse(fs.readFileSync(infoDatei, 'utf8'));
  if (info.migration !== MIGRATION) throw new Error(`Keine Sicherung von Migration B: ${absolut}`);
  if (info.projekt !== projekt) throw new Error(`Sicherung stammt aus Projekt ${info.projekt}, nicht ${projekt}`);
  return absolut;
}

/**
 * Zwischenstand der Prüfung: je Rezept Updatezeit und Entscheidung, keine Bilddaten. Gilt nur für dasselbe Projekt
 * und dieselben Kategoriebilder; --neu verwirft ihn.
 * @returns {{datei: string, eintraege: Map<string, {id: string, zeit: string, plan: Object}>}}
 */
function oeffneZwischenstand(args, kopf, u) {
  const datei = pruefeSicherungsPfad(args.zwischenstand || standardZwischenstand(args.projekt), u.repoRoot);
  fs.mkdirSync(path.dirname(datei), {recursive: true, mode: 0o700});
  const eintraege = new Map();
  if (!args.neu && fs.existsSync(datei)) {
    const [erste, ...rest] = leseZeilen(datei, undefined, u);
    const passt = Boolean(erste) && erste.art === 'kopf' && ['migration', 'projekt', 'kategorieStand', 'version'].every((k) => erste[k] === kopf[k]);
    if (passt) {
      rest.forEach((eintrag) => eintraege.set(eintrag.id, eintrag));
      u.log(`Zwischenstand: ${datei} (${eintraege.size} Rezepte)`);
      return {datei, eintraege};
    }
    u.log(`Zwischenstand ${datei} passt nicht (anderes Projekt oder geänderte Kategoriebilder): neu begonnen`);
  }
  fs.writeFileSync(datei, `${JSON.stringify(kopf)}\n`, {mode: 0o600});
  fs.chmodSync(datei, 0o600);
  u.log(`Zwischenstand: ${datei} (neu)`);
  return {datei, eintraege};
}

function dateiName(id, pfad) {
  return `${id}_${crypto.createHash('sha256').update(pfad).digest('hex').slice(0, 8)}_${path.basename(pfad).replace(/[^\w.-]/g, '_')}`;
}

// ---------------------------------------------------------------------------
// Migration
// ---------------------------------------------------------------------------

function beschreibe(plan, datei) {
  const teile = [`Kategoriebild (${plan.merkmale.kategorien.join(', ') || '?'}) entfernen`];
  teile.push(plan.merkmale.eigenesFoto ? 'eigenes Foto bleibt Hauptbild' : 'danach ohne gespeichertes Bild');
  if (plan.felder.includes('imageThumbnail')) {
    if (!datei || datei.art === 'keine') teile.push(`Vorschaubild entfernen (${(datei && datei.grund) || 'keine Datei'})`);
    else if (datei.art === 'loeschen') teile.push('Vorschaubild entfernen, Datei löschen');
    else teile.push(`Vorschaubild entfernen, Datei bleibt: ${datei.grund}`);
  }
  return teile.join('; ');
}

const base64Text = (liste) => liste.map((b) => `${b.feld} ${b.typ} ${b.kb} KB #${b.hash}`).join(', ');

/** Liest und plant (mit --nur nur die genannten Rezepte); schreibt nichts außer dem Zwischenstand. */
async function analysiere(z, args, u) {
  const kategorieListe = await leseKategorieBilder(z, u);
  const kategorieBilder = kategorieBildIndex(kategorieListe);
  u.log(`Kategoriebilder in categoryImages: ${kategorieBilder.size}`);
  if (kategorieBilder.size === 0) throw new Error('Keine Kategoriebilder gelesen: falsches Projekt? Abbruch, nichts geschrieben.');

  const liste = await leseRezeptListe(z, u);
  u.log(`Rezeptliste (IDs und kleine Felder): ${liste.length} · Titelübersetzung veraltet: ` +
    `${liste.filter((r) => brauchtTitelUebersetzung(r.daten)).length}`);
  const nur = nurIds(args.nur);
  const fehlend = nur.filter((id) => !liste.some((r) => r.id === id));
  if (fehlend.length > 0) throw new Error(`Rezept ${fehlend.join(', ')} gibt es nicht`);
  const zuPruefen = nur.length > 0 ? liste.filter((r) => nur.includes(r.id)) : liste;

  // Verweise auf Storage-Dateien aus imageThumbnail der ganzen kleinen Liste, auch mit --nur vollständig
  const verweise = verweisIndex(liste);
  const zwischenstand = oeffneZwischenstand(args, {
    art: 'kopf', migration: MIGRATION, projekt: args.projekt, kategorieStand: kategorieStand(kategorieListe), version: ZWISCHENSTAND_VERSION,
  }, u);

  const eintraege = [];
  const fehler = [];
  let gelesen = 0;
  let uebernommen = 0;
  for (const [i, r] of zuPruefen.entries()) {
    const titel = titelVon(r.daten, r.id);
    const gemerkt = zwischenstand.eintraege.get(r.id);
    let plan = null;
    if (gemerkt && r.zeit !== null && gemerkt.zeit === r.zeit) {
      plan = gemerkt.plan;
      uebernommen += 1;
    } else {
      try {
        const snap = await leseRezept(z, r.id, u);
        gelesen += 1;
        z.verbindung.nachRezept();
        if (snap && snap.exists) {
          plan = kurzPlan(planeRezept(snap.data(), kategorieBilder));
          haengeAn(zwischenstand.datei, {id: r.id, zeit: zeitSchluessel(snap.updateTime), plan});
        } else {
          u.log(`  ${titel}: inzwischen gelöscht, übersprungen`);
        }
      } catch (error) {
        fehler.push({id: r.id, titel, meldung: meldung(error)});
      }
    }
    if (plan) {
      eintraege.push({
        id: r.id,
        titel,
        plan,
        datei: plan.felder.includes('imageThumbnail') ? dateiEntscheidung(r.id, r.daten.imageThumbnail, verweise) : null,
        titelVeraltet: brauchtTitelUebersetzung(r.daten),
      });
    }
    if ((i + 1) % FORTSCHRITT_ALLE === 0 || i + 1 === zuPruefen.length) {
      u.log(`  [${i + 1}/${zuPruefen.length}] geprüft (einzeln gelesen ${gelesen}, aus dem Zwischenstand ${uebernommen}, Verbindung ${z.verbindung.nummer})`);
    }
  }
  return {kategorieBilder, liste, nur, eintraege, verweise, fehler, gelesen, uebernommen};
}

function gibZusammenfassungAus(analyse, auswahl, u) {
  const {eintraege, liste, fehler, kategorieBilder, nur} = analyse;
  const mit = (pruefung) => eintraege.filter(pruefung);
  const kategorie = mit((e) => e.plan.merkmale.kategoriebild);
  const ohneBild = mit((e) => !e.plan.merkmale.kategoriebild && e.plan.merkmale.ohneBild);
  const nurEigene = mit((e) => !e.plan.merkmale.kategoriebild && !e.plan.merkmale.ohneBild);
  const geplant = mit((e) => e.plan.aktion === 'aendern');
  const uebersprungen = mit((e) => e.plan.aktion === 'ueberspringen');
  const gemeldet = mit((e) => e.plan.aktion === 'melden');
  const base64 = mit((e) => e.plan.merkmale.base64OhneTreffer.length > 0);
  const vorschau = geplant.filter((e) => e.plan.felder.includes('imageThumbnail'));
  const zaehleDatei = (art) => vorschau.filter((e) => e.datei && e.datei.art === art).length;
  const sperre = auswahl.filter((e) => e.titelVeraltet);

  u.log(`\nKategoriebilder: ${kategorieBilder.size} · Rezeptliste: ${liste.length} · geprüft: ${eintraege.length}` +
    `${nur.length > 0 ? ` (nur ${nur.join(', ')})` : ''} · einzeln gelesen: ${analyse.gelesen} · ` +
    `aus dem Zwischenstand: ${analyse.uebernommen} · Lesefehler: ${fehler.length}`);
  u.log(`Rezepte geprüft: ${eintraege.length}`);
  u.log(`  mit gespeichertem Kategoriebild: ${kategorie.length} (davon mit eigenem Foto daneben: ${kategorie.filter((e) => e.plan.merkmale.eigenesFoto).length})`);
  u.log(`  nur mit eigenem Foto: ${nurEigene.length}`);
  u.log(`  ohne Bild: ${ohneBild.length}`);
  u.log(`Zu ändern: ${geplant.length}`);
  u.log(`  Vorschaubild (imageThumbnail) entfernen: ${vorschau.length} (Datei löschen ${zaehleDatei('loeschen')}, ` +
    `Datei bleibt ${zaehleDatei('behalten')}, ohne Storage-Datei ${zaehleDatei('keine')})`);
  u.log(`Unfertige Importe (isTemp), übersprungen: ${uebersprungen.length}`);
  u.log(`Nicht geändert, nur gemeldet: ${gemeldet.length}`);
  u.log(`Base64 ohne Treffer in categoryImages (nicht geändert): ${base64.length} Rezept(e)`);
  u.log(`Titelübersetzung veraltet: ${sperre.length} der zu schreibenden Rezepte (alle Rezepte: ` +
    `${liste.filter((r) => brauchtTitelUebersetzung(r.daten)).length})`);

  u.log(`\nZu ändern (${geplant.length}):`);
  geplant.forEach((e) => u.log(`  [ändern]       ${e.titel}: ${beschreibe(e.plan, e.datei)}`));
  u.log(`Übersprungen (${uebersprungen.length}):`);
  uebersprungen.forEach((e) => u.log(`  [übersprungen] ${e.titel}: ${e.plan.grund}`));
  u.log(`Gemeldet, nicht geändert (${gemeldet.length}):`);
  gemeldet.forEach((e) => u.log(`  [melden]       ${e.titel}: ${e.plan.grund}${e.plan.merkmale.base64OhneTreffer.length ? ` – ${base64Text(e.plan.merkmale.base64OhneTreffer)}` : ''}`));
  u.log(`Base64 ohne Treffer in categoryImages (${base64.length}):`);
  base64.forEach((e) => u.log(`  [base64]       ${e.titel}: ${base64Text(e.plan.merkmale.base64OhneTreffer)}`));
  u.log(`Titelübersetzung veraltet unter den zu schreibenden (${sperre.length}):`);
  sperre.forEach((e) => u.log(`  [übersetzung]  ${e.titel}`));
  u.log(`Lesefehler (${fehler.length}):`);
  fehler.forEach((f) => u.log(`  [fehler]       ${f.titel}: ${f.meldung}`));
  return {geplant, sperre};
}

async function loescheDatei(z, eintrag, ordner, u) {
  const {bucket, pfad} = eintrag.datei.ort;
  const schluessel = ortSchluessel(eintrag.datei.ort);
  try {
    await mitWiederholung(`Datei ${pfad} löschen`, async () => {
      try {
        await z.storage.bucket(bucket).file(pfad).delete();
      } catch (fehler) {
        if (!istNichtGefunden(fehler)) throw fehler;
      }
    }, u);
    haengeAn(path.join(ordner, SICHERUNG.protokoll), {id: eintrag.id, schritt: 'datei-geloescht', schluessel, zeit: new Date().toISOString()});
    return true;
  } catch (fehler) {
    haengeAn(path.join(ordner, SICHERUNG.protokoll), {id: eintrag.id, schritt: 'datei-fehler', schluessel, meldung: meldung(fehler)});
    u.log(`  [fehler]       ${eintrag.titel}: Datei ${pfad} nicht gelöscht (${meldung(fehler)}); mit --fortsetzen nachholen`);
    return false;
  }
}

/** Holt Löschungen nach, die ein früherer Lauf nicht geschafft oder wegen eines Lesefehlers zurückgestellt hat. */
async function holeLoeschungenNach(z, ordner, analyse, lauf, u) {
  const eintraege = leseZeilen(path.join(ordner, SICHERUNG.rezepte), undefined, u);
  const protokoll = leseZeilen(path.join(ordner, SICHERUNG.protokoll), undefined, u);
  const geloescht = new Set(protokoll.filter((p) => p.schritt === 'datei-geloescht').map((p) => p.schluessel));
  // Je Datei einmal, auch wenn ein Rezept nach einem Abbruch zweimal gesichert wurde; mit --nur nur diese Rezepte
  const offen = [...new Map(eintraege
    .filter((e) => e.datei && e.datei.art === 'loeschen' && !geloescht.has(ortSchluessel(e.datei.ort)))
    .filter((e) => analyse.nur.length === 0 || analyse.nur.includes(e.id))
    .map((e) => [ortSchluessel(e.datei.ort), e])).values()];
  if (offen.length > 0 && lauf.lesefehler) {
    u.log(`Offene Löschungen aus dem früheren Lauf: ${offen.length}, bleiben offen (Lesefehler in diesem Lauf)`);
    return;
  }
  let nachgeholt = 0;
  for (const eintrag of offen) {
    // Verweist ein Rezept noch auf die Datei (auch das eigene, nie geschriebene), bleibt sie
    if ((analyse.verweise.get(ortSchluessel(eintrag.datei.ort)) || []).length > 0) {
      u.log(`  [offen]        ${eintrag.titel}: Datei ${eintrag.datei.ort.pfad} noch verwendet, bleibt`);
      continue;
    }
    if (await loescheDatei(z, eintrag, ordner, u)) nachgeholt += 1;
  }
  u.log(`Offene Löschungen aus dem früheren Lauf: ${offen.length}, nachgeholt: ${nachgeholt}`);
}

/** Sichert die Vorschaubild-Datei vor dem Löschen: Inhalt, Metadaten, öffentlich ja/nein. */
async function sichereDatei(z, id, entscheidung, ordner, u) {
  const {bucket, pfad} = entscheidung.ort;
  const datei = z.storage.bucket(bucket).file(pfad);
  let inhalt;
  try {
    [inhalt] = await mitWiederholung(`Datei ${pfad} sichern`, () => datei.download(), u);
  } catch (fehler) {
    if (istNichtGefunden(fehler)) return {...entscheidung, art: 'keine', grund: 'Datei fehlt schon'};
    throw fehler;
  }
  const [metadaten] = await mitWiederholung(`Metadaten ${pfad}`, () => datei.getMetadata(), u);
  let oeffentlich = null;
  try {
    [oeffentlich] = await mitWiederholung(`Freigabe ${pfad}`, () => datei.isPublic(), u);
  } catch (fehler) {
    u.log(`  Hinweis: nicht prüfbar, ob ${pfad} öffentlich ist (${meldung(fehler)}); beim Rückweg wird sie wieder öffentlich`);
  }
  // Nach einem Abbruch kann die Datei schon aus dem ersten Versuch gesichert sein: gleiche Bytes wiederverwenden,
  // sonst unter neuem Namen ablegen; eine vorhandene Sicherung wird nie überschrieben
  const ablage = (n) => path.join(ordner, SICHERUNG.dateien, n);
  let name = dateiName(id, pfad);
  for (let n = 2; fs.existsSync(ablage(name)) && !fs.readFileSync(ablage(name)).equals(inhalt); n += 1) {
    name = `v${n}_${dateiName(id, pfad)}`;
  }
  if (!fs.existsSync(ablage(name))) fs.writeFileSync(ablage(name), inhalt, {flag: 'wx', mode: 0o600});
  return {
    ...entscheidung,
    sicherung: `${SICHERUNG.dateien}/${name}`,
    groesse: inhalt.length,
    contentType: metadaten.contentType || null,
    cacheControl: metadaten.cacheControl || null,
    metadata: metadaten.metadata || null,
    oeffentlich,
  };
}

/**
 * Schreibt mit Vorbedingung (lastUpdateTime) und Zeitlimit. Nach einem Fehler wird nachgelesen (nach einer
 * Zeitüberschreitung über eine neue Verbindung): Ist das Ziel erreicht, gilt das Schreiben. Stehen die Felder noch auf
 * dem Ausgangsstand, folgt bei vorübergehendem Fehler oder verletzter Vorbedingung (ein anderes Feld wurde geändert)
 * ein neuer Versuch mit dem frischen Stand. Sonst kein Schreiben.
 * @param {Object} z - Zugriffe
 * @param {string} id - Rezept
 * @param {Object} snap - zuletzt gelesener Stand
 * @param {Object} aenderungen - Ziel
 * @param {{ausgang: function(Object): boolean, hindernis?: function(Object): (string|null)}} pruefung - ausgang:
 *   stehen die Felder noch auf dem Ausgangsstand? hindernis: Grund, trotzdem nicht zu schreiben
 * @param {string} was - für die Ausgabe
 * @param {Object} u - Umgebung
 * @returns {Promise<{status: 'ok'|'fehler'|'uebersprungen', meldung?: string}>}
 */
async function schreibeGeprueft(z, id, snap, aenderungen, {ausgang, hindernis = () => null}, was, u) {
  let stand = snap;
  for (let versuch = 1; ; versuch += 1) {
    try {
      await mitZeitlimit(Promise.resolve().then(() => z.verbindung.db.collection(REZEPTE).doc(id)
        .update(alsUpdate(aenderungen, z.FieldValue.delete), {lastUpdateTime: stand.updateTime})), u.zeitlimitMs, was);
      return {status: 'ok'};
    } catch (fehler) {
      if (fehler instanceof Zeitueberschreitung && u.nachZeitueberschreitung) u.nachZeitueberschreitung(was);
      stand = await leseRezept(z, id, u);
      const daten = stand && stand.exists ? stand.data() : null;
      if (!daten) return {status: 'fehler', meldung: 'zwischenzeitlich gelöscht'};
      if (entsprichtZiel(daten, aenderungen)) return {status: 'ok'};
      if (!ausgang(daten)) return {status: 'fehler', meldung: 'inzwischen geändert; beim nächsten Lauf erneut geprüft'};
      const grund = hindernis(daten);
      if (grund) return {status: 'uebersprungen', meldung: grund};
      if (versuch >= u.versuche || !(istWiederholbar(fehler) || istVorbedingung(fehler))) {
        return {status: 'fehler', meldung: meldung(fehler)};
      }
      u.log(`  ${was}: ${meldung(fehler)} – Versuch ${versuch + 1}/${u.versuche}`);
      if (!istVorbedingung(fehler)) await u.schlafe(u.pauseMs * 2 ** (versuch - 1));
    }
  }
}

/**
 * Schreibt ein Rezept: frisch lesen, neu planen, sichern, schreiben (lastUpdateTime), Datei löschen.
 * @returns {Promise<{status: 'geaendert'|'schon'|'uebersprungen'|'fehler', meldung?: string}>}
 */
async function schreibeRezept(z, kontext, eintrag, u) {
  const {ordner, analyse, lauf} = kontext;
  const snap = await leseRezept(z, eintrag.id, u);
  if (!snap || !snap.exists) return {status: 'fehler', meldung: 'zwischenzeitlich gelöscht'};
  const daten = snap.data();
  const plan = planeRezept(daten, analyse.kategorieBilder);
  if (plan.aktion === 'nichts') return {status: 'schon'};
  if (plan.aktion !== 'aendern') return {status: 'uebersprungen', meldung: plan.grund};
  if (brauchtTitelUebersetzung(daten)) return {status: 'uebersprungen', meldung: 'Titelübersetzung inzwischen veraltet'};

  // Verweise der anderen Rezepte aus der kleinen Liste, die dieses Rezepts frisch
  const verweise = new Map(analyse.verweise);
  verweise.forEach((liste, schluessel) => verweise.set(schluessel, liste.filter((v) => !v.startsWith(`${eintrag.id}:`))));
  storageVerweise(daten).forEach(({schluessel, feld}) => verweise.set(schluessel, [...(verweise.get(schluessel) || []), `${eintrag.id}:${feld}`]));
  let datei = plan.aenderungen.imageThumbnail ? dateiEntscheidung(eintrag.id, daten.imageThumbnail, verweise) : null;
  if (datei && datei.art === 'loeschen') datei = await sichereDatei(z, eintrag.id, datei, ordner, u);

  haengeAn(path.join(ordner, SICHERUNG.rezepte), {
    id: eintrag.id,
    titel: titelVon(daten, eintrag.id),
    aenderungen: plan.aenderungen,
    vorher: plan.vorher,
    vorschaubild: plan.aenderungen.imageThumbnail ? daten.imageThumbnail : null,
    datei,
    zeit: new Date().toISOString(),
  });

  const geschrieben = await schreibeGeprueft(z, eintrag.id, snap, plan.aenderungen, {
    ausgang: (aktuell) => nochWieVorher(aktuell, plan),
    hindernis: (aktuell) => (brauchtTitelUebersetzung(aktuell) ? 'Titelübersetzung inzwischen veraltet' : null),
  }, `Rezept ${eintrag.id} schreiben`, u);
  if (geschrieben.status !== 'ok') return geschrieben;
  haengeAn(path.join(ordner, SICHERUNG.protokoll), {id: eintrag.id, schritt: 'geschrieben', zeit: new Date().toISOString()});
  if (datei && datei.art === 'loeschen') {
    if (lauf.lesefehler) {
      haengeAn(path.join(ordner, SICHERUNG.protokoll), {
        id: eintrag.id, schritt: 'datei-offen', schluessel: ortSchluessel(datei.ort), grund: 'Lesefehler in diesem Lauf', zeit: new Date().toISOString(),
      });
      return {status: 'geaendert', meldung: 'Datei bleibt bis --fortsetzen (Lesefehler in diesem Lauf)'};
    }
    const ok = await loescheDatei(z, {id: eintrag.id, titel: eintrag.titel, datei}, ordner, u);
    if (!ok) return {status: 'geaendert', meldung: 'Datei nicht gelöscht'};
  }
  return {status: 'geaendert', datei};
}

/** Verbindung für einen Lauf: neuer Client nach Zeitüberschreitung und alle u.erneuernAlle Rezepte. */
async function mitVerbindung(z, u, lauf) {
  const verbindung = neueVerbindung(z.neuerClient, u);
  const mitV = {...z, verbindung};
  const uMitV = {...u, nachZeitueberschreitung: (was) => verbindung.nachZeitueberschreitung(was)};
  try {
    return await lauf(mitV, uMitV);
  } finally {
    u.log(verbindung.bericht());
    await verbindung.beende();
  }
}

/**
 * Probelauf oder Schreiben.
 * @param {{neuerClient: Function, storage: Object, FieldValue: Object, FieldPath: Object, Timestamp: Object}} z - Zugriffe
 * @param {Object} args - leseArgumente
 * @param {Object} u - Umgebung (zeitlimitMs, versuche, pauseMs, erneuernAlle, schlafe, log, jetzt, repoRoot)
 * @returns {Promise<boolean>} ok
 */
async function migriere(z, args, u) {
  u.log(`Migration B (gespeicherte Kategoriebilder) · Projekt ${args.projekt} · ` +
    `${args.apply ? 'SCHREIBMODUS' : 'PROBELAUF, es wird nichts geschrieben'}${args.nur ? ` · nur ${nurIds(args.nur).join(', ')}` : ''}`);
  return mitVerbindung(z, u, (zv, uv) => migriereMit(zv, args, uv));
}

async function migriereMit(z, args, u) {
  const analyse = await analysiere(z, args, u);
  const auswahl = analyse.eintraege.filter((e) => e.plan.aktion === 'aendern');
  const {sperre} = gibZusammenfassungAus(analyse, auswahl, u);
  analyse.nur.forEach((id) => {
    const eintrag = analyse.eintraege.find((e) => e.id === id);
    if (eintrag) u.log(`\nNur ${eintrag.titel}: ${eintrag.plan.aktion === 'aendern' ? beschreibe(eintrag.plan, eintrag.datei) : (eintrag.plan.grund || 'nichts zu tun')}`);
  });

  if (sperre.length > 0) {
    u.log(`\nSCHREIBEN GESPERRT: ${sperre.length} der zu schreibenden Rezepte brauchen noch eine Titelübersetzung; ` +
      'jedes Schreiben würde sie einzeln neu übersetzen. Erst in den Einstellungen „Titelübersetzungen nachtragen“, ' +
      'dann den Probelauf wiederholen.');
    if (args.apply) return false;
  }
  if (!args.apply) {
    u.log(auswahl.length > 0 ?
      '\nPROBELAUF: nichts geschrieben. Erst ein Rezept mit --nur <id> --apply, dann den Rest mit --apply.' :
      '\nNichts zu ändern.');
    return analyse.fehler.length === 0;
  }
  if (auswahl.length === 0 && !args.fortsetzen) {
    u.log('\nNichts zu ändern, keine Sicherung angelegt.');
    return analyse.fehler.length === 0;
  }

  // Sicherung: neuer Ordner oder, nach einem Abbruch, der alte
  const ordner = args.fortsetzen ?
    oeffneSicherung(args.fortsetzen, args.projekt, u.repoRoot) :
    legeSicherungAn(args.sicherung || standardSicherungsOrdner(u.jetzt()), {
      migration: MIGRATION,
      projekt: args.projekt,
      erstellt: u.jetzt().toISOString(),
      hinweis: 'Enthält echte Titel, IDs und Bilder. Nicht ins Repo, nach der Prüfung des Laufs löschen. Rückweg: ' +
        'node scripts/migrateKategoriebilder.js --projekt <id> --wiederherstellen <dieser Ordner> --apply',
    }, u.repoRoot);
  u.log(`\nSicherung: ${ordner}${args.fortsetzen ? ' (fortgesetzt)' : ''}`);
  // Bei Lesefehlern keine Dateien löschen: als offen protokollieren, --fortsetzen holt sie nach
  const lauf = {lesefehler: analyse.fehler.length > 0};
  if (lauf.lesefehler) {
    u.log('Lesefehler beim Prüfen: In diesem Lauf werden keine Vorschaubild-Dateien gelöscht, sie bleiben offen für --fortsetzen.');
  }
  if (args.fortsetzen) await holeLoeschungenNach(z, ordner, analyse, lauf, u);

  const ergebnis = {geaendert: [], schon: [], uebersprungen: [], fehler: [...analyse.fehler]};
  for (const [i, eintrag] of auswahl.entries()) {
    let r;
    try {
      r = await schreibeRezept(z, {ordner, analyse, lauf}, eintrag, u);
    } catch (fehler) {
      if (fehler instanceof Lesefehler && !lauf.lesefehler) {
        lauf.lesefehler = true;
        u.log('  Lesefehler: Ab hier werden keine Vorschaubild-Dateien mehr gelöscht, sie bleiben offen für --fortsetzen.');
      }
      r = {status: 'fehler', meldung: meldung(fehler)};
    }
    z.verbindung.nachRezept();
    const zeile = `  [${i + 1}/${auswahl.length}] ${eintrag.titel}`;
    if (r.status === 'geaendert') {
      ergebnis.geaendert.push(eintrag);
      u.log(`${zeile}: geändert${r.meldung ? ` (${r.meldung})` : ''}`);
      if (r.meldung) ergebnis.fehler.push({titel: eintrag.titel, meldung: r.meldung});
    } else if (r.status === 'schon') {
      ergebnis.schon.push(eintrag);
      u.log(`${zeile}: schon bereinigt`);
    } else if (r.status === 'uebersprungen') {
      ergebnis.uebersprungen.push({titel: eintrag.titel, meldung: r.meldung});
      u.log(`${zeile}: übersprungen (${r.meldung})`);
    } else {
      ergebnis.fehler.push({titel: eintrag.titel, meldung: r.meldung});
      u.log(`${zeile}: FEHLER ${r.meldung}`);
    }
  }
  u.log(`\nGeändert: ${ergebnis.geaendert.length} · schon bereinigt: ${ergebnis.schon.length} · ` +
    `übersprungen: ${ergebnis.uebersprungen.length} · Fehler oder offen: ${ergebnis.fehler.length}`);
  ergebnis.fehler.forEach((f) => u.log(`  [fehler]       ${f.titel}: ${f.meldung}`));
  if (ergebnis.fehler.length > 0) {
    u.log(`\nNicht alles geschafft. Fortsetzen: node scripts/migrateKategoriebilder.js --projekt ${args.projekt} --apply --fortsetzen ${ordner}`);
  }
  return ergebnis.fehler.length === 0;
}

/** Rückweg aus einem Sicherungsordner. */
async function stelleWiederHer(z, args, u) {
  u.log(`Migration B, Rückweg · Projekt ${args.projekt} · ${args.apply ? 'SCHREIBMODUS' : 'PROBELAUF, es wird nichts geschrieben'}`);
  return mitVerbindung(z, u, (zv, uv) => stelleWiederHerMit(zv, args, uv));
}

async function stelleWiederHerMit(z, args, u) {
  const ordner = oeffneSicherung(args.wiederherstellen, args.projekt, u.repoRoot);
  const nur = nurIds(args.nur);
  const reviver = sicherungsReviver(z.Timestamp, z.verbindung.db);
  const letzte = new Map();
  leseZeilen(path.join(ordner, SICHERUNG.rezepte), reviver, u).forEach((e) => letzte.set(e.id, e));
  const eintraege = [...letzte.values()].filter((e) => nur.length === 0 || nur.includes(e.id));
  const zurueck = [];
  const uebersprungen = [];
  const fehler = [];
  for (const [i, eintrag] of eintraege.entries()) {
    try {
      const snap = await leseRezept(z, eintrag.id, u);
      const plan = planeWiederherstellung(eintrag, snap && snap.exists ? snap.data() : undefined);
      if (plan.konflikte.length > 0) {
        // Noch nicht geschrieben (Abbruch vor dem Schreiben) ist kein Konflikt, sondern nichts zu tun
        const nochAlt = snap && snap.exists && nochWieVorher(snap.data(), eintrag);
        uebersprungen.push({titel: eintrag.titel, grund: nochAlt ? 'steht schon auf dem alten Stand (nie geschrieben oder schon zurück)' : plan.konflikte.join('; ')});
        continue;
      }
      let dateiText = '';
      const d = eintrag.datei;
      if (d && d.sicherung) {
        const datei = z.storage.bucket(d.ort.bucket).file(d.ort.pfad);
        const [vorhanden] = await mitWiederholung(`Datei ${d.ort.pfad} prüfen`, () => datei.exists(), u);
        if (!vorhanden) {
          dateiText = `, Datei ${d.ort.pfad} zurück`;
          if (args.apply) {
            const inhalt = fs.readFileSync(path.join(ordner, d.sicherung));
            const metadata = {};
            if (d.contentType) metadata.contentType = d.contentType;
            if (d.cacheControl) metadata.cacheControl = d.cacheControl;
            if (d.metadata) metadata.metadata = d.metadata;
            await mitWiederholung(`Datei ${d.ort.pfad} hochladen`, () => datei.save(inhalt, {resumable: false, metadata}), u);
            if (d.oeffentlich !== false) {
              try {
                await mitWiederholung(`Datei ${d.ort.pfad} freigeben`, () => datei.makePublic(), u);
              } catch (freigabeFehler) {
                fehler.push({titel: eintrag.titel, meldung: `Datei zurück, aber nicht öffentlich: ${meldung(freigabeFehler)}`});
              }
            }
          }
        }
      }
      if (args.apply) {
        const r = await schreibeGeprueft(z, eintrag.id, snap, plan.aenderungen, {
          ausgang: (aktuell) => planeWiederherstellung(eintrag, aktuell).konflikte.length === 0,
        }, `Rezept ${eintrag.id} zurückschreiben`, u);
        if (r.status !== 'ok') {
          fehler.push({titel: eintrag.titel, meldung: r.meldung});
          continue;
        }
      }
      zurueck.push({titel: eintrag.titel, felder: `${Object.keys(plan.aenderungen).join(', ')}${dateiText}`});
      u.log(`  [${i + 1}/${eintraege.length}] ${eintrag.titel}: ${args.apply ? 'zurück' : 'würde zurück'}`);
    } catch (error) {
      fehler.push({titel: eintrag.titel, meldung: meldung(error)});
    } finally {
      z.verbindung.nachRezept();
    }
  }
  u.log(`\n${args.apply ? 'Zurückgeschrieben' : 'Würde zurückschreiben'} (${zurueck.length}):`);
  zurueck.forEach((r) => u.log(`  [zurück]       ${r.titel}: ${r.felder}`));
  u.log(`Übersprungen (${uebersprungen.length}):`);
  uebersprungen.forEach((r) => u.log(`  [übersprungen] ${r.titel}: ${r.grund}`));
  u.log(`Fehler (${fehler.length}):`);
  fehler.forEach((f) => u.log(`  [fehler]       ${f.titel}: ${f.meldung}`));
  return fehler.length === 0;
}

function leseArgumente(argv) {
  const args = {
    apply: false, projekt: '', nur: '', sicherung: '', fortsetzen: '', wiederherstellen: '', zwischenstand: '', neu: false, zeitlimit: ZEITLIMIT_S,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--apply') args.apply = true;
    else if (arg === '--neu') args.neu = true;
    else if (arg === '--projekt') args.projekt = argv[++i] || '';
    else if (arg === '--nur') args.nur = argv[++i] || '';
    else if (arg === '--sicherung') args.sicherung = argv[++i] || '';
    else if (arg === '--fortsetzen') args.fortsetzen = argv[++i] || '';
    else if (arg === '--wiederherstellen') args.wiederherstellen = argv[++i] || '';
    else if (arg === '--zwischenstand') args.zwischenstand = argv[++i] || '';
    else if (arg === '--zeitlimit') args.zeitlimit = Number(argv[++i]);
    else throw new Error(`Unbekanntes Argument: ${arg}`);
  }
  if (!args.projekt) throw new Error('--projekt <id> fehlt (z. B. --projekt broubook)');
  if (!Number.isFinite(args.zeitlimit) || args.zeitlimit <= 0) throw new Error('--zeitlimit braucht Sekunden größer 0');
  if (argv.includes('--nur') && nurIds(args.nur).length === 0) throw new Error('--nur braucht mindestens eine Rezept-ID');
  if (args.fortsetzen && !args.apply) throw new Error('--fortsetzen nur zusammen mit --apply');
  if (args.fortsetzen && args.sicherung) throw new Error('--fortsetzen und --sicherung nicht zusammen');
  if (args.wiederherstellen && (args.sicherung || args.fortsetzen)) throw new Error('--wiederherstellen ohne --sicherung/--fortsetzen');
  return args;
}

function umgebungFuer(args) {
  return {
    zeitlimitMs: args.zeitlimit * 1000,
    versuche: VERSUCHE,
    pauseMs: ERSTE_PAUSE_MS,
    erneuernAlle: ERNEUERN_ALLE,
    schlafe,
    log: (...teile) => console.log(...teile),
    jetzt: () => new Date(),
    repoRoot: REPO_ROOT,
  };
}

async function main() {
  const args = leseArgumente(process.argv.slice(2));
  const {initializeApp, deleteApp} = require('firebase-admin/app');
  const {getFirestore, FieldValue, FieldPath, Timestamp} = require('firebase-admin/firestore');
  const {getStorage} = require('firebase-admin/storage');
  const standard = initializeApp({projectId: args.projekt});
  let nummer = 0;
  // Je Client eine eigene App, damit deleteApp ihn samt Verbindung schließt
  const neuerClient = () => {
    nummer += 1;
    const app = initializeApp({projectId: args.projekt}, `migration-b-${nummer}`);
    const db = getFirestore(app);
    db.settings({...EIGENE_VERBINDUNG});
    return {db, schliesse: () => deleteApp(app)};
  };
  const z = {neuerClient, storage: getStorage(standard), FieldValue, FieldPath, Timestamp};
  const u = umgebungFuer(args);
  return args.wiederherstellen ? stelleWiederHer(z, args, u) : migriere(z, args, u);
}

if (require.main === module) {
  const abschluss = ueberwacheAbschluss();
  main().then((ok) => {
    abschluss.schliesseAb(ok, (text) => console.log(text));
    process.exit(ok ? 0 : 1);
  }, (error) => {
    console.error(meldung(error));
    process.exit(1);
  });
}

module.exports = {
  KLEINE_FELDER,
  BILD_FELDER,
  kategorieBildIndex,
  kategorieStand,
  planeRezept,
  kurzPlan,
  alsUpdate,
  entsprichtZiel,
  storageOrt,
  storageVerweise,
  verweisIndex,
  dateiEntscheidung,
  planeWiederherstellung,
  mitZeitlimit,
  mitWiederholung,
  neueVerbindung,
  ueberwacheAbschluss,
  zeitSchluessel,
  Zeitueberschreitung,
  Lesefehler,
  standardSicherungsOrdner,
  standardZwischenstand,
  leseArgumente,
  umgebungFuer,
  migriere,
  stelleWiederHer,
};
