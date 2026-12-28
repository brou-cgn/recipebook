/**
 * Vorschaubilder der Rezeptfotos für Karten und Kacheln (Tech-Check P54).
 *
 * Eine Rezeptkarte ist auf dem Handy rund 1.100 Gerätepixel breit. Das Original wiegt im Mittel 1,4 MB, die ersten
 * Vorschaubilder (400 × 300) waren dort sichtbar unscharf. 1.000 Pixel Breite sehen aus wie das Original und wiegen
 * 20 bis 130 KB (gemessen an zehn Fotos, 28.12.2026).
 *
 * Neue Fotos bekommen ihr Vorschaubild beim Hochladen in der App (uploadRecipeThumbnail in src/utils/storageUtils.js,
 * gleiche Breite, gleicher Namensanfang). Der Wochenlauf (handlers/vorschaubilder.js) holt nach, was fehlt oder noch
 * klein ist. Welche Größe ein Vorschaubild hat, steht nirgends; erkennbar ist die neue am Dateinamen „karte-“.
 */

const crypto = require('crypto');
const {FieldPath} = require('firebase-admin/firestore');
const {getStorage} = require('firebase-admin/storage');
const {abrufOeffentlich} = require('./oeffentlicherAbruf');

const KARTEN_BREITE = 1000;
const KARTEN_QUALITAET = 72;
const SEITE = 300;
/** Danach fängt ein Lauf kein weiteres Bild an; die Function darf 9 Minuten laufen. */
const HOECHSTDAUER_MS = 8 * 60 * 1000;
const MAX_ORIGINAL_BYTES = 20 * 1024 * 1024;

const istWebAdresse = (url) => typeof url === 'string' && /^https?:\/\//.test(url);

/** Ob einem Eintrag aus images das Vorschaubild fehlt oder noch das kleine alte dranhängt. */
function brauchtVorschaubild(bild) {
  return istWebAdresse(bild?.url) && !/thumbnails(\/|%2F)karte-/i.test(bild.thumbnailUrl || '');
}

/** Dateiname je Rezept und Foto: Ein zweiter Lauf überschreibt dieselbe Datei, ein anderes Foto bekommt eine neue. */
function kartenDatei(rezeptId, url) {
  return `thumbnails/karte-${rezeptId}-${crypto.createHash('sha256').update(url).digest('hex').slice(0, 16)}.jpg`;
}

/**
 * Legt ein Vorschaubild öffentlich lesbar in Storage ab und gibt seine URL zurück.
 * @param {string} dateiname - Pfad im Bucket
 * @param {Buffer} inhalt - JPEG
 * @param {Object} [bucket]
 * @return {Promise<string>}
 */
async function speichereVorschaubild(dateiname, inhalt, bucket = getStorage().bucket()) {
  const datei = bucket.file(dateiname);
  await datei.save(inhalt, {metadata: {contentType: 'image/jpeg', cacheControl: 'public, max-age=31536000'}});
  await datei.makePublic();
  return `https://storage.googleapis.com/${bucket.name}/${dateiname}`;
}

/**
 * Verkleinert ein Foto, ohne Angabe auf Kartenbreite. rotate() übernimmt die Drehung aus den Metadaten des Handys,
 * flatten() legt Durchsichtiges auf Weiß.
 * @param {Buffer} original
 * @param {{width?: number, height?: number, quality?: number}} [mass] - Rahmen, in den das Bild passen soll
 * @return {Promise<Buffer>} JPEG
 */
async function verkleinere(original, {width = KARTEN_BREITE, height, quality = KARTEN_QUALITAET} = {}) {
  const sharp = require('sharp');
  return sharp(original)
      .rotate()
      .resize({width, height, fit: 'inside', withoutEnlargement: true})
      .flatten({background: '#ffffff'})
      .jpeg({quality, mozjpeg: true})
      .toBuffer();
}

function frist(dauerMs) {
  const ende = Date.now() + dauerMs;
  return () => Date.now() > ende;
}

async function erzeugeVorschaubild(rezeptId, url, {bucket, abruf}) {
  // Die Adresse steht im Rezept, also nur öffentliche Ziele (Tech-Check S28)
  const antwort = await abruf(url, {timeoutMs: 20000, maxBytes: MAX_ORIGINAL_BYTES, beiUeberlaenge: 'fehler'});
  if (!antwort.ok) throw new Error(`HTTP ${antwort.status}`);
  const klein = await verkleinere(Buffer.from(await antwort.arrayBuffer()));
  return speichereVorschaubild(kartenDatei(rezeptId, url), klein, bucket);
}

/**
 * Trägt neue Vorschaubilder ein. In einer Transaktion und je Foto-Adresse, weil jemand das Rezept inzwischen
 * geändert haben kann. updatedAt bleibt, sonst gälte das Rezept als bearbeitet.
 * @param {Object} db
 * @param {FirebaseFirestore.DocumentReference} ref
 * @param {Map<string, string>} neue - Foto-Adresse → Vorschaubild
 * @return {Promise<number>} Zahl der eingetragenen Bilder
 */
async function trageEin(db, ref, neue) {
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const bilder = snap.exists ? snap.data().images : null;
    if (!Array.isArray(bilder)) return 0;
    let gesetzt = 0;
    const images = bilder.map((bild) => {
      if (!brauchtVorschaubild(bild) || !neue.has(bild.url)) return bild;
      gesetzt += 1;
      return {...bild, thumbnailUrl: neue.get(bild.url)};
    });
    if (gesetzt > 0) tx.update(ref, {images});
    return gesetzt;
  });
}

/**
 * Alle Rezepte, denen Vorschaubilder fehlen, seitenweise gelesen und nur mit dem Feld images.
 * @param {Object} db
 * @return {Promise<{ref: Object, id: string, urls: string[]}[]>}
 */
async function rezepteOhneVorschaubild(db) {
  const gefunden = [];
  const abfrage = db.collection('recipes').orderBy(FieldPath.documentId()).select('images').limit(SEITE);
  for (let seite = await abfrage.get(); ; seite = await abfrage.startAfter(seite.docs[SEITE - 1]).get()) {
    seite.docs.forEach((doc) => {
      const {images} = doc.data();
      const urls = (Array.isArray(images) ? images : []).filter(brauchtVorschaubild).map(({url}) => url);
      if (urls.length > 0) gefunden.push({ref: doc.ref, id: doc.id, urls: [...new Set(urls)]});
    });
    if (seite.docs.length < SEITE) return gefunden;
  }
}

/** Zufällige Reihenfolge: Ein Foto, das sich nie umwandeln lässt, hält so die anderen nicht dauerhaft auf. */
function gemischt(liste) {
  const kopie = [...liste];
  for (let i = kopie.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [kopie[i], kopie[j]] = [kopie[j], kopie[i]];
  }
  return kopie;
}

/**
 * Erzeugt fehlende und zu kleine Vorschaubilder. Ein Fehler bei einem Bild hält die übrigen nicht auf.
 * @param {{db: Object, bucket?: Object, abruf?: Function, zeitUm?: () => boolean}} angaben
 *   zeitUm: ab wann kein weiteres Bild mehr begonnen wird
 * @return {Promise<{erzeugt: number, offen: number, fehler: {rezeptId: string, grund: string}[]}>}
 *   erzeugt: am Rezept eingetragen, offen: was nach diesem Lauf noch fehlt
 */
async function holeVorschaubilderNach({
  db, bucket = getStorage().bucket(), abruf = abrufOeffentlich, zeitUm = frist(HOECHSTDAUER_MS),
}) {
  const rezepte = gemischt(await rezepteOhneVorschaubild(db));
  const gesamt = rezepte.reduce((summe, {urls}) => summe + urls.length, 0);

  const fehler = [];
  let erzeugt = 0;
  for (const {ref, id, urls} of rezepte) {
    const neue = new Map();
    // Nacheinander, damit nie mehrere große Fotos gleichzeitig im Speicher liegen
    for (const url of urls) {
      if (zeitUm()) break;
      try {
        neue.set(url, await erzeugeVorschaubild(id, url, {bucket, abruf}));
      } catch (err) {
        fehler.push({rezeptId: id, grund: String(err?.message || err).slice(0, 120)});
      }
    }
    if (neue.size === 0) continue;
    try {
      erzeugt += await trageEin(db, ref, neue);
    } catch (err) {
      fehler.push({rezeptId: id, grund: String(err?.message || err).slice(0, 120)});
    }
  }
  return {erzeugt, offen: gesamt - erzeugt, fehler};
}

module.exports = {KARTEN_BREITE, brauchtVorschaubild, holeVorschaubilderNach, kartenDatei, speichereVorschaubild, verkleinere};
