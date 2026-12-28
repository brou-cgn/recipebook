/**
 * Nachtlauf: nimmt Aufnahmeort, Zeit und Kamera aus gespeicherten Rezept- und Getränkefotos (Tech-Check S46).
 *
 * Neue Fotos bereinigt die App vor dem Hochladen und vermerkt das an der Datei (uploadImageToFolder in
 * src/utils/storageUtils.js). Der Lauf findet den Bestand und was Geräte mit einer alten App-Version noch hochladen.
 * Er überschreibt Dateien, und das lässt sich nicht zurücknehmen. Deshalb vergleicht er vorher die Bildpunkte: Weicht
 * auch nur einer ab, bleibt die Datei, wie sie ist. Adresse, Zugriffs-Token und Dateityp bleiben immer gleich.
 */

const crypto = require('crypto');
const {getStorage} = require('firebase-admin/storage');
const {ohneMetadaten} = require('./bildMetadaten');

const ORDNER = ['recipes/', 'drinks/'];
/** Vermerk an der Datei, gleich benannt in src/utils/storageUtils.js. */
const VERMERK = 'ohneMetadaten';
/** Danach fängt ein Lauf kein weiteres Foto an; die Function darf 9 Minuten laufen. */
const HOECHSTDAUER_MS = 8 * 60 * 1000;

const istVermerkt = (datei) => datei.metadata.metadata?.[VERMERK] === '1';
const istGif = (inhalt) => inhalt.subarray(0, 4).toString('latin1') === 'GIF8';
/** Seit dem Auflisten gelöscht (404) oder ersetzt (412): kein Fehler, beim nächsten Lauf stimmt die Liste wieder. */
const istUeberholt = (error) => error.code === 404 || error.code === 412;

/** Fingerabdruck dessen, was man sieht: Bildpunkte nach Drehung und Farbprofil. */
async function bildpunkte(inhalt) {
  const sharp = require('sharp');
  const {data, info} = await sharp(inhalt).rotate().raw().toBuffer({resolveWithObject: true});
  return crypto.createHash('sha256').update(`${info.width}x${info.height}x${info.channels}:`).update(data).digest('hex');
}

/**
 * Bereinigt eine Datei und setzt den Vermerk.
 * @param {Object} datei - File aus bucket.getFiles(), bringt ihre Metadaten mit
 * @return {Promise<boolean>} ob Angaben zu entfernen waren
 */
async function bereinige(datei) {
  const {generation, contentType, cacheControl, metadata: eigene} = datei.metadata;
  const [inhalt] = await datei.download();
  // Ein GIF trägt keine Aufnahmedaten
  const neu = istGif(inhalt) ? inhalt : ohneMetadaten(inhalt);
  if (!neu) throw new Error('Aufbau der Datei nicht lesbar');

  if (inhalt.equals(neu)) {
    await datei.setMetadata({metadata: {[VERMERK]: '1'}});
    return false;
  }
  if (await bildpunkte(inhalt) !== await bildpunkte(neu)) throw new Error('Bild wäre danach nicht dasselbe');
  await datei.save(Buffer.from(neu), {
    resumable: false,
    // eigene enthält auch das Token der Adresse (firebaseStorageDownloadTokens): Ohne es wäre jeder Link tot
    metadata: {contentType, cacheControl, metadata: {...eigene, [VERMERK]: '1'}},
    preconditionOpts: {ifGenerationMatch: generation},
  });
  return true;
}

/**
 * @param {{bucket?: Object, zeitUm?: () => boolean}} [angaben] - zeitUm: ab wann kein weiteres Foto begonnen wird
 * @return {Promise<{bereinigt: number, sauber: number, offen: number, fehler: string[]}>}
 *   sauber: hatte keine Angaben, offen: was nach diesem Lauf noch zu prüfen ist, fehler: Gründe ohne Dateinamen
 */
async function bereinigeFotos({bucket = getStorage().bucket(), zeitUm} = {}) {
  const ende = Date.now() + HOECHSTDAUER_MS;
  const vorbei = zeitUm || (() => Date.now() > ende);
  const listen = await Promise.all(ORDNER.map((prefix) => bucket.getFiles({prefix})));
  const dateien = listen.flatMap(([liste]) => liste).filter((datei) => !istVermerkt(datei));

  const ergebnis = {bereinigt: 0, sauber: 0, offen: 0, fehler: []};
  // Nacheinander, damit nie mehrere große Fotos gleichzeitig im Speicher liegen
  for (const [nr, datei] of dateien.entries()) {
    if (vorbei()) {
      ergebnis.offen += dateien.length - nr;
      break;
    }
    try {
      ergebnis[await bereinige(datei) ? 'bereinigt' : 'sauber'] += 1;
    } catch (error) {
      if (istUeberholt(error)) continue;
      ergebnis.offen += 1;
      ergebnis.fehler.push(error.message);
    }
  }
  return ergebnis;
}

module.exports = {VERMERK, bereinigeFotos};
