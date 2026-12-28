/**
 * Ablaufprofil je Rezept (Abendplaner Paket 6, Tracker docs/vorhaben/abendplaner.md).
 *
 * generateAblaufprofile schätzt für bis zu 20 Rezepte, in welchen Abschnitten ein Gericht entsteht
 * (Minuten, Hände, Gerät, Reihenfolge, wie lange ein Ergebnis warten darf), und schreibt die Schätzung
 * in den Teil `ki` von ablaufprofile/{recipeId}. Den Teil `autor` (Bestätigung über „Ablauf prüfen“)
 * fasst sie nicht an, außer bei „Neu schätzen“ und wenn sie die aktuellen Regeln nicht mehr erfüllt. Übersprungen
 * wird ohne KI-Aufruf, wenn ein Teil zum aktuellen Rezeptinhalt passt (inputHash) und die aktuelle Prüfung besteht,
 * das Rezept keine Schritte hat, gerade importiert wird oder genau dieser Inhalt schon einmal verworfen wurde
 * (`fehlversuch`). Besteht der geltende Teil die Prüfung nicht mehr (verschärfte Regeln), wird einmal neu
 * geschätzt; war es die Bestätigung, verwirft eine gültige neue Schätzung sie. Admins können einen Fehlversuch mit
 * `fehlversucheWiederholen: true` erneut schätzen lassen (Abnahme, Diagnose) und mit `neuSchaetzen: true` eine
 * gültige, aber falsche Schätzung ersetzen; besteht die neue Antwort die Prüfung, ist auch die Bestätigung weg
 * (`autor: null`), sonst bleibt alles, wie es war, und der Fehlversuch ist vermerkt.
 *
 * backfillAblaufprofile (nur admin) trägt Profile für den Bestand nach, seitenweise nach Dokument-ID
 * mit Cursor wie backfillWeinprofile. Gilt schon ein Teil und fehlen ihm nur die Namen der Teilerzeugnisse, benennt es nur die.
 *
 * Wie heißt, was nach einem Abschnitt daliegt (`ergebnis`, für die Mise en Place), fragt ../shared/ablaufNamen.js eigens: nach jeder
 * Schätzung und jedem Ergänzen in der Zeit, die dafür bleibt. Klappt das nicht, gilt der Ablauf ohne Namen.
 *
 * bestaetigeAblaufprofil („Ablauf prüfen“ am Rezept, PR 3) schreibt den Teil `autor`: eine Kopie des
 * geltenden Teils, in der nur die Minuten geändert sein dürfen. Kein KI-Aufruf.
 *
 * ergaenzeAblaufStufen (nur admin, Diagnose in „Ablauf prüfen“) ergänzt den geltenden Teil: fehlende Arbeit mit den Händen,
 * Betreuung, Schneiden und Wartestufen (../shared/ablaufErgaenzen.js). Minuten und Bestätigung bleiben. Der Name stammt aus der Zeit,
 * als es nur die Stufen waren; er bleibt, weil ältere App-Versionen im Cache ihn aufrufen.
 *
 * loescheAblaufprofil löscht das Profil mit dem Rezept.
 */

const {onCall, HttpsError} = require('firebase-functions/v2/https');
const {onDocumentWritten} = require('firebase-functions/v2/firestore');
const {getFirestore, FieldPath} = require('firebase-admin/firestore');
const {requireAiCaller} = require('../shared/auth');
const {ALLOWED_ORIGINS} = require('../shared/common');
const {consumeDailyQuota} = require('../shared/rateLimit');
const {geminiApiKey} = require('../shared/secrets');
const {antwortendesModell, denkEinstellung, geminiGenerateContentRequest} = require('../shared/geminiConfig');
const {isVisibleToUser} = require('../fuerDichEntdecktRotation');
const {
  SCHEMA_VERSION,
  REGEL_STAND,
  brauchtNeuenVersuch,
  MAX_ABSCHNITTE,
  MINUTEN_MIN,
  MINUTEN_MAX,
  ABLAUFPROFIL_RESPONSE_SCHEMA,
  ablaufInputHash,
  baueAblaufprofilPrompt,
  geltenderTeil,
  hatFehlversuch,
  nummerierteSchritte,
  portionenBasis,
  pruefeAblaufprofil,
  pruefeSchaetzung,
} = require('../shared/ablaufprofil');
const {
  ERGAENZEN_RESPONSE_SCHEMA,
  baueErgaenzenPrompt,
  offeneFragen,
  pruefeErgaenzung,
} = require('../shared/ablaufErgaenzen');
const {NAMEN_RESPONSE_SCHEMA, baueNamenPrompt, brauchtNamen, pruefeNamen} = require('../shared/ablaufNamen');

const PROFILE = 'ablaufprofile';
/** Modell der Aufgabe in GEMINI_MODELLE: das stärkere, wie beim Import (Messung in ../shared/geminiConfig.js). */
const AUFGABE = 'import';

/** Höchstens so viele Rezepte je Aufruf; der Client teilt größere Mengen auf. */
const MAX_REZEPTE_JE_AUFRUF = 20;
/** Gleichzeitige Gemini-Aufrufe je Function-Aufruf. */
const MAX_PARALLEL = 4;
/** Je Rezept, alle Fragen zusammen. Länger als beim Weinprofil: Die Antwort hat bis zu 15 Abschnitte. */
const GEMINI_TIMEOUT_MS = 60000;
/** Ein zweiter Versuch beginnt nur, wenn dafür noch so viel Zeit bleibt. */
const ZWEITER_VERSUCH_MINDESTENS_MS = 20000;
/** Ebenso die Frage nach den Namen: Im Probelauf vom 28.12.2026 dauerte sie höchstens 6 s. */
const NAMEN_MINDESTENS_MS = 10000;
const MAX_ID_LAENGE = 200;
/** So viel der verworfenen Antwort bleibt im Fehlversuch, damit sich der Grund nachvollziehen lässt. */
const ANTWORT_TEXT_MAX = 20000;
/** Backfill: Rezepte je Aufruf; 20 Rezepte zu je höchstens 60 s bei 4 parallel bleiben unter 540 s. */
const BACKFILL_ANZAHL_STANDARD = 12;
const BACKFILL_ANZAHL_MAX = 20;

/**
 * Tageslimit je Person in aiAblaufprofilLimits, Grenzen wie aiWeinprofilLimits. Gezählt wird jedes
 * Rezept, das Gemini schätzt; übersprungene zählen nicht. Gäste 0: requireAiCaller lehnt sie ab.
 */
const RATE_LIMITS_ABLAUFPROFIL = {
  admin: 5000,
  moderator: 1000,
  authenticated: 500,
  guest: 0,
};
const LIMIT_COLLECTION = 'aiAblaufprofilLimits';

/** Gründe in fehlerGruende der Antwort. */
const GRUND = {
  NICHT_GEFUNDEN: 'nichtGefunden',
  KEIN_ZUGRIFF: 'keinZugriff',
  KEINE_SCHRITTE: 'keineSchritte',
  IMPORT_LAEUFT: 'importLaeuft',
  FEHLVERSUCH: 'fehlversuch',
  TAGESLIMIT: 'tageslimit',
  KI_FEHLER: 'kiFehler',
  KI_UNGUELTIG: 'kiUngueltig',
  SPEICHERN: 'speichern',
  // nur ergaenzeAblaufStufen
  KEIN_ABLAUF: 'keinAblauf',
  GEAENDERT: 'geaendert',
};

/**
 * @param {*} wert - request.data.recipeIds
 * @return {string[]} geprüfte, eindeutige IDs
 */
function pruefeRecipeIds(wert) {
  if (!Array.isArray(wert) || wert.length === 0 || wert.length > MAX_REZEPTE_JE_AUFRUF) {
    throw new HttpsError(
        'invalid-argument',
        `recipeIds muss ein Array mit 1 bis ${MAX_REZEPTE_JE_AUFRUF} IDs sein`,
    );
  }
  const ids = wert.map((id) => (typeof id === 'string' ? id.trim() : ''));
  if (ids.some((id) => !id || id.includes('/') || id.length > MAX_ID_LAENGE)) {
    throw new HttpsError('invalid-argument', 'recipeIds enthält eine ungültige ID');
  }
  return [...new Set(ids)];
}

/**
 * @param {{isAdmin: boolean, isModerator: boolean, isAuthenticated: boolean}} caller
 * @return {number}
 */
const limitFuer = (caller) => (caller.isAdmin ? RATE_LIMITS_ABLAUFPROFIL.admin
  : caller.isModerator ? RATE_LIMITS_ABLAUFPROFIL.moderator
  : caller.isAuthenticated ? RATE_LIMITS_ABLAUFPROFIL.authenticated
  : RATE_LIMITS_ABLAUFPROFIL.guest);

/**
 * Führt `arbeit` für alle Einträge aus, höchstens `maxParallel` gleichzeitig.
 * @param {Array} eintraege
 * @param {number} maxParallel
 * @param {function(*): Promise<void>} arbeit
 * @return {Promise<void>}
 */
async function mitBegrenzterParallelitaet(eintraege, maxParallel, arbeit) {
  let naechster = 0;
  const arbeiter = async () => {
    while (naechster < eintraege.length) {
      const eintrag = eintraege[naechster];
      naechster += 1;
      await arbeit(eintrag);
    }
  };
  await Promise.all(Array.from({length: Math.min(maxParallel, eintraege.length)}, arbeiter));
}

/**
 * Besteht der gespeicherte Teil die aktuelle Prüfung? Nach einer Verschärfung der Regeln (ohne neue
 * SCHEMA_VERSION) gilt ein älterer Teil sonst weiter, obwohl eine neue Antwort gleichen Inhalts verworfen würde.
 * @param {object} teil - dokument.ki oder dokument.autor
 * @param {object} rezept
 * @return {boolean}
 */
const erfuelltRegeln = (teil, rezept) => !pruefeAblaufprofil({abschnitte: teil.abschnitte}, rezept, {gespeichert: true}).fehler;

/**
 * Warum wird ein Rezept nicht geschätzt? null: Es braucht eine Schätzung.
 * @param {object} rezept
 * @param {*} dokument - Daten aus ablaufprofile/{recipeId} oder undefined
 * @param {string} inputHash
 * @param {boolean} fehlversucheWiederholen
 * @param {boolean} [neuSchaetzen] - auch mit geltendem Teil (nur Admins, „Neu schätzen“ in der Diagnose)
 * @return {{uebersprungen: ('autor'|'ki')}|{grund: string}|null}
 */
function ohneSchaetzung(rezept, dokument, inputHash, fehlversucheWiederholen = false, neuSchaetzen = false) {
  if (rezept.importStatus) return {grund: GRUND.IMPORT_LAEUFT};
  if (nummerierteSchritte(rezept).length === 0) return {grund: GRUND.KEINE_SCHRITTE};
  if (neuSchaetzen) return null;
  const teil = geltenderTeil(dokument, inputHash);
  if (teil && erfuelltRegeln(dokument[teil], rezept)) return {uebersprungen: teil};
  if (!fehlversucheWiederholen && hatFehlversuch(dokument, inputHash) && !brauchtNeuenVersuch(dokument, rezept)) {
    return {grund: GRUND.FEHLVERSUCH};
  }
  return null;
}

/**
 * Muss eine gültige neue Schätzung die Bestätigung verwerfen? Bei „Neu schätzen“ immer; sonst, wenn die
 * Bestätigung noch zum Rezept passt: Dann wird nur geschätzt, weil sie die aktuellen Regeln nicht erfüllt
 * (ohneSchaetzung), und sie gälte sonst weiter. Eine ältere Bestätigung bleibt (Vorschläge in „Ablauf prüfen“).
 * @param {*} dokument
 * @param {string} inputHash
 * @param {boolean} neuSchaetzen
 * @return {boolean}
 */
const verwirftAutor = (dokument, inputHash, neuSchaetzen) => neuSchaetzen || geltenderTeil(dokument, inputHash) === 'autor';

/**
 * Ein Gemini-Aufruf (JSON mit festem Schema).
 * @param {string} apiKey
 * @param {string} id - Rezept-ID, nur für das Log
 * @param {{contents: Array<object>, responseSchema: object, hoechstensMs: number}} anfrage
 * @return {Promise<{text?: string, grund?: string, modell: string, modellAntwort: (string|null)}>} grund: keine Antwort bekommen
 */
async function rufeGemini(apiKey, id, {contents, responseSchema, hoechstensMs}) {
  const {url, headers, modell} = geminiGenerateContentRequest(apiKey, AUFGABE);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), hoechstensMs);
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        contents,
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema,
          thinkingConfig: denkEinstellung(AUFGABE),
        },
      }),
    });
    if (!response.ok) {
      console.error(`ablaufprofil: Gemini antwortet ${response.status} für Rezept ${id}`);
      return {grund: GRUND.KI_FEHLER, modell, modellAntwort: null};
    }
    const data = await response.json();
    const teile = data?.candidates?.[0]?.content?.parts ?? [];
    return {text: teile.map(({text}) => text ?? '').join(''), modell, modellAntwort: antwortendesModell(data)};
  } catch (error) {
    const art = error?.name === 'AbortError' ? 'Zeitüberschreitung' : error?.message;
    console.error(`ablaufprofil: Gemini nicht erreichbar für Rezept ${id}: ${art}`);
    return {grund: GRUND.KI_FEHLER, modell, modellAntwort: null};
  } finally {
    clearTimeout(timer);
  }
}

/**
 * @param {string} text - Antwort der KI
 * @param {function(*): object} pruefe
 * @return {object} was pruefe zurückgibt, oder {fehler: 'json'}
 */
function liesAntwort(text, pruefe) {
  let geparst;
  try {
    geparst = JSON.parse(text);
  } catch {
    return {fehler: 'json'};
  }
  return pruefe(geparst);
}

/** Eine verworfene Antwort gewinnt nie gegen eine gültige. Sonst zählt, wo weniger offen ist, bei Gleichstand die zweite: Sie kennt die Punkte. */
function bessereAntwort(erste, zweite) {
  if (zweite.fehler) return erste;
  return erste.fehler || zweite.maengel.length <= erste.maengel.length ? zweite : erste;
}

/**
 * Fragt Gemini zu einem Rezept und prüft die Antwort. Nennt die Prüfung Mängel, fragt sie genau einmal nach, im selben Gespräch und mit
 * der Zeit, die noch bleibt; scheitert das, gilt die erste Antwort. Fehler beenden nicht den ganzen Aufruf, sondern nur dieses Rezept.
 * @param {string} apiKey
 * @param {string} id - Rezept-ID, nur für das Log
 * @param {{prompt: string, responseSchema: object, pruefe: function(*): object}} auftrag - pruefe gibt {abschnitte, …, maengel?: string[]}
 *   oder {fehler, detail, maengel?: string[]} zurück
 * @param {number} [ende] - bis dahin, in Millisekunden wie Date.now()
 * @return {Promise<{abschnitte?: Array<object>, arbeitFehlt?: Array<object>, handgriffe?: Array<object>, grund?: string, fehler?: string,
 *   detail?: Array<(number|string)>, antwortText?: string, modell: string, modellAntwort: (string|null)}>} fehler: Code der Prüfung oder
 *   'json'; detail und antwortText (gekürzt) nur bei einer verworfenen Antwort
 */
async function frageGemini(apiKey, id, {prompt, responseSchema, pruefe}, ende = Date.now() + GEMINI_TIMEOUT_MS) {
  const frage = async (contents) => {
    const antwort = await rufeGemini(apiKey, id, {contents, responseSchema, hoechstensMs: ende - Date.now()});
    return antwort.grund ? antwort : {...antwort, ...liesAntwort(antwort.text, pruefe)};
  };
  const anfang = [{role: 'user', parts: [{text: prompt}]}];
  let ergebnis = await frage(anfang);
  if (ergebnis.maengel?.length > 0 && ende - Date.now() >= ZWEITER_VERSUCH_MINDESTENS_MS) {
    const nachfrage = `Das geht so nicht auf:\n${ergebnis.maengel.map((mangel) => `- ${mangel}`).join('\n')}\n` +
      'Gib die ganze Antwort noch einmal als JSON zurück, mit diesen Punkten richtig und dem Rest unverändert.';
    const zweites = await frage([
      ...anfang, {role: 'model', parts: [{text: ergebnis.text}]}, {role: 'user', parts: [{text: nachfrage}]},
    ]);
    console.log(`ablaufprofil: zweiter Versuch für Rezept ${id}, offene Punkte ${ergebnis.maengel.length} → ` +
      `${zweites.grund ?? zweites.fehler ?? zweites.maengel.length}`);
    if (!zweites.grund) ergebnis = bessereAntwort(ergebnis, zweites);
  }
  const {text, maengel: _maengel, ...rest} = ergebnis;
  if (!rest.fehler) return rest;
  const detail = rest.detail ?? null;
  console.error(`ablaufprofil: Antwort verworfen für Rezept ${id}: ${rest.fehler}${detail ? ` (${detail.join(', ')})` : ''}`);
  return {...rest, grund: GRUND.KI_UNGUELTIG, detail, antwortText: text.slice(0, ANTWORT_TEXT_MAX)};
}

/**
 * Fragt nach den Namen der Teilerzeugnisse.
 * @param {string} apiKey
 * @param {object} rezept - Rezept mit id
 * @param {Array<object>} abschnitte
 * @param {number} [ende] - wie in frageGemini
 * @return {Promise<object>} wie frageGemini, `abschnitte` nur mit Namen
 */
const benenne = (apiKey, rezept, abschnitte, ende) => frageGemini(apiKey, rezept.id, {
  prompt: baueNamenPrompt(rezept, abschnitte),
  responseSchema: NAMEN_RESPONSE_SCHEMA,
  pruefe: (antwort) => pruefeNamen(antwort, abschnitte),
}, ende);

/**
 * Stellt eine Frage, deren Antwort Abschnitte sind, und benennt danach in der übrigen Zeit, was nach jedem daliegt.
 * @param {string} apiKey
 * @param {object} rezept - Rezept mit id
 * @param {object} auftrag - wie in frageGemini
 * @return {Promise<object>} wie frageGemini; ohne Namen, wenn die Zeit nicht reicht oder die Antwort unbrauchbar ist
 */
async function frageMitNamen(apiKey, rezept, auftrag) {
  const ende = Date.now() + GEMINI_TIMEOUT_MS;
  const ergebnis = await frageGemini(apiKey, rezept.id, auftrag, ende);
  if (!ergebnis.abschnitte || ende - Date.now() < NAMEN_MINDESTENS_MS) return ergebnis;
  const {abschnitte = ergebnis.abschnitte} = await benenne(apiKey, rezept, ergebnis.abschnitte, ende);
  return {...ergebnis, abschnitte};
}

/**
 * Schätzt ein Rezept und schreibt den Teil `ki` (merge: `autor` bleibt, außer bei „Neu schätzen“). Eine
 * verworfene Antwort wird als `fehlversuch` vermerkt, mit Fehlercode, Angabe, was fehlte, und dem Anfang der
 * Antwort; ein Netz- oder Dienstfehler nicht: Den versucht der nächste Aufruf erneut.
 * @param {string} apiKey
 * @param {{id: string, rezept: object, inputHash: string, ref: object}} eintrag - ref auf ablaufprofile/{id}
 * @param {boolean} [autorVerwerfen] - eine gültige neue Schätzung verwirft auch die Bestätigung (`autor: null`),
 *   sonst gälte die alte weiter (verwirftAutor); eine verworfene lässt `ki` und `autor` stehen
 * @return {Promise<{ki?: object, autorVerworfen?: boolean, grund?: string}>}
 */
async function schaetzeUndSpeichere(apiKey, eintrag, autorVerwerfen = false) {
  const {rezept} = eintrag;
  const ergebnis = await frageMitNamen(apiKey, rezept, {
    prompt: baueAblaufprofilPrompt(rezept),
    responseSchema: ABLAUFPROFIL_RESPONSE_SCHEMA,
    pruefe: (antwort) => pruefeSchaetzung(antwort, rezept),
  });
  const jetzt = Date.now();
  try {
    if (ergebnis.abschnitte) {
      const ki = {
        abschnitte: ergebnis.abschnitte,
        // Was die Prüfung arbeit_fehlt noch meldet; Handgriffe begründet nur das Ergänzen. Ausdrücklich leer: merge ließe sonst alte stehen.
        arbeitFehlt: ergebnis.arbeitFehlt,
        handgriffe: [],
        inputHash: eintrag.inputHash,
        portionenBasis: portionenBasis(rezept),
        schemaVersion: SCHEMA_VERSION,
        modell: ergebnis.modell,
        modellAntwort: ergebnis.modellAntwort ?? null,
        erstelltAm: jetzt,
      };
      await eintrag.ref.set({ki, fehlversuch: null, ...(autorVerwerfen ? {autor: null} : {})}, {merge: true});
      return {ki, autorVerworfen: autorVerwerfen};
    }
    if (ergebnis.grund === GRUND.KI_UNGUELTIG) {
      await eintrag.ref.set({
        fehlversuch: {
          inputHash: eintrag.inputHash,
          schemaVersion: SCHEMA_VERSION,
          regelStand: REGEL_STAND,
          fehler: ergebnis.fehler,
          detail: ergebnis.detail ?? null,
          antwortText: ergebnis.antwortText ?? null,
          modell: ergebnis.modell,
          modellAntwort: ergebnis.modellAntwort ?? null,
          am: jetzt,
        },
      }, {merge: true});
    }
    return {grund: ergebnis.grund};
  } catch (error) {
    console.error(`ablaufprofil: Speichern für Rezept ${eintrag.id} fehlgeschlagen: ${error?.code || error?.message}`);
    return {grund: ergebnis.abschnitte ? GRUND.SPEICHERN : ergebnis.grund};
  }
}

/**
 * @param {*} data - request.data
 * @return {boolean} fehlversucheWiederholen, Standard false
 */
function pruefeWiederholen(data) {
  const wert = data?.fehlversucheWiederholen ?? false;
  if (typeof wert !== 'boolean') {
    throw new HttpsError('invalid-argument', 'fehlversucheWiederholen muss true oder false sein');
  }
  return wert;
}

/**
 * @param {*} data - request.data
 * @return {boolean} neuSchaetzen, Standard false
 */
function pruefeNeuSchaetzen(data) {
  const wert = data?.neuSchaetzen ?? false;
  if (typeof wert !== 'boolean') {
    throw new HttpsError('invalid-argument', 'neuSchaetzen muss true oder false sein');
  }
  return wert;
}

/**
 * Cloud Function: Ablaufprofile schätzen.
 *
 * Eingabe: {recipeIds: string[]} (1 bis 20), optional fehlversucheWiederholen: true (nur admin; schätzt
 * auch einen Inhalt, dessen letzte Antwort verworfen wurde), optional neuSchaetzen: true (nur admin; schätzt
 * auch mit geltender Schätzung oder Bestätigung und verwirft beide, wenn die neue Antwort die Prüfung besteht).
 * Rolle ab edit (requireAiCaller), nur Rezepte, die die Person sehen darf (isVisibleToUser wie in der App).
 *
 * Antwort: {profile: {recipeId: {teil, ...Teil}}, uebersprungen: string[], fehlgeschlagen: string[],
 * fehlerGruende: {recipeId: grund}, autorVerworfen: string[], remainingRequests, dailyLimit}. `profile` enthält
 * auch die übersprungenen Rezepte mit geltendem Teil (`teil`: 'autor' oder 'ki'); `autorVerworfen` nennt die
 * Rezepte, deren Bestätigung die neue Schätzung ersetzt hat.
 */
exports.generateAblaufprofile = onCall(
    {
      secrets: [geminiApiKey],
      cors: ALLOWED_ORIGINS,
      invoker: 'public',
      maxInstances: 5,
      memory: '256MiB',
      timeoutSeconds: 300,
    },
    async (request) => {
      if (!request.auth) {
        throw new HttpsError('unauthenticated', 'Anmeldung erforderlich');
      }
      const recipeIds = pruefeRecipeIds(request.data?.recipeIds);
      const fehlversucheWiederholen = pruefeWiederholen(request.data);
      const neuSchaetzen = pruefeNeuSchaetzen(request.data);
      const caller = await requireAiCaller(request.auth);
      if (fehlversucheWiederholen && !caller.isAdmin) {
        throw new HttpsError('permission-denied', 'Fehlversuche erneut schätzen dürfen nur Admins');
      }
      if (neuSchaetzen && !caller.isAdmin) {
        throw new HttpsError('permission-denied', 'Neu schätzen dürfen nur Admins');
      }

      const db = getFirestore();
      const [snaps, profilSnaps] = await Promise.all([
        Promise.all(recipeIds.map((id) => db.collection('recipes').doc(id).get())),
        Promise.all(recipeIds.map((id) => db.collection(PROFILE).doc(id).get())),
      ]);

      // Gruppen nur für die Sichtbarkeitsprüfung laden; Admins sehen alles.
      const groupIds = caller.isAdmin ? [] : [...new Set(snaps
          .filter((snap) => snap.exists)
          .map((snap) => snap.data()?.groupId)
          .filter((groupId) => typeof groupId === 'string' && groupId && !groupId.includes('/')))];
      const groupSnaps = await Promise.all(groupIds.map((groupId) => db.collection('groups').doc(groupId).get()));
      const groupsById = new Map(groupSnaps
          .filter((snap) => snap.exists)
          .map((snap) => [snap.id, snap.data() || {}]));
      const nutzer = {id: caller.userId, isAdmin: caller.isAdmin};

      const profile = {};
      const uebersprungen = [];
      const fehlgeschlagen = [];
      const fehlerGruende = {};
      const fehler = (id, grund) => {
        fehlgeschlagen.push(id);
        fehlerGruende[id] = grund;
      };

      const zuSchaetzen = [];
      const autorVerworfenFuer = [];
      snaps.forEach((snap, index) => {
        const id = recipeIds[index];
        if (!snap.exists) {
          fehler(id, GRUND.NICHT_GEFUNDEN);
          return;
        }
        const rezept = {id, ...snap.data()};
        if (!isVisibleToUser(rezept, nutzer, groupsById)) {
          fehler(id, GRUND.KEIN_ZUGRIFF);
          return;
        }
        const dokument = profilSnaps[index].exists ? profilSnaps[index].data() : undefined;
        const inputHash = ablaufInputHash(rezept);
        const ohne = ohneSchaetzung(rezept, dokument, inputHash, fehlversucheWiederholen, neuSchaetzen);
        if (ohne?.uebersprungen) {
          profile[id] = {teil: ohne.uebersprungen, ...dokument[ohne.uebersprungen]};
          uebersprungen.push(id);
        } else if (ohne) {
          fehler(id, ohne.grund);
        } else {
          zuSchaetzen.push({
            id, rezept, inputHash, ref: profilSnaps[index].ref,
            autorVerwerfen: verwirftAutor(dokument, inputHash, neuSchaetzen),
          });
        }
      });

      const limit = limitFuer(caller);
      let remainingRequests = null;
      if (zuSchaetzen.length > 0) {
        const apiKey = geminiApiKey.value();
        if (!apiKey) {
          console.error('generateAblaufprofile: GEMINI_API_KEY ist nicht gesetzt');
          throw new HttpsError('failed-precondition', 'Der KI-Dienst ist nicht eingerichtet.');
        }

        // Tageslimit je Rezept, vor dem Gemini-Aufruf (fail closed: ein nicht prüfbarer
        // Zähler wirft in consumeDailyQuota und beendet den Aufruf).
        const erlaubt = [];
        for (const eintrag of zuSchaetzen) {
          const quota = await consumeDailyQuota(LIMIT_COLLECTION, limit, caller);
          if (!quota.allowed) break;
          remainingRequests = quota.remaining;
          erlaubt.push(eintrag);
        }
        zuSchaetzen.slice(erlaubt.length).forEach((eintrag) => fehler(eintrag.id, GRUND.TAGESLIMIT));

        if (erlaubt.length === 0 && uebersprungen.length === 0) {
          throw new HttpsError(
              'resource-exhausted',
              `Tageslimit für Ablauf-Schätzungen erreicht (${limit}/${limit}). Versuche es morgen erneut.`,
          );
        }

        await mitBegrenzterParallelitaet(erlaubt, MAX_PARALLEL, async (eintrag) => {
          const {ki, autorVerworfen, grund} = await schaetzeUndSpeichere(apiKey, eintrag, eintrag.autorVerwerfen);
          if (ki) {
            profile[eintrag.id] = {teil: 'ki', ...ki};
            if (autorVerworfen) autorVerworfenFuer.push(eintrag.id);
          } else {
            fehler(eintrag.id, grund);
          }
        });
      }

      return {
        profile,
        uebersprungen,
        fehlgeschlagen,
        fehlerGruende,
        autorVerworfen: autorVerworfenFuer,
        remainingRequests,
        dailyLimit: limit,
      };
    },
);

/**
 * @param {*} data - request.data des Backfills
 * @return {{cursor: (string|null), anzahl: number, fehlversucheWiederholen: boolean}}
 */
function pruefeBackfillEingabe(data) {
  const cursor = data?.cursor ?? null;
  if (cursor !== null &&
      (typeof cursor !== 'string' || !cursor.trim() || cursor.includes('/') || cursor.length > MAX_ID_LAENGE)) {
    throw new HttpsError('invalid-argument', 'cursor muss eine Rezept-ID oder null sein');
  }
  const anzahl = data?.anzahl ?? BACKFILL_ANZAHL_STANDARD;
  if (!Number.isInteger(anzahl) || anzahl < 1 || anzahl > BACKFILL_ANZAHL_MAX) {
    throw new HttpsError('invalid-argument', `anzahl muss eine ganze Zahl von 1 bis ${BACKFILL_ANZAHL_MAX} sein`);
  }
  return {cursor, anzahl, fehlversucheWiederholen: pruefeWiederholen(data)};
}

/**
 * Anzahl aller Rezepte über eine Zählabfrage (liest keine Dokumente). Nur für die
 * Fortschrittsanzeige; scheitert sie, fehlt die Gesamtzahl einfach.
 * @param {object} rezepte - Collection-Referenz
 * @return {Promise<number|null>}
 */
async function zaehleRezepte(rezepte) {
  try {
    const snap = await rezepte.count().get();
    return snap.data().count;
  } catch (error) {
    console.warn(`backfillAblaufprofile: Zählen der Rezepte fehlgeschlagen: ${error?.message}`);
    return null;
  }
}

/**
 * Ändert Felder des geltenden Teils, und nur, wenn das Profil seit dem Lesen unverändert ist (lastUpdateTime): Bestätigt der Autor
 * während des KI-Aufrufs andere Minuten, gewinnt er.
 * @param {object} profilSnap
 * @param {('autor'|'ki')} teil
 * @param {object} felder
 * @return {Promise<{grund?: string}>} grund: nicht gespeichert
 */
async function aendereTeil(profilSnap, teil, felder) {
  try {
    await profilSnap.ref.update(
        Object.fromEntries(Object.entries(felder).map(([feld, wert]) => [`${teil}.${feld}`, wert])),
        {lastUpdateTime: profilSnap.updateTime});
    return {};
  } catch (error) {
    console.error(`ablaufprofil: Änderung für Rezept ${profilSnap.id} nicht gespeichert: ${error?.code || error?.message}`);
    // gRPC FAILED_PRECONDITION (9): Das Profil wurde inzwischen geändert; NOT_FOUND (5): gelöscht.
    return {grund: [5, 9].includes(error?.code) ? GRUND.GEAENDERT : GRUND.SPEICHERN};
  }
}

/**
 * Trägt im geltenden Teil die Namen der Teilerzeugnisse nach. Alles andere bleibt, auch die Bestätigung.
 * @param {string} apiKey
 * @param {{rezept: object, dokument: object, teil: ('autor'|'ki'), profilSnap: object}} eintrag
 * @return {Promise<{grund?: string}>}
 */
async function benenneUndSpeichere(apiKey, {rezept, dokument, teil, profilSnap}) {
  const {abschnitte, grund} = await benenne(apiKey, rezept, dokument[teil].abschnitte);
  return abschnitte ? aendereTeil(profilSnap, teil, {abschnitte}) : {grund};
}

/**
 * Cloud Function: Ablaufprofile für den Bestand nachtragen (nur admin).
 *
 * Eingabe: {cursor: string|null, anzahl: 1 bis 20 (Standard 12), fehlversucheWiederholen: boolean
 * (Standard false; true schätzt auch Rezepte, deren Antwort für diesen Inhalt schon verworfen wurde,
 * etwa nach einer Verbesserung des Prompts)}. Liest die nächste Seite der Rezepte nach Dokument-ID
 * ab `cursor`, überspringt Rezepte ohne Bedarf (kein KI-Aufruf, kein Limit) und schätzt die
 * übrigen wie generateAblaufprofile, auch solche, deren geltender Teil die aktuellen Regeln nicht mehr
 * erfüllt. Fehlen einem geltenden Teil nur die Namen der Teilerzeugnisse, kommen nur die dazu
 * (benenneUndSpeichere). Jedes Rezept mit KI-Aufruf zählt gegen das Tageslimit (aiAblaufprofilLimits). Ist das
 * Limit erreicht, endet die Seite vor dem ersten Rezept, das nicht mehr gefragt werden darf; der Cursor zeigt
 * auf das letzte bearbeitete Rezept.
 *
 * Antwort: {geprueft, neu (geschätzt oder benannt), uebersprungen, fehlgeschlagen: string[], fehlerGruende, naechsterCursor
 * (null wenn fertig), fertig, tageslimitErreicht, gesamt (nur beim ersten Aufruf ohne Cursor),
 * remainingRequests, dailyLimit}.
 */
exports.backfillAblaufprofile = onCall(
    {
      secrets: [geminiApiKey],
      cors: ALLOWED_ORIGINS,
      invoker: 'public',
      maxInstances: 1,
      memory: '256MiB',
      timeoutSeconds: 540,
    },
    async (request) => {
      if (!request.auth) {
        throw new HttpsError('unauthenticated', 'Anmeldung erforderlich');
      }
      const {cursor, anzahl, fehlversucheWiederholen} = pruefeBackfillEingabe(request.data);
      const caller = await requireAiCaller(request.auth);
      if (!caller.isAdmin) {
        throw new HttpsError('permission-denied', 'Ablaufprofile nachtragen dürfen nur Admins.');
      }
      const apiKey = geminiApiKey.value();
      if (!apiKey) {
        console.error('backfillAblaufprofile: GEMINI_API_KEY ist nicht gesetzt');
        throw new HttpsError('failed-precondition', 'Der KI-Dienst ist nicht eingerichtet.');
      }

      const db = getFirestore();
      const rezepte = db.collection('recipes');
      let abfrage = rezepte.orderBy(FieldPath.documentId()).limit(anzahl);
      if (cursor) abfrage = abfrage.startAfter(cursor);
      const [seite, gesamt] = await Promise.all([
        abfrage.get(),
        cursor ? Promise.resolve(null) : zaehleRezepte(rezepte),
      ]);
      const profilSnaps = await Promise.all(seite.docs.map((snap) => db.collection(PROFILE).doc(snap.id).get()));

      const limit = limitFuer(caller);
      let remainingRequests = null;
      let tageslimitErreicht = false;
      let letzteId = cursor;
      let geprueft = 0;
      let uebersprungen = 0;
      const zuFragen = [];
      for (const [index, snap] of seite.docs.entries()) {
        const rezept = {id: snap.id, ...snap.data()};
        const dokument = profilSnaps[index].exists ? profilSnaps[index].data() : undefined;
        const inputHash = ablaufInputHash(rezept);
        const ohne = ohneSchaetzung(rezept, dokument, inputHash, fehlversucheWiederholen);
        const teil = ohne?.uebersprungen;
        const nurNamen = Boolean(teil) && brauchtNamen(dokument[teil].abschnitte);
        if (ohne && !nurNamen) {
          uebersprungen += 1;
        } else {
          // Tageslimit vor dem Gemini-Aufruf (fail closed wie generateAblaufprofile).
          const quota = await consumeDailyQuota(LIMIT_COLLECTION, limit, caller);
          if (!quota.allowed) {
            tageslimitErreicht = true;
            break;
          }
          remainingRequests = quota.remaining;
          zuFragen.push(nurNamen ? {id: snap.id, rezept, dokument, teil, profilSnap: profilSnaps[index]} : {
            id: snap.id, rezept, inputHash, ref: profilSnaps[index].ref,
            autorVerwerfen: verwirftAutor(dokument, inputHash, false),
          });
        }
        letzteId = snap.id;
        geprueft += 1;
      }

      if (tageslimitErreicht && geprueft === 0) {
        throw new HttpsError(
            'resource-exhausted',
            `Tageslimit für Ablauf-Schätzungen erreicht (${limit}/${limit}). Versuche es morgen erneut.`,
        );
      }

      let neu = 0;
      let benannt = 0;
      const fehlgeschlagen = [];
      const fehlerGruende = {};
      await mitBegrenzterParallelitaet(zuFragen, MAX_PARALLEL, async (eintrag) => {
        const {grund} = eintrag.teil ? await benenneUndSpeichere(apiKey, eintrag) :
          await schaetzeUndSpeichere(apiKey, eintrag, eintrag.autorVerwerfen);
        if (grund) {
          fehlgeschlagen.push(eintrag.id);
          fehlerGruende[eintrag.id] = grund;
          return;
        }
        neu += 1;
        if (eintrag.teil) benannt += 1;
      });

      const fertig = !tageslimitErreicht && seite.docs.length < anzahl;
      console.log(`backfillAblaufprofile: ${geprueft} geprüft, ${neu} neu (${benannt} nur benannt), ${uebersprungen} übersprungen, ` +
        `${fehlgeschlagen.length} fehlgeschlagen${fertig ? ', fertig' : ''}`);
      return {
        geprueft,
        neu,
        uebersprungen,
        fehlgeschlagen,
        fehlerGruende,
        naechsterCursor: fertig ? null : letzteId,
        fertig,
        tageslimitErreicht,
        gesamt,
        remainingRequests,
        dailyLimit: limit,
      };
    },
);

/**
 * Ergänzt den geltenden Teil eines Profils. Geschrieben werden nur `abschnitte`, `arbeitFehlt` und `handgriffe` dieses Teils
 * (aendereTeil). Eine verworfene Antwort hinterlässt nichts, auch keinen Fehlversuch: Der Ablauf gilt ja weiter.
 * @param {string} apiKey
 * @param {{rezept: object, dokument: object, teil: ('autor'|'ki'), profilSnap: object}} eintrag
 * @return {Promise<{profil?: object, grund?: string, fehler?: string, detail?: Array<(number|string)>}>}
 */
async function ergaenzeUndSpeichere(apiKey, {rezept, dokument, teil, profilSnap}) {
  const vorhanden = dokument[teil].abschnitte;
  const fragen = offeneFragen(rezept, vorhanden);
  const ergebnis = await frageMitNamen(apiKey, rezept, {
    prompt: baueErgaenzenPrompt(rezept, vorhanden, fragen),
    responseSchema: ERGAENZEN_RESPONSE_SCHEMA,
    pruefe: (antwort) => pruefeErgaenzung(antwort, rezept, vorhanden, fragen),
  });
  if (!ergebnis.abschnitte) return {grund: ergebnis.grund, fehler: ergebnis.fehler, detail: ergebnis.detail};
  const {abschnitte, arbeitFehlt, handgriffe} = ergebnis;
  const {grund} = await aendereTeil(profilSnap, teil, {abschnitte, arbeitFehlt, handgriffe});
  return grund ? {grund} : {profil: {teil, ...dokument[teil], abschnitte, arbeitFehlt, handgriffe}};
}

/**
 * Cloud Function: vorhandene Abläufe ergänzen, um fehlende Handarbeit, Betreuung, Schneiden und Wartestufen (nur admin).
 *
 * Eingabe: {recipeIds: string[]} (1 bis 20). Bewusst ohne Durchlauf über den Bestand: Ergänzt wird nur, was
 * ausdrücklich genannt ist. Rezepte ohne geltenden Teil, der die Prüfung besteht, werden nicht geschätzt (keinAblauf).
 * Vorhandene Stufen bleiben, neue Abschnitte tragen `neu`, bis wieder jemand bestätigt. Jedes gefragte Rezept zählt einmal gegen das
 * Tageslimit (aiAblaufprofilLimits), auch mit zweitem Versuch.
 *
 * Antwort: {profile: {recipeId: {teil, ...Teil}}, fehlgeschlagen: string[], fehlerGruende: {recipeId: grund},
 * verworfen: {recipeId: {fehler, detail}}, remainingRequests, dailyLimit}.
 */
exports.ergaenzeAblaufStufen = onCall(
    {
      secrets: [geminiApiKey],
      cors: ALLOWED_ORIGINS,
      invoker: 'public',
      maxInstances: 1,
      memory: '256MiB',
      // 20 Rezepte zu je höchstens 60 s, vier gleichzeitig
      timeoutSeconds: 330,
    },
    async (request) => {
      if (!request.auth) {
        throw new HttpsError('unauthenticated', 'Anmeldung erforderlich');
      }
      const recipeIds = pruefeRecipeIds(request.data?.recipeIds);
      const caller = await requireAiCaller(request.auth);
      if (!caller.isAdmin) {
        throw new HttpsError('permission-denied', 'Abläufe ergänzen dürfen nur Admins.');
      }
      const apiKey = geminiApiKey.value();
      if (!apiKey) {
        console.error('ergaenzeAblaufStufen: GEMINI_API_KEY ist nicht gesetzt');
        throw new HttpsError('failed-precondition', 'Der KI-Dienst ist nicht eingerichtet.');
      }

      const db = getFirestore();
      const [snaps, profilSnaps] = await Promise.all([
        Promise.all(recipeIds.map((id) => db.collection('recipes').doc(id).get())),
        Promise.all(recipeIds.map((id) => db.collection(PROFILE).doc(id).get())),
      ]);

      const profile = {};
      const fehlgeschlagen = [];
      const fehlerGruende = {};
      const verworfen = {};
      const fehler = (id, grund) => {
        fehlgeschlagen.push(id);
        fehlerGruende[id] = grund;
      };

      const limit = limitFuer(caller);
      let remainingRequests = null;
      let tageslimitErreicht = false;
      const zuErgaenzen = [];
      for (const [index, id] of recipeIds.entries()) {
        if (!snaps[index].exists) {
          fehler(id, GRUND.NICHT_GEFUNDEN);
          continue;
        }
        const rezept = {id, ...snaps[index].data()};
        const dokument = profilSnaps[index].exists ? profilSnaps[index].data() : undefined;
        const teil = geltenderTeil(dokument, ablaufInputHash(rezept));
        if (!teil || !erfuelltRegeln(dokument[teil], rezept)) {
          fehler(id, GRUND.KEIN_ABLAUF);
          continue;
        }
        // Tageslimit vor dem Gemini-Aufruf (fail closed wie generateAblaufprofile).
        const quota = tageslimitErreicht ? {allowed: false} : await consumeDailyQuota(LIMIT_COLLECTION, limit, caller);
        if (!quota.allowed) {
          tageslimitErreicht = true;
          fehler(id, GRUND.TAGESLIMIT);
          continue;
        }
        remainingRequests = quota.remaining;
        zuErgaenzen.push({id, rezept, dokument, teil, profilSnap: profilSnaps[index]});
      }

      await mitBegrenzterParallelitaet(zuErgaenzen, MAX_PARALLEL, async (eintrag) => {
        const ergebnis = await ergaenzeUndSpeichere(apiKey, eintrag);
        if (ergebnis.profil) {
          profile[eintrag.id] = ergebnis.profil;
        } else {
          fehler(eintrag.id, ergebnis.grund);
          if (ergebnis.fehler) verworfen[eintrag.id] = {fehler: ergebnis.fehler, detail: ergebnis.detail ?? null};
        }
      });

      return {profile, fehlgeschlagen, fehlerGruende, verworfen, remainingRequests, dailyLimit: limit};
    },
);

/**
 * @param {*} wert - request.data.recipeId
 * @return {string}
 */
function pruefeRecipeId(wert) {
  const id = typeof wert === 'string' ? wert.trim() : '';
  if (!id || id.includes('/') || id.length > MAX_ID_LAENGE) {
    throw new HttpsError('invalid-argument', 'recipeId fehlt oder ist ungültig');
  }
  return id;
}

/**
 * Minuten je Abschnitt aus „Ablauf prüfen“: ein Objekt {abschnittId: ganze Minuten}. Fehlt es,
 * bestätigt der Autor ohne Änderung.
 * @param {*} wert - request.data.minuten
 * @return {Object<string, number>}
 */
function pruefeMinuten(wert) {
  if (wert === undefined || wert === null) return {};
  if (typeof wert !== 'object' || Array.isArray(wert)) {
    throw new HttpsError('invalid-argument', 'minuten muss ein Objekt {Abschnitt: Minuten} sein');
  }
  const eintraege = Object.entries(wert);
  if (eintraege.length > MAX_ABSCHNITTE) {
    throw new HttpsError('invalid-argument', `minuten hat mehr als ${MAX_ABSCHNITTE} Abschnitte`);
  }
  for (const [, minuten] of eintraege) {
    if (!Number.isInteger(minuten) || minuten < MINUTEN_MIN || minuten > MINUTEN_MAX) {
      throw new HttpsError(
          'invalid-argument',
          `Minuten müssen ganze Zahlen von ${MINUTEN_MIN} bis ${MINUTEN_MAX} sein`,
      );
    }
  }
  return Object.fromEntries(eintraege);
}

/**
 * Cloud Function: Ablauf bestätigen („Ablauf prüfen“ am Rezept, Paket 6 PR 3).
 *
 * Eingabe: {recipeId, inputHash, minuten: {abschnittId: Minuten}}. `inputHash` ist der Stand des
 * Rezepts, den die Person gesehen hat; hat sich das Rezept seither geändert, wird nichts gespeichert.
 *
 * Bestätigen dürfen der Autor des Rezepts ab Rolle edit und Admins, wie Ändern in firestore.rules.
 * Grundlage ist der geltende Teil (`autor` vor `ki`, siehe geltenderTeil); ohne passende Schätzung
 * gibt es nichts zu bestätigen. Geändert werden nur die Minuten der genannten Abschnitte, alles andere
 * bleibt, wie die Schätzung es festgelegt hat, auch die Wartestufen. Nachgetragene Abschnitte gelten damit als bestätigt (`neu` fällt
 * weg). Danach prüft pruefeAblaufprofil das Ganze erneut: Die Quelle wird „geschaetzt“, wenn die neuen Minuten nicht im Rezept
 * stehen, die Wartegrenzen bleiben.
 * Unterschreiten die neuen Minuten eine Zeit, die ein Schritt nennt: invalid-argument mit details
 * {fehler: 'zeit_fehlt', schritt, mindestens, abgedeckt}. Erfüllt schon der gespeicherte Teil die aktuellen
 * Regeln nicht: failed-precondition mit details {grund: 'regeln'}.
 * Geschrieben wird nur der Teil `autor` (merge), `ki` und `fehlversuch` bleiben. Kein KI-Aufruf,
 * kein Tageslimit.
 *
 * Mit `nurMerken: true` („Fürs Rezept merken“ im Ablauf des Abends) gelten dieselben Prüfungen, aber wer eine Dauer ändert, hat
 * den Rest nicht geprüft: Geschrieben werden nur die genannten Minuten, in den geltenden Teil. Eine Schätzung bleibt eine
 * Schätzung, eine Bestätigung behält ihr Datum, und nachgetragene Abschnitte bleiben `neu`.
 *
 * Antwort: {profil: {teil: 'autor', ...autor}}, mit `nurMerken` der geltende Teil.
 */
exports.bestaetigeAblaufprofil = onCall(
    {
      cors: ALLOWED_ORIGINS,
      invoker: 'public',
      maxInstances: 5,
      memory: '256MiB',
      timeoutSeconds: 60,
    },
    async (request) => {
      if (!request.auth) {
        throw new HttpsError('unauthenticated', 'Anmeldung erforderlich');
      }
      const recipeId = pruefeRecipeId(request.data?.recipeId);
      const gesehen = request.data?.inputHash;
      if (typeof gesehen !== 'string' || !gesehen || gesehen.length > MAX_ID_LAENGE) {
        throw new HttpsError('invalid-argument', 'inputHash fehlt oder ist ungültig');
      }
      const minuten = pruefeMinuten(request.data?.minuten);
      const caller = await requireAiCaller(request.auth);

      const db = getFirestore();
      const ref = db.collection(PROFILE).doc(recipeId);
      const [rezeptSnap, profilSnap] = await Promise.all([db.collection('recipes').doc(recipeId).get(), ref.get()]);
      if (!rezeptSnap.exists) {
        throw new HttpsError('not-found', 'Rezept nicht gefunden');
      }
      const rezept = {id: recipeId, ...rezeptSnap.data()};
      if (!caller.isAdmin && rezept.authorId !== caller.userId) {
        throw new HttpsError('permission-denied', 'Den Ablauf bestätigen nur der Autor des Rezepts und Admins.');
      }

      const inputHash = ablaufInputHash(rezept);
      if (gesehen !== inputHash) {
        throw new HttpsError('failed-precondition', 'Das Rezept wurde inzwischen geändert.');
      }
      const dokument = profilSnap.exists ? profilSnap.data() : undefined;
      const teil = geltenderTeil(dokument, inputHash);
      if (!teil) {
        throw new HttpsError('failed-precondition', 'Für diesen Stand des Rezepts gibt es noch keine Schätzung.');
      }

      const basis = dokument[teil].abschnitte;
      const ids = new Set(basis.map((abschnitt) => abschnitt?.id));
      const unbekannt = Object.keys(minuten).find((id) => !ids.has(id));
      if (unbekannt !== undefined) {
        throw new HttpsError('invalid-argument', `Abschnitt ${unbekannt} gibt es im Ablauf nicht`);
      }
      const regelwidrig = (fehler) => {
        // Nur möglich, wenn sich die Prüfung seit der Schätzung verschärft hat.
        console.error(`bestaetigeAblaufprofil: Ablauf für Rezept ${recipeId} ungültig: ${fehler}`);
        return new HttpsError('failed-precondition', 'Der Ablauf passt nicht mehr zu den Regeln und muss neu geschätzt werden.',
            {grund: 'regeln'});
      };
      const grundlage = pruefeAblaufprofil({abschnitte: basis}, rezept, {gespeichert: true});
      if (grundlage.fehler) throw regelwidrig(grundlage.fehler);
      const geprueft = pruefeAblaufprofil({
        abschnitte: basis.map((abschnitt) => (Object.hasOwn(minuten, abschnitt.id) ?
          {...abschnitt, minuten: minuten[abschnitt.id]} : abschnitt)),
      }, rezept, {gespeichert: true});
      if (geprueft.fehler === 'zeit_fehlt') {
        // Die geänderten Minuten unterschreiten eine Zeit, die ein Schritt nennt.
        const [schritt, mindestens, abgedeckt] = geprueft.detail;
        throw new HttpsError('invalid-argument',
            `Schritt ${schritt} braucht laut Rezept mindestens ${mindestens} Minuten, die Abschnitte dazu haben ${abgedeckt}.`,
            {fehler: 'zeit_fehlt', schritt, mindestens, abgedeckt});
      }
      if (geprueft.fehler) throw regelwidrig(geprueft.fehler);

      if (request.data?.nurMerken === true) {
        const quellen = new Map(geprueft.abschnitte.map(({id, quelle}) => [id, quelle]));
        const abschnitte = basis.map((abschnitt) => (Object.hasOwn(minuten, abschnitt.id) ?
          {...abschnitt, minuten: minuten[abschnitt.id], quelle: quellen.get(abschnitt.id)} : abschnitt));
        try {
          await ref.update({[`${teil}.abschnitte`]: abschnitte}, {lastUpdateTime: profilSnap.updateTime});
        } catch (error) {
          // Wie in ergaenzeUndSpeichere: Wurde das Profil inzwischen geändert (9) oder gelöscht (5), gewinnt das
          if (![5, 9].includes(error?.code)) throw error;
          throw new HttpsError('failed-precondition', 'Der Ablauf wurde inzwischen geändert.');
        }
        return {profil: {teil, ...dokument[teil], abschnitte}};
      }

      const autor = {
        abschnitte: geprueft.abschnitte.map(({neu: _neu, geteiltAus: _geteiltAus, ...abschnitt}) => abschnitt),
        // Ausdrücklich null, wenn noch nicht geprüft: merge ließe sonst die Meldungen einer älteren Bestätigung stehen.
        arbeitFehlt: dokument[teil].arbeitFehlt ?? null,
        handgriffe: dokument[teil].handgriffe ?? null,
        inputHash,
        portionenBasis: portionenBasis(rezept),
        schemaVersion: SCHEMA_VERSION,
        bestaetigtVon: caller.userId,
        bestaetigtAm: Date.now(),
      };
      await ref.set({autor}, {merge: true});
      return {profil: {teil: 'autor', ...autor}};
    },
);

/**
 * Trigger: löscht ablaufprofile/{id} mit dem Rezept. onDocumentWritten statt onDocumentDeleted wie
 * bei uebersetzeRezeptInhalt; jede andere Änderung endet sofort, ohne Lese- oder Schreibzugriff.
 * Eine Änderung am Rezept braucht hier nichts: Der inputHash passt dann nicht mehr, und die nächste
 * Schätzung ersetzt den Teil `ki`.
 */
exports.loescheAblaufprofil = onDocumentWritten(
    {
      document: 'recipes/{recipeId}',
      region: 'us-central1',
      memory: '256MiB',
      timeoutSeconds: 60,
      maxInstances: 5,
    },
    async (event) => {
      if (event.data?.after?.exists || !event.data?.before?.exists) return;
      const id = event.params?.recipeId || event.data.before.id;
      try {
        await getFirestore().collection(PROFILE).doc(id).delete();
      } catch (error) {
        console.error(`loescheAblaufprofil: Löschen für Rezept ${id} fehlgeschlagen: ${error?.message}`);
      }
    },
);
