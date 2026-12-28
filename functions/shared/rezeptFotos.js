/**
 * Löscht Fotos aus Storage, die kein Rezept mehr zeigt (Tech-Check P56).
 *
 * Fotos können zu mehreren Rezepten gehören: Eine neue Version übernimmt die Links ihres Originals. Deshalb löscht
 * nicht die App beim Entfernen, sondern der Server nach dem Speichern (handlers/rezeptFotos.js), und erst, wenn der
 * aktuelle Stand aller Rezepte das Foto nicht mehr nennt. Die App löscht nur, was im Formular hochgeladen und nie
 * gespeichert wurde (src/hooks/useUngespeicherteFotos.js).
 */

const {FieldPath} = require('firebase-admin/firestore');

const SEITE = 300;
const FELDER = ['images', 'image', 'imageThumbnail'];

/**
 * Pfad einer Datei in unserem Bucket aus ihrer Adresse, sonst null (fremde Seite, anderer Bucket, Daten-URL).
 * Storage kennt zwei Formen: die der App (firebasestorage, Pfad kodiert) und die von makePublic (storage.googleapis).
 */
function pfadAusAdresse(adresse, bucketName) {
  if (typeof adresse !== 'string' || !adresse.startsWith('https://')) return null;
  try {
    const {hostname, pathname} = new URL(adresse);
    if (hostname === 'firebasestorage.googleapis.com') {
      const [, bucket, pfad] = pathname.match(/^\/v0\/b\/([^/]+)\/o\/(.+)$/) || [];
      return bucket === bucketName ? decodeURIComponent(pfad) : null;
    }
    const anfang = `/${bucketName}/`;
    return hostname === 'storage.googleapis.com' && pathname.startsWith(anfang) ?
      decodeURIComponent(pathname.slice(anfang.length)) : null;
  } catch {
    return null;
  }
}

/** Alle Dateien, die ein Rezept nennt: Fotos, ihre Vorschaubilder und das Bild zum Teilen. */
function fotosVon(rezept, bucketName) {
  const bilder = Array.isArray(rezept?.images) ? rezept.images : [];
  return new Set([rezept?.image, rezept?.imageThumbnail, ...bilder.flatMap((bild) => [bild?.url, bild?.thumbnailUrl])]
      .map((adresse) => pfadAusAdresse(adresse, bucketName))
      .filter(Boolean));
}

/**
 * Ob die Datei ein Foto dieses Rezepts sein kann. Die Adressen schreibt der Client: Ohne diese Grenze ließe sich mit
 * einem Rezept jede andere Datei löschen (Getränkefotos, App-Logo, Menü- und Kategoriebilder).
 */
function istRezeptFoto(pfad, rezeptId) {
  return /^recipes\/(?!menu-grid-)[^/]+$/.test(pfad) ||
    /^thumbnails\/(karte-|recipe-thumb-)[^/]+$/.test(pfad) ||
    (pfad.startsWith(`thumbnails/${rezeptId}_`) && !pfad.slice('thumbnails/'.length).includes('/'));
}

/** Alle Dateien, die irgendein Rezept gerade nennt. Seitenweise, nur die Bildfelder. */
async function genutzteFotos(db, bucketName) {
  const genutzt = new Set();
  const abfrage = db.collection('recipes').orderBy(FieldPath.documentId()).select(...FELDER).limit(SEITE);
  for (let seite = await abfrage.get(); ; seite = await abfrage.startAfter(seite.docs[SEITE - 1]).get()) {
    seite.docs.forEach((doc) => fotosVon(doc.data(), bucketName).forEach((pfad) => genutzt.add(pfad)));
    if (seite.docs.length < SEITE) return genutzt;
  }
}

/**
 * Nach einer Änderung an einem Rezept: löscht seine weggefallenen Fotos, außer ein Rezept zeigt sie noch. Geprüft
 * wird der aktuelle Stand, auch der dieses Rezepts: Eine spätere Änderung kann das Foto zurückgebracht haben.
 * @param {{db: Object, bucket: Object, rezeptId: string, vorher: Object, nachher?: Object}} angaben
 *   nachher fehlt, wenn das Rezept gelöscht wurde
 * @return {Promise<number>} Zahl der gelöschten Dateien
 */
async function raeumeFotosAuf({db, bucket, rezeptId, vorher, nachher}) {
  const bleibt = fotosVon(nachher, bucket.name);
  const weg = [...fotosVon(vorher, bucket.name)]
      .filter((pfad) => !bleibt.has(pfad) && istRezeptFoto(pfad, rezeptId));
  if (weg.length === 0) return 0;

  const genutzt = await genutzteFotos(db, bucket.name);
  const frei = weg.filter((pfad) => !genutzt.has(pfad));
  const ergebnisse = await Promise.allSettled(frei.map((pfad) => bucket.file(pfad).delete({ignoreNotFound: true})));
  const gescheitert = ergebnisse.filter(({status}) => status === 'rejected');
  if (gescheitert.length > 0) {
    throw new Error(`${gescheitert.length} von ${frei.length} Fotos nicht gelöscht: ${gescheitert[0].reason.message}`);
  }
  return frei.length;
}

module.exports = {pfadAusAdresse, raeumeFotosAuf};
