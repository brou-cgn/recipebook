/**
 * Registrierungs-Limit je Absenderadresse und Stunde (UTC), für createUserProfile (Tech-Check S32).
 *
 * Die IP-Adresse wird nicht gespeichert: Der Zähler registrationLimits/{Stunde}_{Kennung} trägt nur einen HMAC der
 * Adresse. Das Salz dazu ist zufällig, gilt einen Tag (registrationLimits/salz_{Tag}) und wird wie die Zähler vom
 * Nachtjob gelöscht (loeschfristen.js); danach lässt sich keine Kennung mehr einer Adresse zuordnen. Lesen und
 * schreiben dürfen die Sammlung nur Cloud Functions (firestore.rules).
 */

const net = require('node:net');
const {createHmac, randomBytes} = require('node:crypto');
const {HttpsError} = require('firebase-functions/v2/https');
const {FieldValue, getFirestore} = require('firebase-admin/firestore');
const {istOeffentlicheAdresse} = require('./oeffentlicherAbruf');

const SAMMLUNG = 'registrationLimits';
const REGISTRIERUNGEN_JE_STUNDE = 5;
const UNBEKANNT = 'unbekannt';

// Adressen, unter denen Googles eigene Verteiler weiterreichen; sie stünden hinter der des Absenders.
const GOOGLE_VERTEILER = new net.BlockList();
GOOGLE_VERTEILER.addSubnet('35.191.0.0', 16, 'ipv4');
GOOGLE_VERTEILER.addSubnet('130.211.0.0', 22, 'ipv4');

/** IPv4-Adressen in IPv6-Schreibweise (::ffff:203.0.113.7) als IPv4. */
function ohneIpv4Mantel(adresse) {
  return adresse.replace(/^::ffff:(?=\d+\.\d+\.\d+\.\d+$)/i, '');
}

/**
 * Die ersten 64 Bit einer IPv6-Adresse: So viel bekommt ein Anschluss, darin wechselt er die Adresse beliebig.
 * IPv4 bleibt ganz.
 */
function anschluss(adresse) {
  if (net.isIP(adresse) !== 6) return adresse;
  const [vorn, hinten] = adresse.toLowerCase().split('::');
  const teileVorn = vorn ? vorn.split(':') : [];
  const teileHinten = hinten ? hinten.split(':') : [];
  const luecke = hinten === undefined ? 0 : 8 - teileVorn.length - teileHinten.length;
  return [...teileVorn, ...Array(Math.max(0, luecke)).fill('0'), ...teileHinten]
      .slice(0, 4).map((teil) => teil.replace(/^0+(?=.)/, '')).join(':');
}

/**
 * Anschluss, von dem die Anfrage kommt. X-Forwarded-For kann der Absender selbst mitschicken; Google hängt die
 * Adresse, von der die Verbindung wirklich kam, hinten an. Deshalb gilt der letzte öffentliche Eintrag, nie der
 * erste. Ohne brauchbaren Eintrag zählen alle zusammen.
 * @param {{headers?: Object}} rawRequest
 * @return {string}
 */
function absenderAnschluss(rawRequest) {
  const kopf = rawRequest && rawRequest.headers ? rawRequest.headers['x-forwarded-for'] : '';
  const eintraege = String(kopf || '').split(',').map((eintrag) => ohneIpv4Mantel(eintrag.trim()));
  for (let i = eintraege.length - 1; i >= 0; i--) {
    const adresse = eintraege[i];
    if (!istOeffentlicheAdresse(adresse)) continue;
    if (net.isIP(adresse) === 4 && GOOGLE_VERTEILER.check(adresse, 'ipv4')) continue;
    return anschluss(adresse);
  }
  return UNBEKANNT;
}

/**
 * Zählt einen Registrierungsversuch. Lässt sich das Limit nicht prüfen, wird abgelehnt (AGENTS.md: Limit-Prüfungen
 * schlagen geschlossen fehl); das Profil ließe sich dann ohnehin nicht anlegen.
 * @param {{headers?: Object}} rawRequest
 * @param {Object} [umgebung] - für Tests: db, jetzt
 * @return {Promise<boolean>} ob die Registrierung erlaubt ist
 */
async function registrierungErlaubt(rawRequest, {db = getFirestore(), jetzt = new Date()} = {}) {
  const absender = absenderAnschluss(rawRequest);
  const stunde = jetzt.toISOString().slice(0, 13);
  const sammlung = db.collection(SAMMLUNG);
  const salzRef = sammlung.doc(`salz_${stunde.slice(0, 10)}`);
  try {
    return await db.runTransaction(async (tx) => {
      const salzDoc = await tx.get(salzRef);
      const salz = salzDoc.exists ? salzDoc.data().salz : randomBytes(32).toString('hex');
      const kennung = createHmac('sha256', salz).update(absender).digest('hex').slice(0, 32);
      const zaehlerRef = sammlung.doc(`${stunde}_${kennung}`);
      const zaehler = await tx.get(zaehlerRef);
      const bisher = zaehler.exists ? zaehler.data().count : 0;
      if (bisher >= REGISTRIERUNGEN_JE_STUNDE) return false;
      if (!salzDoc.exists) tx.set(salzRef, {salz, createdAt: FieldValue.serverTimestamp()});
      tx.set(zaehlerRef, {count: bisher + 1, createdAt: FieldValue.serverTimestamp()});
      return true;
    });
  } catch (error) {
    console.error('Registrierungs-Limit nicht prüfbar:', error);
    throw new HttpsError('unavailable', 'Die Registrierung ist gerade nicht möglich. Bitte versuche es gleich noch einmal.');
  }
}

module.exports = {REGISTRIERUNGEN_JE_STUNDE, absenderAnschluss, registrierungErlaubt};
