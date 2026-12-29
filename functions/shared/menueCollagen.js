/**
 * Löscht Collagen, die kein Menü mehr zeigt (Tech-Check S51).
 *
 * Ein Menü mit Rezeptfotos hat zwei Collagen, hell und dunkel. Die App lädt sie beim Speichern unter neuem Namen hoch
 * (src/components/menueformular/rasterbild.js) und löscht nie eine. Übrig bleibt, was ein Menü ersetzt hat und was zu
 * einem gelöschten Menü oder Konto gehörte. Das löscht der Nachtjob (handlers/loeschfristen.js).
 */

const {getFirestore} = require('firebase-admin/firestore');
const {getStorage} = require('firebase-admin/storage');

const ORDNER = 'recipes/';
const ANFANG = 'menu-grid-';
const FELDER = ['gridImage', 'gridImageDark'];
/** So lange darf eine Collage auf ihr Menü warten: Hochgeladen wird sie vor dem Speichern. */
const FRIST_MS = 24 * 60 * 60 * 1000;
const GLEICHZEITIG = 50;

/**
 * @param {{db?: Object, bucket?: Object, jetzt?: number}} [umgebung] - für Tests
 * @return {Promise<number>} Zahl der gelöschten Dateien
 */
async function raeumeCollagenAuf({db = getFirestore(), bucket = getStorage().bucket(), jetzt = Date.now()} = {}) {
  const [dateien] = await bucket.getFiles({prefix: ORDNER + ANFANG});
  const alte = dateien.filter(({metadata}) => Date.parse(metadata.timeCreated) < jetzt - FRIST_MS);
  if (alte.length === 0) return 0;

  // Der Dateiname steht in jeder Form der Adresse lesbar, deshalb reicht die Suche danach
  const menues = await db.collection('menus').select(...FELDER).get();
  const adressen = menues.docs.flatMap((doc) => Object.values(doc.data())).join('\n');
  const frei = alte.filter(({name}) => !adressen.includes(name.slice(ORDNER.length)));

  const gescheitert = [];
  for (let i = 0; i < frei.length; i += GLEICHZEITIG) {
    const ergebnisse = await Promise.allSettled(
        frei.slice(i, i + GLEICHZEITIG).map((datei) => datei.delete({ignoreNotFound: true})));
    gescheitert.push(...ergebnisse.filter(({status}) => status === 'rejected'));
  }
  if (gescheitert.length > 0) {
    throw new Error(`${gescheitert.length} von ${frei.length} Collagen nicht gelöscht: ${gescheitert[0].reason.message}`);
  }
  return frei.length;
}

module.exports = {raeumeCollagenAuf};
