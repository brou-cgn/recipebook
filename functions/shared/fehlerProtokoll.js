/**
 * Fehler auf den Geräten, ohne Personenbezug (Tech-Check M29). Die App meldet, was sonst nur in der Konsole eines Handys stünde
 * (src/utils/fehlerMeldung.js), an die Function meldeFehler. Gespeichert wird:
 *   fehlerTage/{JJJJ-MM-TT}   Berliner Tag: Zähler je Fehlerart und Ansicht (fehler.<art>.<ansicht>, fehlerListen.js), dazu anzahl (alle
 *                             Meldungen) und faelle (verschiedene Fehler). Gelöscht nach 60 Tagen.
 *   fehlerFaelle/{Tag_Hash}   gleiche Fehler eines Tages in einem Eintrag mit anzahl: gekürzter Text (fehlerText.js), Ansicht,
 *                             Stelle im Programm, App-Version, Gerätetyp. Gelöscht nach 30 Tagen (loeschenAb).
 * Keine Nutzer-ID, kein Name, keine ID eines Rezepts, keine IP-Adresse. Schreiben nur die Functions, lesen nur Admins
 * (firestore.rules). Die Recalc-Mail zeigt beides (fehlerBericht.js).
 *
 * Melden darf jeder, auch ohne Anmeldung, sonst fehlten die Fehler auf der Anmeldeseite und hinter geteilten Links. Dafür gelten
 * Grenzen: je Anschluss und Stunde (nur im Arbeitsspeicher), je Tag insgesamt und je Tag für verschiedene Fehler. Was darüber
 * liegt, fällt weg. Je Gerät bremst schon die App.
 */

const {createHash} = require('node:crypto');
const {FieldValue, Timestamp} = require('firebase-admin/firestore');
const {berlinDate} = require('../callLogConsolidation');
const {ANSICHTEN, ARTEN, SONSTIGE} = require('./fehlerListen');
const {saeubereFehlertext} = require('./fehlerText');
const {absenderAnschluss} = require('./registrierungsLimit');

const VERSION = 1;
const TAGE_SAMMLUNG = 'fehlerTage';
const FAELLE_SAMMLUNG = 'fehlerFaelle';
const LOESCHFRIST_MS = 30 * 24 * 60 * 60 * 1000;

const MAX_ZEICHEN = 4000;
const JE_ANSCHLUSS_UND_STUNDE = 30;
const JE_TAG = 500;
const FAELLE_JE_TAG = 50;
const MAX_ANSCHLUESSE = 5000;

const STELLE = /^[\w.-]{1,60}\.js:\d{1,6}:\d{1,7}$/;
const APP_VERSION = /^\d{1,4}\.\d{1,4}\.\d{1,4}$/;

const ausListe = (wert, liste) => (typeof wert === 'string' && Object.hasOwn(liste, wert) ? wert : SONSTIGE);
const passt = (muster) => (wert) => typeof wert === 'string' && muster.test(wert);

/**
 * Gerätetyp aus der Kennung des Browsers, die selbst nicht gespeichert wird.
 * @param {string|undefined} kennung - Kopfzeile User-Agent
 * @param {boolean} finger - das Gerät hat einen Touchscreen: Ein iPad nennt sich sonst Mac
 * @return {string}
 */
function geraetVon(kennung, finger) {
  const text = String(kennung ?? '');
  if (/iPhone|iPod/.test(text)) return 'iPhone';
  if (/iPad/.test(text) || (/Macintosh/.test(text) && finger)) return 'iPad';
  if (/Android/.test(text)) return /Mobile/.test(text) ? 'Android-Handy' : 'Android-Tablet';
  if (/Macintosh/.test(text)) return 'Mac';
  if (/Windows/.test(text)) return 'Windows';
  return 'anderes Gerät';
}

/**
 * Was von einer Meldung gespeichert wird: nur bekannte Felder, jedes geprüft oder bereinigt.
 * @param {string} roh - Inhalt der Anfrage, JSON aus src/utils/fehlerMeldung.js
 * @param {string|undefined} kennung - Kopfzeile User-Agent
 * @return {{art: string, ansicht: string, text: string, stelle: string[], version: string, geraet: string}|null} null, wenn es
 *   keine Meldung ist
 */
function liesMeldung(roh, kennung) {
  if (typeof roh !== 'string' || roh.length > MAX_ZEICHEN) return null;
  let meldung;
  try {
    meldung = JSON.parse(roh);
  } catch {
    return null;
  }
  if (typeof meldung?.text !== 'string') return null;
  const text = saeubereFehlertext(meldung.text);
  if (!text) return null;
  return {
    art: ausListe(meldung.art, ARTEN),
    ansicht: ausListe(meldung.ansicht, ANSICHTEN),
    text,
    stelle: (Array.isArray(meldung.stelle) ? meldung.stelle : [])
        .filter(passt(STELLE)).slice(0, 3),
    version: passt(APP_VERSION)(meldung.version) ? meldung.version : 'unbekannt',
    geraet: geraetVon(kennung, meldung.finger === true),
  };
}

/**
 * Bremse im Arbeitsspeicher der einen Instanz (maxInstances 1): zählt je Anschluss und Stunde und merkt sich, wenn ein Tag voll ist.
 * Die Adresse eines Anschlusses verlässt den Speicher nicht und ist nach einer Stunde vergessen.
 */
function neueBremse() {
  let stunde = '';
  let jeAnschluss = new Map();
  let vollerTag = '';
  return {
    /** Darf dieser Anschluss gerade noch melden? Zählt mit. */
    laesstDurch(anschluss, jetzt) {
      const dieseStunde = jetzt.toISOString().slice(0, 13);
      if (stunde !== dieseStunde) {
        stunde = dieseStunde;
        jeAnschluss = new Map();
      }
      const bisher = jeAnschluss.get(anschluss) ?? 0;
      if (bisher >= JE_ANSCHLUSS_UND_STUNDE || (bisher === 0 && jeAnschluss.size >= MAX_ANSCHLUESSE)) return false;
      jeAnschluss.set(anschluss, bisher + 1);
      return true;
    },
    istVoll: (tag) => vollerTag === tag,
    merkeVoll: (tag) => {
      vollerTag = tag;
    },
  };
}

const BREMSE = neueBremse();

/** Zählt eine Meldung und legt den Fall an. @return {Promise<boolean>} false, wenn der Tag voll ist */
async function speichere(meldung, tag, {db, jetzt}) {
  const {art, ansicht, text, stelle, version, geraet} = meldung;
  const kennung = createHash('sha256').update(JSON.stringify([art, ansicht, text, stelle[0] ?? '', version, geraet])).digest('hex');
  const tagRef = db.collection(TAGE_SAMMLUNG).doc(tag);
  const fallRef = db.collection(FAELLE_SAMMLUNG).doc(`${tag}_${kennung.slice(0, 20)}`);
  return db.runTransaction(async (tx) => {
    const [tagDoc, fallDoc] = [await tx.get(tagRef), await tx.get(fallRef)];
    const {anzahl = 0, faelle = 0} = (tagDoc.exists && tagDoc.data()) || {};
    if (anzahl >= JE_TAG) return false;
    const neuerFall = !fallDoc.exists && faelle < FAELLE_JE_TAG;
    tx.set(tagRef, {
      tag,
      version: VERSION,
      anzahl: anzahl + 1,
      faelle: faelle + (neuerFall ? 1 : 0),
      fehler: {[art]: {[ansicht]: FieldValue.increment(1)}},
    }, {merge: true});
    if (fallDoc.exists) {
      tx.set(fallRef, {anzahl: FieldValue.increment(1)}, {merge: true});
    } else if (neuerFall) {
      tx.set(fallRef, {
        tag, ...meldung, anzahl: 1,
        erstelltAm: FieldValue.serverTimestamp(),
        loeschenAb: Timestamp.fromMillis(jetzt.getTime() + LOESCHFRIST_MS),
      });
    }
    return true;
  });
}

/**
 * Nimmt eine Meldung an, soweit die Grenzen es zulassen. Wirft nie: Ein Gerät soll wegen einer Fehlermeldung keinen Fehler sehen.
 * @param {{rawBody?: Buffer, headers?: Object}} anfrage
 * @param {object} umgebung
 * @param {object} umgebung.db - Firestore
 * @param {Date} [umgebung.jetzt]
 * @param {object} [umgebung.bremse] - aus neueBremse, für Tests
 * @return {Promise<void>}
 */
async function nimmFehlerAn(anfrage, {db, jetzt = new Date(), bremse = BREMSE}) {
  try {
    const {key: tag} = berlinDate(jetzt);
    if (bremse.istVoll(tag) || !bremse.laesstDurch(absenderAnschluss(anfrage), jetzt)) return;
    const meldung = liesMeldung(anfrage.rawBody?.toString('utf8'), anfrage.headers?.['user-agent']);
    if (!meldung) return;
    if (!await speichere(meldung, tag, {db, jetzt})) bremse.merkeVoll(tag);
  } catch (fehler) {
    // Nur der Grund, nie die Meldung selbst: Protokolle bleiben frei von Inhalten
    console.error('nimmFehlerAn: Speichern fehlgeschlagen:', fehler && fehler.message);
  }
}

module.exports = {
  TAGE_SAMMLUNG, FAELLE_SAMMLUNG, JE_ANSCHLUSS_UND_STUNDE, JE_TAG, FAELLE_JE_TAG,
  geraetVon, liesMeldung, neueBremse, nimmFehlerAn,
};
