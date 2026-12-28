/**
 * Aufrufe je Rezept und Tag, ohne Namen (Tech-Check S42): rezeptAufrufTage/{JJJJ-MM-TT} mit `tag` (Berlin) und
 * `rezepte` ({[Rezept-ID]: Anzahl}). Mitglieder lesen sie für „Im Trend“ und die Küchenstars. Wer aufgerufen hat,
 * steht nur in recipeCalls und recipeCallDays, und die lesen nur Admins und Rollen mit der Berechtigung appCalls.
 *
 * Jeder Aufruf zählt sein Rezept um eins hoch. Der erste eines Tages legt das Dokument an und zählt dabei alles ab dem
 * jüngsten vorhandenen Tag aus den Protokollen nach, beim allerersten Mal alle Tage: Firestore stellt ein Ereignis
 * selten doppelt oder gar nicht zu, und so stimmt jeder vergangene Tag.
 */

const {FieldPath, FieldValue} = require('firebase-admin/firestore');
const {berlinDate, startOfBerlinDay} = require('../callLogConsolidation');

const SAMMLUNG = 'rezeptAufrufTage';
// Ein Tag hat um die hundert Aufrufe, einzeln stehen höchstens 14 Tage (callLogConsolidation.js).
const MAX_AUFRUFE = 20000;
// Firestore schreibt höchstens 500 Dokumente auf einmal. So viele Tage hebt auch die Löschfrist auf (loeschfristen.js).
const MAX_TAGE = 400;
const NICHT_GEFUNDEN = 5; // gRPC NOT_FOUND

const istRezeptId = (wert) => typeof wert === 'string' && wert.length > 0 && !wert.includes('/');

/**
 * Zählt alle Tage ab dem jüngsten vorhandenen (oder `tag`, wenn der davor liegt) aus den Protokollen neu.
 * @param {FirebaseFirestore.Firestore} db
 * @param {string} tag - Tag des Aufrufs, der noch kein Dokument hat
 */
async function zaehleNach(db, tag) {
  const juengster = await db.collection(SAMMLUNG).orderBy('tag', 'desc').limit(1).get();
  let einzeln = db.collection('recipeCalls').orderBy('timestamp', 'desc');
  let jeTag = db.collection('recipeCallDays').orderBy('day', 'desc');
  if (!juengster.empty) {
    const ab = [juengster.docs[0].id, tag].sort()[0];
    einzeln = einzeln.where('timestamp', '>=', startOfBerlinDay(...ab.split('-').map(Number)));
    jeTag = jeTag.where('day', '>=', ab);
  }
  const [aufrufe, tage] = await Promise.all([
    einzeln.select('recipeId', 'timestamp').limit(MAX_AUFRUFE).get(),
    jeTag.limit(MAX_TAGE).get(),
  ]);
  if (aufrufe.size === MAX_AUFRUFE) console.warn(`${SAMMLUNG}: mehr als ${MAX_AUFRUFE} Aufrufe, ältere nicht gezählt`);

  const summen = new Map([[tag, {}]]);
  const zaehle = (am, rezeptId, anzahl) => {
    if (!istRezeptId(rezeptId) || !(anzahl > 0)) return;
    if (!summen.has(am)) summen.set(am, {});
    const rezepte = summen.get(am);
    rezepte[rezeptId] = (rezepte[rezeptId] ?? 0) + anzahl;
  };
  for (const doc of aufrufe.docs) {
    const {recipeId, timestamp} = doc.data();
    if (timestamp?.toDate) zaehle(berlinDate(timestamp.toDate()).key, recipeId, 1);
  }
  for (const doc of tage.docs) {
    for (const {recipeCounts} of Object.values(doc.data().users ?? {})) {
      Object.entries(recipeCounts ?? {}).forEach(([rezeptId, anzahl]) => zaehle(doc.id, rezeptId, anzahl));
    }
  }
  const stapel = db.batch();
  [...summen].sort().slice(-MAX_TAGE).forEach(([am, rezepte]) =>
    stapel.set(db.collection(SAMMLUNG).doc(am), {tag: am, rezepte}));
  await stapel.commit();
}

/**
 * Zählt einen Aufruf aus recipeCalls.
 * @param {FirebaseFirestore.Firestore} db
 * @param {{recipeId: string, timestamp: FirebaseFirestore.Timestamp}} aufruf
 */
async function zaehleRezeptAufruf(db, {recipeId, timestamp} = {}) {
  if (!istRezeptId(recipeId) || !timestamp?.toDate) return;
  const tag = berlinDate(timestamp.toDate()).key;
  try {
    // FieldPath, weil update() einen Punkt im Namen sonst als Unterfeld liest
    await db.collection(SAMMLUNG).doc(tag).update(new FieldPath('rezepte', recipeId), FieldValue.increment(1));
  } catch (error) {
    if (error.code !== NICHT_GEFUNDEN) throw error;
    await zaehleNach(db, tag);
  }
}

module.exports = {MAX_TAGE, SAMMLUNG, zaehleRezeptAufruf};
