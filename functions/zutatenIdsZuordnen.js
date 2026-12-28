/**
 * Zuordnung der ingredientIDs an fremden Rezepten (Tech-Check S43).
 *
 * Moderatoren ordnen im Küchenbetrieb („IDs zuordnen“) und in der Rezeptansicht die
 * ingredientIDs auch an Rezepten anderer Autoren zu (Entscheidung des Eigentümers,
 * 21.12.2026). Die Firestore-Regeln können in einer Liste nicht prüfen, dass sich nur die
 * IDs ändern; deshalb dürfen Moderatoren die Zutaten fremder Rezepte nicht direkt schreiben,
 * sondern nur über diese Funktion. Sie setzt je Zutat ausschließlich ingredientID und
 * ignoreNutritionCalculation, alles andere bleibt, wie es ist.
 *
 * Der Callable ordneZutatenIdsZu in handlers/nutrition.js ist eine dünne Hülle; die Logik hängt
 * nur an `db` und `FieldValue`, damit sie ohne Emulator testbar ist.
 */

/** Wer an fremden Rezepten zuordnen darf (wie canAssignIngredientIDs in der App). */
const ROLLEN_FREMDE_REZEPTE = ['moderator', 'admin'];
/** Wer am eigenen Rezept zuordnen darf (wie firestore.rules: Autor ab Rolle edit). */
const ROLLEN_EIGENES_REZEPT = ['edit', 'moderator', 'admin'];
const FELDER = ['ingredients', 'zutaten'];
const MAX_ZUORDNUNGEN = 300;
const MAX_ID_LAENGE = 200;

/** Fehler mit dem Code, den der Callable als HttpsError weitergibt. */
class ZuordnungsFehler extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

const fehler = (code, message) => new ZuordnungsFehler(code, message);

/** Eine ingredientID taugt als Dokument-ID in nutritionReferences. */
function istGueltigeId(id) {
  return typeof id === 'string'
    && id.length > 0
    && id.length <= MAX_ID_LAENGE
    && id === id.trim()
    && !id.includes('/')
    && id !== '.' && id !== '..'
    && !/^__.*__$/.test(id);
}

/**
 * Prüft die Anfrage und bringt sie in eine feste Form.
 * @param {object} data - request.data: {recipeId, feld, zuordnungen: [{index, text, ingredientID?, ignoreNutritionCalculation?}]}
 * @returns {{recipeId: string, feld: string, zuordnungen: Array<{index: number, text: string, ingredientID: string, ignorieren: boolean}>}}
 */
function pruefeAnfrage(data) {
  const recipeId = data?.recipeId;
  if (typeof recipeId !== 'string' || !recipeId || recipeId.includes('/') || recipeId.length > 200) {
    throw fehler('invalid-argument', 'recipeId fehlt oder ist ungültig.');
  }
  const feld = data?.feld;
  if (!FELDER.includes(feld)) {
    throw fehler('invalid-argument', 'feld muss ingredients oder zutaten sein.');
  }
  const roh = data?.zuordnungen;
  if (!Array.isArray(roh) || roh.length === 0 || roh.length > MAX_ZUORDNUNGEN) {
    throw fehler('invalid-argument', `zuordnungen muss 1 bis ${MAX_ZUORDNUNGEN} Einträge haben.`);
  }
  const gesehen = new Set();
  const zuordnungen = roh.map((eintrag) => {
    const index = eintrag?.index;
    if (!Number.isInteger(index) || index < 0) {
      throw fehler('invalid-argument', 'index muss eine ganze Zahl ab 0 sein.');
    }
    if (gesehen.has(index)) {
      throw fehler('invalid-argument', `index ${index} ist doppelt.`);
    }
    gesehen.add(index);
    if (typeof eintrag.text !== 'string') {
      throw fehler('invalid-argument', 'text muss der Zutatentext sein.');
    }
    const ignorieren = eintrag.ignoreNutritionCalculation === true;
    const ingredientID = eintrag.ingredientID == null ? '' : eintrag.ingredientID;
    if (ignorieren) {
      if (ingredientID !== '') {
        throw fehler('invalid-argument', 'Eine ignorierte Zutat hat keine ingredientID.');
      }
    } else if (!istGueltigeId(ingredientID)) {
      throw fehler('invalid-argument', `ingredientID für index ${index} fehlt oder ist ungültig.`);
    }
    return {index, text: eintrag.text, ingredientID, ignorieren};
  });
  return {recipeId, feld, zuordnungen};
}

/**
 * Setzt die Zuordnungen in die Zutatenliste ein und ändert sonst nichts.
 * Ein Eintrag muss an seinem Index eine Zutat (keine Zwischenüberschrift) mit genau seinem
 * Text treffen; sonst hat sich das Rezept inzwischen geändert.
 * @param {Array} liste - die gespeicherte Liste
 * @param {Array} zuordnungen - aus pruefeAnfrage
 * @returns {Array} neue Liste
 */
function wendeZuordnungenAn(liste, zuordnungen) {
  if (!Array.isArray(liste)) {
    throw fehler('failed-precondition', 'Das Rezept hat in diesem Feld keine Zutatenliste.');
  }
  const neu = [...liste];
  for (const {index, text, ingredientID, ignorieren} of zuordnungen) {
    if (index >= liste.length) {
      throw fehler('failed-precondition', 'Die Zutatenliste hat sich geändert. Bitte neu laden.');
    }
    const alt = liste[index];
    const istText = typeof alt === 'string';
    const objekt = istText ? null : (alt && typeof alt === 'object' && !Array.isArray(alt) ? alt : undefined);
    if (objekt === undefined || (objekt && objekt.type === 'heading')) {
      throw fehler('failed-precondition', 'An dieser Stelle steht keine Zutat. Bitte neu laden.');
    }
    const altText = istText ? alt : objekt.text;
    if (altText !== text) {
      throw fehler('failed-precondition', 'Die Zutatenliste hat sich geändert. Bitte neu laden.');
    }
    const basis = istText ? {type: 'ingredient', text: alt} : {...objekt};
    if (ignorieren) {
      neu[index] = {...basis, ingredientID: '', ignoreNutritionCalculation: true};
    } else {
      delete basis.ignoreNutritionCalculation;
      neu[index] = {...basis, ingredientID};
    }
  }
  return neu;
}

/** Gibt es zu jeder ID eine Zeile in nutritionReferences (Dokument-ID oder Feld ingredientID)? */
async function pruefeReferenzen(db, zuordnungen) {
  const ids = [...new Set(zuordnungen.filter((z) => !z.ignorieren).map((z) => z.ingredientID))];
  for (const id of ids) {
    const sammlung = db.collection('nutritionReferences');
    const dok = await sammlung.doc(id).get();
    if (dok.exists) continue;
    const treffer = await sammlung.where('ingredientID', '==', id).limit(1).get();
    if (treffer.empty) {
      throw fehler('invalid-argument', `Die ingredientID „${id}“ gibt es nicht.`);
    }
  }
}

/**
 * Prüft Rolle, Rezept und Referenzen und schreibt die Zuordnung in einer Transaktion.
 * @param {{db: object, FieldValue: object, uid: string, data: object}} params
 * @returns {Promise<{geaendert: number}>}
 */
async function ordneZutatenIdsZu({db, FieldValue, uid, data}) {
  if (!uid) throw fehler('unauthenticated', 'Bitte melde dich an.');
  const anfrage = pruefeAnfrage(data);

  const nutzer = await db.doc(`users/${uid}`).get();
  const rolle = nutzer.exists ? (nutzer.data() || {}).role : null;
  if (!ROLLEN_EIGENES_REZEPT.includes(rolle)) {
    throw fehler('permission-denied', 'Zutaten-IDs ordnen Autor, Moderatoren und Admins zu.');
  }

  await pruefeReferenzen(db, anfrage.zuordnungen);

  const ref = db.collection('recipes').doc(anfrage.recipeId);
  return db.runTransaction(async (tx) => {
    const rezept = await tx.get(ref);
    if (!rezept.exists) throw fehler('not-found', 'Das Rezept gibt es nicht mehr.');
    const daten = rezept.data() || {};
    const istAutor = daten.authorId === uid;
    if (!istAutor && !ROLLEN_FREMDE_REZEPTE.includes(rolle)) {
      throw fehler('permission-denied', 'Zutaten-IDs fremder Rezepte ordnen nur Moderatoren und Admins zu.');
    }
    const neu = wendeZuordnungenAn(daten[anfrage.feld], anfrage.zuordnungen);
    tx.update(ref, {[anfrage.feld]: neu, updatedAt: FieldValue.serverTimestamp()});
    return {geaendert: anfrage.zuordnungen.length};
  });
}

module.exports = {
  ZuordnungsFehler,
  pruefeAnfrage,
  wendeZuordnungenAn,
  ordneZutatenIdsZu,
  ROLLEN_FREMDE_REZEPTE,
};
