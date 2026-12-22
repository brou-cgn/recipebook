/**
 * Nutzungszähler ohne Personenbezug (Fahrplan zum Abendplaner, Paket 5).
 *
 * Ziel: sehen, ob Mitglieder Abende planen und nach Plan kochen, ohne zu sehen, wer. Dafür gibt es
 * je Berliner Kalendertag ein Dokument nutzungTage/{JJJJ-MM-TT} mit Summen über alle. Es enthält
 * keine Namen, keine uids und keine IDs von Rezepten, Menüs oder Events, auch nicht verschlüsselt.
 * Personenkennungen liest der Lauf nur im Speicher, um zu zählen (etwa wie viele verschiedene
 * Mitglieder aktiv waren); gespeichert wird allein die Zahl. pruefeZaehler lässt vor jedem
 * Schreiben nur die Felder aus ZAEHLER_SCHEMA mit ganzen Zahlen ab 0 durch.
 *
 * Zähler (Version 2):
 *   menues        neu (am Tag angelegt), davon fuerSpaeter (Menüdatum nach dem Anlegetag; das
 *                 Formular setzt sonst das heutige Datum ein), mitEvent, abDreiGerichten
 *   ablaeufe      gerechnet (seit Version 2: wie oft am Tag der Ablauf eines Menüs gerechnet wurde, Paket 10;
 *                 Untergrenze: Ein gelöschtes Menü nimmt seine Zahl mit, ein Tag vor Version 2 hat keine)
 *   abende        geplant (Menüs mit Datum = Tag und mindestens drei Gerichten), gekocht (davon
 *                 mindestens ein Gericht mit Kochtagebuch-Eintrag für den Tag), gerichteGeplant,
 *                 gerichteGekocht
 *   kochtagebuch  neu (am Tag erfasste Einträge, „Heute gekocht“ und Nachträge)
 *   events        neu (am Tag angelegt; Events tragen createdAt erst ab Paket 5), amTag (Datum =
 *                 Tag), mitMenue (davon mit verknüpftem Menü)
 *   kochsitzungen mehrereRezepte: Kochsitzungen, die auf mindestens zwei Rezepte wachsen. Zählt nicht
 *                 der Nachtlauf, sondern der Trigger auf cookingSessions (handlers/nutzung.js),
 *                 weil eine Sitzung keinen Verlauf hat und am Ende geleert wird.
 *   rezepte       neu (ohne unfertige Importe und Rezeptversionen), perLink je Quelle der Seite
 *   importFehler  je Quelle: Summe über alle Ursachen aus den Tageszählern des Import-Protokolls
 *                 (importTage, shared/importProtokoll.js; Paket 4, PR 3). Tage vor dessen Start zählen 0.
 *   ki            scanAufrufe: Summe des gemeinsamen KI-Tageslimits (aiScanLimits: Importe,
 *                 Foto-Scans, Weinetiketten)
 *   personen      aktiv7Tage (verschiedene angemeldete Mitglieder mit App-Aufruf in den 7 Tagen bis
 *                 einschließlich des Tags), planend7Tage (verschiedene Mitglieder, die in diesen 7
 *                 Tagen ein Menü für später angelegt haben)
 *
 * Bei wenigen Mitgliedern sind Summen nicht anonym: Wer die Runde kennt, ahnt oft, wer gezählt
 * wurde. Deshalb lesen die Tagesdokumente nur Admins und Moderatoren (firestore.rules).
 *
 * Der Nachtlauf rechnet jede Nacht die letzten 7 Tage neu: Kochtagebuch-Einträge kommen oft
 * nachträglich, ein Import wird erst später bestätigt. Er schreibt nur seine Felder (mergeFields),
 * den Zähler der Kochsitzungen lässt er stehen. Jede Abfrage hat ein Limit; erreicht sie es, bricht
 * der Lauf ab, statt zu wenig zu zählen.
 *
 * Die Logik hängt nur an `db` und `FieldValue`, damit sie ohne Emulator testbar ist; die geplante
 * Function und der Trigger stehen in handlers/nutzung.js.
 */

const {berlinDate, startOfBerlinDay} = require('./callLogConsolidation');
const {PLATTFORMEN, erkenneLink} = require('./shared/linkQuelle');

// 2 seit PR 3 von Paket 10 (22.12.2026): Gruppe ablaeufe.
const VERSION = 2;
const SAMMLUNG = 'nutzungTage';
// So viele Tage vor heute rechnet ein Lauf (neu).
const TAGE_NEU_RECHNEN = 7;
// Fenster der Personenzähler in Tagen, einschließlich des Tags selbst.
const PERSONEN_FENSTER = 7;
// Ein Menü zählt als Abend ab so vielen Gerichten.
const GERICHTE_FUER_ABEND = 3;
// Höchstzahl Dokumente je Abfrage. Wird sie erreicht, bricht der Lauf ab (zu wenig gezählt).
const MAX_DOKUMENTE = 5000;
// `ablauf.rechenTage` schreibt die App. Mehr Rechnungen je Menü und Tag zählen nicht, damit ein Fehler dort die Summe
// nicht sprengt.
const RECHNUNGEN_JE_MENUE = 50;
// Firestore erlaubt höchstens 30 Werte in einer in-Abfrage.
const IN_GRENZE = 30;

// Quellen wie die Link-Erkennung der Importe (Tech-Check P42), eine Stelle für beide.
const QUELLEN = PLATTFORMEN;
const FEHLER_QUELLEN = Object.freeze([...QUELLEN, 'ohneLink']);

const nullen = (felder) => Object.fromEntries(felder.map((feld) => [feld, 0]));

/** Alle Zähler eines Tages mit 0. Bestimmt zugleich, welche Felder es gibt. */
function leererTag() {
  return {
    menues: nullen(['neu', 'fuerSpaeter', 'mitEvent', 'abDreiGerichten']),
    ablaeufe: nullen(['gerechnet']),
    abende: nullen(['geplant', 'gekocht', 'gerichteGeplant', 'gerichteGekocht']),
    kochtagebuch: nullen(['neu']),
    events: nullen(['neu', 'amTag', 'mitMenue']),
    kochsitzungen: nullen(['mehrereRezepte']),
    rezepte: {neu: 0, perLink: nullen(QUELLEN)},
    importFehler: nullen(FEHLER_QUELLEN),
    ki: nullen(['scanAufrufe']),
    personen: nullen(['aktiv7Tage', 'planend7Tage']),
  };
}

function einfrieren(wert) {
  if (wert && typeof wert === 'object') Object.values(wert).forEach(einfrieren);
  return Object.freeze(wert);
}

const ZAEHLER_SCHEMA = einfrieren(leererTag());
// Gruppen, die der Nachtlauf schreibt; kochsitzungen zählt der Trigger.
const NACHTLAUF_GRUPPEN = Object.freeze(Object.keys(ZAEHLER_SCHEMA).filter((gruppe) => gruppe !== 'kochsitzungen'));
const TAG_MUSTER = /^\d{4}-\d{2}-\d{2}$/;

const istPlainObject = (wert) => Boolean(wert) && typeof wert === 'object' && !Array.isArray(wert) &&
  Object.getPrototypeOf(wert) === Object.prototype;

/**
 * Prüft Zähler gegen ZAEHLER_SCHEMA: nur bekannte Gruppen, je Gruppe genau die Felder des Schemas,
 * jedes Blatt eine ganze Zahl ab 0. Text, Listen oder unbekannte Schlüssel (etwa eine uid als
 * Schlüssel) werden abgelehnt. Die Fehlermeldung nennt nur den Pfad, nie den Wert.
 * @param {object} zaehler - Gruppen wie in ZAEHLER_SCHEMA (alle oder ein Teil)
 * @throws {Error}
 */
function pruefeZaehler(zaehler) {
  if (!istPlainObject(zaehler)) throw new Error('nutzungZaehler: Zähler sind kein Objekt');
  const pruefe = (wert, schema, pfad) => {
    if (typeof schema === 'number') {
      if (!Number.isSafeInteger(wert) || wert < 0) throw new Error(`nutzungZaehler: ${pfad} ist keine ganze Zahl ab 0`);
      return;
    }
    if (!istPlainObject(wert)) throw new Error(`nutzungZaehler: ${pfad} ist keine Gruppe`);
    const erwartet = Object.keys(schema);
    const vorhanden = Object.keys(wert);
    const fremd = vorhanden.filter((feld) => !erwartet.includes(feld));
    if (fremd.length > 0) throw new Error(`nutzungZaehler: ${pfad} enthält unbekannte Felder (${fremd.length})`);
    const fehlend = erwartet.filter((feld) => !vorhanden.includes(feld));
    if (fehlend.length > 0) throw new Error(`nutzungZaehler: ${pfad} fehlt ${fehlend.join(', ')}`);
    erwartet.forEach((feld) => pruefe(wert[feld], schema[feld], `${pfad}.${feld}`));
  };
  for (const [gruppe, wert] of Object.entries(zaehler)) {
    if (!Object.prototype.hasOwnProperty.call(ZAEHLER_SCHEMA, gruppe)) {
      throw new Error('nutzungZaehler: unbekannte Gruppe');
    }
    pruefe(wert, ZAEHLER_SCHEMA[gruppe], gruppe);
  }
}

/**
 * Quelle eines Links, nur als feste Kategorie (nie die Domain selbst). Erkennung über erkenneLink
 * (shared/linkQuelle.js); ein Link ohne Schema gilt als https, alles Unlesbare als `web`.
 * @param {string} url
 * @return {string} eine von QUELLEN
 */
function quelleAusUrl(url) {
  const eingabe = String(url || '').trim();
  const link = erkenneLink(eingabe) || erkenneLink(`https://${eingabe}`);
  return link && QUELLEN.includes(link.plattform) ? link.plattform : 'web';
}

/** Firestore-Zeitstempel, Date oder ISO-Text als Date; sonst null. */
function zuDatum(wert) {
  if (!wert) return null;
  if (typeof wert.toDate === 'function') return wert.toDate();
  if (wert instanceof Date) return Number.isNaN(wert.getTime()) ? null : wert;
  if (typeof wert === 'string') {
    const datum = new Date(wert);
    return Number.isNaN(datum.getTime()) ? null : datum;
  }
  return null;
}

/** Berliner Kalendertag (JJJJ-MM-TT) eines Zeitpunkts, null ohne gültiges Datum. */
function tagVon(wert) {
  const datum = zuDatum(wert);
  return datum ? berlinDate(datum).key : null;
}

/** Tag um n Tage verschoben (Kalenderrechnung, ohne Uhrzeit). */
function verschiebeTag(tag, tage) {
  const [jahr, monat, tagImMonat] = tag.split('-').map(Number);
  return new Date(Date.UTC(jahr, monat - 1, tagImMonat + tage)).toISOString().slice(0, 10);
}

/** Beginn eines Berliner Tags (0:00 Ortszeit) als Zeitpunkt. */
function tagBeginn(tag) {
  const [jahr, monat, tagImMonat] = tag.split('-').map(Number);
  return startOfBerlinDay(jahr, monat, tagImMonat);
}

/** Verschiedene Rezept-IDs eines Menüs (Gänge, dazu das alte Feld recipeIds). */
function gerichteVon(menue) {
  const ids = new Set();
  const nimm = (liste) => (Array.isArray(liste) ? liste : []).forEach((id) => {
    if (typeof id === 'string' && id) ids.add(id);
  });
  (Array.isArray(menue.sections) ? menue.sections : []).forEach((gang) => nimm(gang && gang.recipeIds));
  nimm(menue.recipeIds);
  return ids;
}

const gueltigerTag = (wert) => typeof wert === 'string' && TAG_MUSTER.test(wert);
const text = (wert) => (typeof wert === 'string' ? wert : '');

/** Liest eine Abfrage mit Limit; erreicht sie es, bricht der Lauf ab. */
async function lese(abfrage, name) {
  const snapshot = await abfrage.limit(MAX_DOKUMENTE).get();
  if (snapshot.docs.length >= MAX_DOKUMENTE) {
    throw new Error(`nutzungZaehler: Abfrage ${name} erreicht ${MAX_DOKUMENTE} Dokumente`);
  }
  return snapshot.docs;
}

/**
 * Liest, was die Zähler der Tage brauchen, und behält davon nur die nötigen Felder.
 * @param {object} db - Firestore (Admin SDK)
 * @param {string[]} tage - aufsteigend, JJJJ-MM-TT
 * @return {Promise<object>} Rohdaten für berechneTage
 */
async function sammleRohdaten(db, tage) {
  const ersterTag = tage[0];
  const letzterTag = tage[tage.length - 1];
  const beginn = tagBeginn(ersterTag);
  const ende = tagBeginn(verschiebeTag(letzterTag, 1));
  const personenBeginn = tagBeginn(verschiebeTag(ersterTag, -(PERSONEN_FENSTER - 1)));
  const zeitraum = (sammlung, feld, von, bis) => db.collection(sammlung).where(feld, '>=', von).where(feld, '<', bis);
  const menueFelder = ['authorId', 'menuDate', 'eventId', 'sections', 'recipeIds', 'createdAt'];

  const [menuesAngelegt, menuesAmTag, kochtermine, kochtagebuch, eventsAmTag, eventsAngelegt,
    rezepteZeit, rezepteText, fehler, kiZaehler, appAufrufe, ablaeufe] = await Promise.all([
    lese(zeitraum('menus', 'createdAt', personenBeginn, ende).select(...menueFelder), 'menus.createdAt'),
    lese(db.collection('menus').where('menuDate', '>=', ersterTag).where('menuDate', '<=', letzterTag)
        .select(...menueFelder), 'menus.menuDate'),
    lese(zeitraum('cookDates', 'date', beginn, ende).select('recipeId', 'date'), 'cookDates.date'),
    lese(zeitraum('cookDates', 'createdAt', beginn, ende).select('createdAt'), 'cookDates.createdAt'),
    lese(db.collectionGroup('events').where('date', '>=', ersterTag).where('date', '<=', letzterTag)
        .select('date'), 'events.date'),
    lese(db.collectionGroup('events').where('createdAt', '>=', beginn).where('createdAt', '<', ende)
        .select('createdAt'), 'events.createdAt'),
    lese(zeitraum('recipes', 'createdAt', beginn, ende)
        .select('createdAt', 'sourceUrl', 'isTemp', 'importStatus', 'parentRecipeId'), 'recipes.createdAt'),
    // Ältere Rezepte tragen createdAt als ISO-Text (Tech-Check A18); Firestore vergleicht nur gleiche Typen.
    lese(zeitraum('recipes', 'createdAt', beginn.toISOString(), ende.toISOString())
        .select('createdAt', 'sourceUrl', 'isTemp', 'importStatus', 'parentRecipeId'), 'recipes.createdAt (Text)'),
    lese(db.collection('importTage').where('tag', '>=', ersterTag).where('tag', '<=', letzterTag)
        .select('tag', 'fehler'), 'importTage.tag'),
    lese(db.collection('aiScanLimits').where('date', '>=', ersterTag).where('date', '<=', letzterTag)
        .select('date', 'count'), 'aiScanLimits.date'),
    lese(zeitraum('appCalls', 'timestamp', personenBeginn, ende).select('userId', 'isGuest', 'timestamp'),
        'appCalls.timestamp'),
    // Der letzte Lauf entscheidet nur, ob das Menü gelesen wird; gezählt wird nach rechenTage.
    lese(db.collection('menus').where('ablauf.berechnetAm', '>=', beginn.getTime()).select('ablauf.rechenTage'),
        'menus.ablauf.berechnetAm'),
  ]);

  // Events liegen unter users/{uid}/events; der Eigentümer steht nur im Pfad.
  const events = eventsAmTag
      .filter((doc) => doc.ref && doc.ref.parent && doc.ref.parent.parent && doc.ref.parent.parent.parent &&
        doc.ref.parent.parent.parent.id === 'users')
      .map((doc) => ({id: doc.id, besitzer: doc.ref.parent.parent.id, date: doc.data().date}));
  const eventIds = [...new Set(events.map((event) => event.id))];
  const verknuepfteMenues = [];
  for (let i = 0; i < eventIds.length; i += IN_GRENZE) {
    const teil = eventIds.slice(i, i + IN_GRENZE);
    const docs = await lese(db.collection('menus').where('eventId', 'in', teil).select('eventId', 'eventOwnerId'),
        'menus.eventId');
    docs.forEach((doc) => verknuepfteMenues.push({eventId: doc.data().eventId, eventOwnerId: doc.data().eventOwnerId}));
  }

  const rezepte = new Map();
  [...rezepteZeit, ...rezepteText].forEach((doc) => rezepte.set(doc.id, doc.data()));

  return {
    menuesAngelegt: menuesAngelegt.map((doc) => doc.data()),
    menuesAmTag: menuesAmTag.map((doc) => doc.data()),
    kochtermine: kochtermine.map((doc) => doc.data()),
    kochtagebuch: kochtagebuch.map((doc) => doc.data()),
    events,
    eventsAngelegt: eventsAngelegt.map((doc) => doc.data()),
    verknuepfteMenues,
    rezepte: [...rezepte.values()],
    importFehler: fehler.map((doc) => doc.data()),
    kiZaehler: kiZaehler.map((doc) => doc.data()),
    appAufrufe: appAufrufe.map((doc) => doc.data()),
    rechenTage: ablaeufe.map((doc) => (doc.data().ablauf || {}).rechenTage),
  };
}

/**
 * Rechnet die Zähler der Tage aus den Rohdaten. Rein, ohne Firestore.
 * @param {object} roh - Ergebnis von sammleRohdaten
 * @param {string[]} tage - JJJJ-MM-TT
 * @return {Map<string, object>} Tag -> Zähler wie leererTag() (kochsitzungen bleibt 0)
 */
function berechneTage(roh, tage) {
  const ergebnis = new Map(tage.map((tag) => [tag, leererTag()]));
  const zaehlerVon = (tag) => ergebnis.get(tag);
  const imFenster = (tag, bisTag) => tag && tag >= verschiebeTag(bisTag, -(PERSONEN_FENSTER - 1)) && tag <= bisTag;

  // Menüs, nach Anlegetag. fuerSpaeter: Datum nach dem Anlegetag.
  const angelegt = (roh.menuesAngelegt || []).map((menue) => {
    const anlegetag = tagVon(menue.createdAt);
    return {
      anlegetag,
      autor: text(menue.authorId),
      fuerSpaeter: Boolean(anlegetag) && gueltigerTag(menue.menuDate) && menue.menuDate > anlegetag,
      mitEvent: text(menue.eventId) !== '',
      gerichte: gerichteVon(menue).size,
    };
  });
  angelegt.forEach((menue) => {
    const zaehler = zaehlerVon(menue.anlegetag);
    if (!zaehler) return;
    zaehler.menues.neu += 1;
    if (menue.fuerSpaeter) zaehler.menues.fuerSpaeter += 1;
    if (menue.mitEvent) zaehler.menues.mitEvent += 1;
    if (menue.gerichte >= GERICHTE_FUER_ABEND) zaehler.menues.abDreiGerichten += 1;
  });

  // Abläufe: Die App führt am Menü Buch, wie oft an welchem Tag gerechnet wurde (rechenTageMit in menuePlan.js).
  (roh.rechenTage || []).filter(istPlainObject).forEach((rechenTage) => {
    tage.forEach((tag) => {
      const anzahl = Object.prototype.hasOwnProperty.call(rechenTage, tag) ? rechenTage[tag] : 0;
      if (Number.isSafeInteger(anzahl) && anzahl > 0) {
        zaehlerVon(tag).ablaeufe.gerechnet += Math.min(anzahl, RECHNUNGEN_JE_MENUE);
      }
    });
  });

  // Abende: Menüs mit Datum = Tag und mindestens drei Gerichten; gekocht laut Kochtagebuch.
  const gekochtAm = new Map();
  (roh.kochtermine || []).forEach((eintrag) => {
    const tag = tagVon(eintrag.date);
    if (!tag || !text(eintrag.recipeId)) return;
    if (!gekochtAm.has(tag)) gekochtAm.set(tag, new Set());
    gekochtAm.get(tag).add(eintrag.recipeId);
  });
  (roh.menuesAmTag || []).forEach((menue) => {
    const zaehler = gueltigerTag(menue.menuDate) ? zaehlerVon(menue.menuDate) : null;
    if (!zaehler) return;
    const gerichte = gerichteVon(menue);
    if (gerichte.size < GERICHTE_FUER_ABEND) return;
    const gekocht = gekochtAm.get(menue.menuDate) || new Set();
    const anzahlGekocht = [...gerichte].filter((id) => gekocht.has(id)).length;
    zaehler.abende.geplant += 1;
    zaehler.abende.gerichteGeplant += gerichte.size;
    zaehler.abende.gerichteGekocht += anzahlGekocht;
    if (anzahlGekocht > 0) zaehler.abende.gekocht += 1;
  });

  (roh.kochtagebuch || []).forEach((eintrag) => {
    const zaehler = zaehlerVon(tagVon(eintrag.createdAt));
    if (zaehler) zaehler.kochtagebuch.neu += 1;
  });

  // Events: angelegt am Tag, stattfindend am Tag und davon mit Menü.
  (roh.eventsAngelegt || []).forEach((event) => {
    const zaehler = zaehlerVon(tagVon(event.createdAt));
    if (zaehler) zaehler.events.neu += 1;
  });
  const menueZuEvent = (event) => (roh.verknuepfteMenues || []).some((menue) => menue.eventId === event.id &&
    (!text(menue.eventOwnerId) || menue.eventOwnerId === event.besitzer));
  (roh.events || []).forEach((event) => {
    const zaehler = gueltigerTag(event.date) ? zaehlerVon(event.date) : null;
    if (!zaehler) return;
    zaehler.events.amTag += 1;
    if (menueZuEvent(event)) zaehler.events.mitMenue += 1;
  });

  // Rezepte: unfertige Importe (isTemp, importStatus) und Versionen zählen nicht als neues Rezept.
  (roh.rezepte || []).forEach((rezept) => {
    const zaehler = zaehlerVon(tagVon(rezept.createdAt));
    if (!zaehler || rezept.isTemp === true || rezept.importStatus != null || text(rezept.parentRecipeId)) return;
    zaehler.rezepte.neu += 1;
    if (text(rezept.sourceUrl).trim()) zaehler.rezepte.perLink[quelleAusUrl(rezept.sourceUrl)] += 1;
  });

  // Importfehler: Tageszähler des Import-Protokolls (importTage), je Quelle die Summe über alle Ursachen.
  // Unbekannte Quellen und alles außer ganzen Zahlen ab 1 fallen weg.
  (roh.importFehler || []).forEach((eintrag) => {
    const zaehler = gueltigerTag(eintrag.tag) ? zaehlerVon(eintrag.tag) : null;
    const fehler = eintrag.fehler;
    if (!zaehler || !fehler || typeof fehler !== 'object') return;
    FEHLER_QUELLEN.forEach((quelle) => {
      const jeUrsache = fehler[quelle];
      if (!jeUrsache || typeof jeUrsache !== 'object') return;
      Object.values(jeUrsache).forEach((anzahl) => {
        if (Number.isSafeInteger(anzahl) && anzahl > 0) zaehler.importFehler[quelle] += anzahl;
      });
    });
  });

  (roh.kiZaehler || []).forEach((eintrag) => {
    const zaehler = gueltigerTag(eintrag.date) ? zaehlerVon(eintrag.date) : null;
    if (zaehler && Number.isSafeInteger(eintrag.count) && eintrag.count > 0) zaehler.ki.scanAufrufe += eintrag.count;
  });

  // Personen: nur die Anzahl verschiedener Mitglieder; die Kennungen verlassen diese Funktion nicht.
  const aufrufe = (roh.appAufrufe || [])
      .filter((aufruf) => aufruf.isGuest !== true && text(aufruf.userId))
      .map((aufruf) => ({tag: tagVon(aufruf.timestamp), person: aufruf.userId}));
  tage.forEach((tag) => {
    const zaehler = zaehlerVon(tag);
    zaehler.personen.aktiv7Tage = new Set(aufrufe.filter((a) => imFenster(a.tag, tag)).map((a) => a.person)).size;
    zaehler.personen.planend7Tage = new Set(angelegt
        .filter((menue) => menue.fuerSpaeter && menue.autor && imFenster(menue.anlegetag, tag))
        .map((menue) => menue.autor)).size;
  });

  return ergebnis;
}

/**
 * Die Tage, die ein Lauf rechnet: die letzten TAGE_NEU_RECHNEN vor heute (Berlin), aufsteigend.
 * @param {Date} jetzt
 * @param {number} [anzahl]
 * @return {string[]}
 */
function tageVor(jetzt, anzahl = TAGE_NEU_RECHNEN) {
  const heute = berlinDate(jetzt).key;
  return Array.from({length: anzahl}, (_, i) => verschiebeTag(heute, i - anzahl));
}

/**
 * Nachtlauf: rechnet die letzten Tage und schreibt je Tag ein Dokument (nur die Felder des
 * Nachtlaufs; kochsitzungen bleibt). Alle Tage in einem Batch.
 * @param {{db: object, FieldValue: object, jetzt: Date, anzahl?: number}} deps
 * @return {Promise<{tage: string[], zaehler: Map<string, object>}>}
 */
async function nutzungZaehlen({db, FieldValue, jetzt, anzahl = TAGE_NEU_RECHNEN}) {
  const tage = tageVor(jetzt, anzahl);
  const zaehler = berechneTage(await sammleRohdaten(db, tage), tage);
  const batch = db.batch();
  for (const tag of tage) {
    const gruppen = Object.fromEntries(NACHTLAUF_GRUPPEN.map((gruppe) => [gruppe, zaehler.get(tag)[gruppe]]));
    pruefeZaehler(gruppen);
    batch.set(db.collection(SAMMLUNG).doc(tag),
        {tag, version: VERSION, berechnetAm: FieldValue.serverTimestamp(), ...gruppen},
        {mergeFields: ['tag', 'version', 'berechnetAm', ...NACHTLAUF_GRUPPEN]});
  }
  await batch.commit();
  return {tage, zaehler};
}

/** Anzahl der Rezepte einer Kochsitzung (cookingSessions/{uid}). */
function rezepteDerSitzung(daten) {
  return daten && Array.isArray(daten.recipes) ? daten.recipes.length : 0;
}

/**
 * Wächst eine Kochsitzung auf mindestens zwei Rezepte, zählt der Tag eins hoch. Ohne Kennung:
 * geschrieben wird nur der Zähler im Tagesdokument.
 * @param {{db: object, FieldValue: object, jetzt: Date, vorher: ?object, nachher: ?object}} deps
 * @return {Promise<boolean>} true, wenn gezählt wurde
 */
async function zaehleKochsitzung({db, FieldValue, jetzt, vorher, nachher}) {
  if (!(rezepteDerSitzung(vorher) < 2 && rezepteDerSitzung(nachher) >= 2)) return false;
  const tag = berlinDate(jetzt).key;
  await db.collection(SAMMLUNG).doc(tag).set(
      {tag, version: VERSION, kochsitzungen: {mehrereRezepte: FieldValue.increment(1)}},
      {merge: true});
  return true;
}

/** Kurze Zusammenfassung für das Log: nur Zahlen des letzten Tags. */
function formatiereZusammenfassung({tage, zaehler}) {
  const tag = tage[tage.length - 1];
  const z = zaehler.get(tag);
  return `${tage.length} Tage gerechnet (${tage[0]} bis ${tag}); ${tag}: ` +
    `Menüs ${z.menues.neu} (für später ${z.menues.fuerSpaeter}), Abläufe ${z.ablaeufe.gerechnet}, Abende ${z.abende.geplant} ` +
    `(gekocht ${z.abende.gekocht}), Kochtagebuch ${z.kochtagebuch.neu}, Rezepte ${z.rezepte.neu}, ` +
    `KI ${z.ki.scanAufrufe}, aktiv 7 Tage ${z.personen.aktiv7Tage}`;
}

module.exports = {
  VERSION,
  SAMMLUNG,
  TAGE_NEU_RECHNEN,
  MAX_DOKUMENTE,
  QUELLEN,
  FEHLER_QUELLEN,
  ZAEHLER_SCHEMA,
  NACHTLAUF_GRUPPEN,
  leererTag,
  pruefeZaehler,
  quelleAusUrl,
  verschiebeTag,
  tageVor,
  sammleRohdaten,
  berechneTage,
  nutzungZaehlen,
  zaehleKochsitzung,
  formatiereZusammenfassung,
};
