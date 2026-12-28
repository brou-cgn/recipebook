/**
 * Umbenannte und gelöschte Küchentypen und Speisekategorien nachziehen (Tech-Check P61).
 *
 * Rezepte, Kochschule, Themen, Symbole und Kategoriebilder nennen einen Eintrag der Listen beim Namen. Wer ihn unter
 * Einstellungen › Listen & Kategorien oder im Küchenbetrieb umbenennt oder löscht, darf fremde Rezepte, Symbole und Bilder
 * nicht selbst schreiben. Das übernimmt diese Function, und nur das (Entscheidung des Eigentümers, 28.12.2026). Die Liste
 * selbst speichert die App.
 *
 * Alles geschieht in einer Transaktion: Scheitert sie, ist nichts geändert, und derselbe Aufruf lässt sich wiederholen.
 *
 * Der Callable uebernimmListenAenderungen in handlers/listen.js ist eine dünne Hülle; die Logik hängt nur an `db` und
 * `FieldValue`, damit sie ohne Emulator testbar ist.
 */

/** Liste in settings/app -> Feld am Rezept (und an der Kochschule), Feld in der Rezepte-Regel eines Themas. */
const LISTEN = {
  cuisineTypes: {rezeptFeld: 'kulinarik', themenFeld: 'cuisines'},
  mealCategories: {rezeptFeld: 'speisekategorie', themenFeld: 'mealCategories'},
};
const MAX_AENDERUNGEN = 100;
const MAX_NAMENSLAENGE = 100;
/** So viele Werte nimmt array-contains-any. */
const NAMEN_JE_ABFRAGE = 30;
/** Themen für „Für dich entdeckt“, von Hand gepflegt; 20 im Dezember 2026. */
const MAX_THEMEN = 500;

/** Fehler mit dem Code, den der Callable als HttpsError weitergibt. */
class ListenFehler extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

const istName = (wert) => typeof wert === 'string' && wert.trim() !== '' && wert.length <= MAX_NAMENSLAENGE;

/**
 * @param {Object} data - request.data: {liste, aenderungen: [{von, nach}]}; `nach` ist null, wenn der Eintrag gelöscht wurde
 * @return {{liste: string, aenderungen: Map<string, (string|null)>}} aenderungen: bisheriger Name -> neuer Name oder null
 */
function pruefeAnfrage(data) {
  const liste = data?.liste;
  if (typeof liste !== 'string' || !Object.hasOwn(LISTEN, liste)) {
    throw new ListenFehler('invalid-argument', `liste muss eine von ${Object.keys(LISTEN).join(', ')} sein.`);
  }
  const roh = data.aenderungen;
  if (!Array.isArray(roh) || roh.length === 0 || roh.length > MAX_AENDERUNGEN) {
    throw new ListenFehler('invalid-argument', `aenderungen muss 1 bis ${MAX_AENDERUNGEN} Einträge haben.`);
  }
  const aenderungen = new Map();
  for (const eintrag of roh) {
    const nach = eintrag?.nach ?? null;
    if (!istName(eintrag?.von) || (nach !== null && !istName(nach))) {
      throw new ListenFehler('invalid-argument', `Ein Name hat 1 bis ${MAX_NAMENSLAENGE} Zeichen.`);
    }
    if (aenderungen.has(eintrag.von)) {
      throw new ListenFehler('invalid-argument', `„${eintrag.von}“ steht doppelt in aenderungen.`);
    }
    aenderungen.set(eintrag.von, nach);
  }
  return {liste, aenderungen};
}

/**
 * Moderatoren und Admins, dazu „Bearbeiten“ mit einem Recht, das den Reiter Küchenbetrieb › Kulinariktypen öffnet. Die Listen selbst
 * dürfen genau diese Rollen schreiben (firestore.rules, settings/app).
 */
async function darfListenAendern(db, uid) {
  const rolle = (await db.doc(`users/${uid}`).get()).data()?.role;
  if (rolle === 'admin' || rolle === 'moderator') return true;
  if (rolle !== 'edit') return false;
  const rechte = (await db.doc('rolePermissions/edit').get()).data();
  return rechte?.appCalls === true || rechte?.kuecheFab === true;
}

/**
 * Alle Namen auf einmal, damit sich Umbenennungen nicht ins Gehege kommen (A heißt jetzt B, C heißt jetzt A).
 * @return {(string[]|null)} die neuen Werte ohne Gelöschte und Doppelte; null, wenn alles bleibt
 */
function neueNamen(namen, aenderungen) {
  if (!Array.isArray(namen) || !namen.some((name) => aenderungen.has(name))) return null;
  const neu = namen.map((name) => (aenderungen.has(name) ? aenderungen.get(name) : name));
  return [...new Set(neu)].filter((name) => name !== null);
}

/** Schlüssel der Symbole eines Küchentyps (hell, dunkel) in buttonIcons, wie cuisineTypeIconKey in src/utils/buttonIconDefaults.js. */
const symbolSchluessel = (name) => ['', 'Dark'].map((endung) => `cuisineType__${name.replace(/\//g, '_')}${endung}`);

/** Verlegt die Symbole umbenannter Küchentypen unter den neuen Namen und löscht die der gelöschten. Liest, liefert das Schreiben. */
async function verlegeSymbole(db, tx, aenderungen, {FieldValue}) {
  const symbole = db.collection('buttonIcons');
  const alte = [...aenderungen.keys()].flatMap(symbolSchluessel);
  const neue = [...aenderungen.values()].flatMap((nach) => (nach === null ? [null, null] : symbolSchluessel(nach)));
  const gelesen = await tx.getAll(...alte.map((schluessel) => symbole.doc(schluessel)));
  const ziele = new Map();
  gelesen.forEach((symbol, i) => {
    if (symbol.exists && neue[i]) ziele.set(neue[i], symbol.data().value);
  });
  return () => {
    ziele.forEach((value, schluessel) => tx.set(symbole.doc(schluessel), {value, updatedAt: FieldValue.serverTimestamp()}));
    const ueberfluessig = gelesen.filter((symbol) => symbol.exists && !ziele.has(symbol.id));
    ueberfluessig.forEach((symbol) => tx.delete(symbol.ref));
    return gelesen.filter((symbol) => symbol.exists).length;
  };
}

/** Ersetzt die Namen in einem Feld aller Dokumente einer Sammlung, die einen davon tragen. Liest, liefert das Schreiben. */
async function ersetzeInFeld(db, tx, sammlung, feld, aenderungen, dazu = {}) {
  const namen = [...aenderungen.keys()];
  const abfragen = [];
  for (let i = 0; i < namen.length; i += NAMEN_JE_ABFRAGE) {
    abfragen.push(db.collection(sammlung).where(feld, 'array-contains-any', namen.slice(i, i + NAMEN_JE_ABFRAGE)).select(feld));
  }
  const gelesen = await Promise.all(abfragen.map((abfrage) => tx.get(abfrage)));
  const treffer = new Map(gelesen.flatMap(({docs}) => docs).map((doc) => [doc.id, doc]));
  return () => {
    treffer.forEach((doc) => tx.update(doc.ref, {[feld]: neueNamen(doc.get(feld), aenderungen), ...dazu}));
    return treffer.size;
  };
}

/**
 * Zieht die Rezepte-Regeln der Themen nach, aber nur beim Umbenennen: Fiele ein gelöschter Name aus der Regel, passte sie
 * womöglich auf alle Rezepte. So steht er weiter im Thema und lässt sich dort von Hand entfernen.
 */
async function ersetzeInThemen(db, tx, themenFeld, aenderungen) {
  const umbenannt = new Map([...aenderungen].filter(([, nach]) => nach !== null));
  if (umbenannt.size === 0) return () => 0;
  const {docs} = await tx.get(db.collection('discoverTopics').select('recipeRule').limit(MAX_THEMEN));
  return () => {
    let geaendert = 0;
    for (const doc of docs) {
      const felder = {};
      for (const art of ['include', 'exclude']) {
        const pfad = `recipeRule.${themenFeld}.${art}`;
        const neu = neueNamen(doc.get(pfad), umbenannt);
        if (neu) felder[pfad] = neu;
      }
      if (Object.keys(felder).length === 0) continue;
      tx.update(doc.ref, felder);
      geaendert += 1;
    }
    return geaendert;
  };
}

/**
 * @param {{db: Object, FieldValue: Object, uid: string, data: Object}} params - data: siehe pruefeAnfrage
 * @return {Promise<{rezepte: number, kochschule: number, themen: number, symbole: number, bilder: number}>} geänderte Dokumente
 */
async function uebernimmListenAenderungen({db, FieldValue, uid, data}) {
  const {liste, aenderungen} = pruefeAnfrage(data);
  if (!(await darfListenAendern(db, uid))) {
    throw new ListenFehler('permission-denied', 'Küchentypen und Speisekategorien darf deine Rolle nicht ändern.');
  }
  const {rezeptFeld, themenFeld} = LISTEN[liste];
  const nichts = () => 0;

  return db.runTransaction(async (tx) => {
    // Eine Transaktion liest nur, solange sie noch nichts geschrieben hat
    const [rezepte, themen, symbole, kochschule, bilder] = await Promise.all([
      ersetzeInFeld(db, tx, 'recipes', rezeptFeld, aenderungen, {updatedAt: FieldValue.serverTimestamp()}),
      ersetzeInThemen(db, tx, themenFeld, aenderungen),
      liste === 'cuisineTypes' ? verlegeSymbole(db, tx, aenderungen, {FieldValue}) : nichts,
      liste === 'mealCategories' ? ersetzeInFeld(db, tx, 'tutorials', rezeptFeld, aenderungen) : nichts,
      liste === 'mealCategories' ? ersetzeInFeld(db, tx, 'categoryImages', 'categories', aenderungen) : nichts,
    ]);
    return {rezepte: rezepte(), themen: themen(), symbole: symbole(), kochschule: kochschule(), bilder: bilder()};
  });
}

module.exports = {ListenFehler, uebernimmListenAenderungen};
