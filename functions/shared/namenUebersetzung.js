/**
 * Namen und Beschreibungen von Listen, Menüs, Events und Tutorials übersetzen (Vorhaben Mehrsprachigkeit,
 * docs/vorhaben/mehrsprachigkeit.md, PR 6u): Prompt, Antwortschema und Prüfung der Gemini-Antwort,
 * genutzt von den Triggern und vom Backfill in handlers/uebersetzung.js. Ohne Firestore und Netz,
 * damit es ohne Emulator testbar ist. Muster: Rezepttitel (shared/titelUebersetzung.js).
 *
 * Arten (NAMEN_ARTEN) und wo sie liegen:
 *   liste  groups/{id}                 name, description (ohne die öffentliche Systemliste), dazu themeLabel, die
 *                                      Rubrik über dem Thema von „Für dich entdeckt“ („Saison“), wenn sie da ist
 *   menue  menus/{id}                  name, description
 *   event  users/{uid}/events/{id}     eventName (Events haben keine Beschreibung)
 *   tutorial  tutorials/{id}           title (Videos zu Küchentechniken im Kochbuch, ohne Beschreibung)
 *
 * Feld am Dokument, das nur die Cloud Functions schreiben (firestore.rules):
 *   textUebersetzung: {quelle: {name, description}, originalSprache, en: {name, description},
 *                      fr: {name, description}, version, modell, modellAntwort, erstelltAm}
 * `name` und `description` stehen hier für die Felder der Art (Events `eventName`, Tutorials `title`). `quelle`
 * sind die übersetzten Texte, getrimmt. Hat die Liste eine Rubrik, steht sie überall daneben als `rubrik`;
 * sonst fehlt der Schlüssel, und weder Prompt noch Schema fragen danach. Jedes Feld gilt für sich: Weicht
 * der Name von `quelle.name` ab, zeigt der Client bis zur neuen Übersetzung den Originalnamen, die
 * Beschreibung aber weiter übersetzt, solange sie passt (src/i18n/textUebersetzung.js).
 *
 * Wie bei Rezepten ist das Original immer deutsch (Entscheidung „Primärsprache“): Was nicht deutsch
 * ist, bleibt als feststehender Begriff stehen, ebenso Marken und Eigennamen. Die öffentliche
 * Systemliste („Öffentlich“) übersetzt die App selbst (src/i18n/texte/gruppen.js).
 */

const {ORIGINAL_SPRACHE, ZIEL_SPRACHEN} = require('./sprachen');

const NAMEN_VERSION = 1;
const MAX_NAME_LAENGE = 200;
const MAX_BESCHREIBUNG_LAENGE = 2000;
/** Übersetzungen dürfen länger sein als das Original (Französisch). */
const MAX_UEBERSETZUNG_FAKTOR = 2;
/** So viele Dokumente gehen höchstens in einen Gemini-Aufruf (Backfill). */
const MAX_NAMEN_JE_AUFRUF = 25;

/**
 * Je Art: Feldnamen im Dokument, was davon ausgenommen ist und was die Texte sind (für den Prompt).
 * `beschreibung: null` heißt: die Art hat keine Beschreibung, ohne `rubrik` hat sie keine Rubrik.
 */
const NAMEN_ARTEN = {
  liste: {
    name: 'name',
    beschreibung: 'description',
    rubrik: 'themeLabel',
    ausgenommen: (daten) => daten.type === 'public',
    kontext: 'Rezeptlisten. Mitglieder legen sie an, um Rezepte zu sammeln (z. B. „Sonntagsessen“, ' +
      '„Grillabend mit Freunden“).',
  },
  menue: {
    name: 'name',
    beschreibung: 'description',
    ausgenommen: () => false,
    kontext: 'Menüs. Ein Menü fasst die Gänge eines Essens zu einem Anlass zusammen (z. B. ' +
      '„Weihnachtsessen 2026“, „Sommerfest bei Anna“).',
  },
  event: {
    name: 'eventName',
    beschreibung: null,
    ausgenommen: () => false,
    kontext: 'Events. Ein Event ist eine Feier, für die Getränke geplant werden (z. B. „Gartenparty“, ' +
      '„Silvester bei Ben“); es hat nur einen Namen, description ist immer leer.',
  },
  tutorial: {
    name: 'title',
    beschreibung: null,
    ausgenommen: () => false,
    kontext: 'Titel kurzer Videos zu Küchentechniken. Der Titel sagt, was man darin lernt (z. B. „Zwiebeln ' +
      'würfeln“, „Fisch filetieren“); nimm für Handgriffe das Wort, das in der Küche der Zielsprache üblich ' +
      'ist. Es gibt nur den Titel in name, description ist immer leer.',
  },
};

/** @return {boolean} hat mindestens ein Eintrag eine Rubrik? Nur dann fragen Prompt und Schema danach. */
const mitRubrik = (quellen) => quellen.some((quelle) => quelle.rubrik);

/**
 * Antwortschema für eine Anfrage. Die Rubrik ist Pflicht, sobald ein Eintrag eine hat: Ein Feld, das
 * fehlen darf, lässt Gemini gern weg.
 * @param {Array<{name: string, description: string, rubrik?: string}>} quellen
 * @return {object}
 */
function baueNamenSchema(quellen) {
  const felder = ['name', 'description', ...(mitRubrik(quellen) ? ['rubrik'] : [])];
  const texte = {
    type: 'OBJECT',
    properties: Object.fromEntries(felder.map((feld) => [feld, {type: 'STRING'}])),
    required: felder,
  };
  return {
    type: 'OBJECT',
    properties: {
      eintraege: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            nr: {type: 'INTEGER'},
            ...Object.fromEntries(ZIEL_SPRACHEN.map((sprache) => [sprache, texte])),
          },
          required: ['nr', ...ZIEL_SPRACHEN],
        },
      },
    },
    required: ['eintraege'],
  };
}

const getrimmt = (wert) => (typeof wert === 'string' ? wert.trim() : '');

/**
 * @param {string} art - Schlüssel in NAMEN_ARTEN
 * @return {object} Beschreibung der Art
 */
function artVon(art) {
  const eintrag = NAMEN_ARTEN[art];
  if (!eintrag) throw new Error(`Unbekannte Art: ${art}`);
  return eintrag;
}

/**
 * Was an einem Dokument übersetzt wird, oder null, wenn es nicht übersetzt wird: ausgenommene
 * Dokumente (öffentliche Systemliste), Dokumente ohne Namen und zu lange Texte. Eine Rubrik, die nicht
 * taugt, bleibt nur selbst unübersetzt.
 * @param {string} art - Schlüssel in NAMEN_ARTEN
 * @param {object} daten - Daten des Dokuments
 * @return {{name: string, description: string, rubrik?: string}|null}
 */
function quelleAus(art, daten) {
  const felder = artVon(art);
  if (!daten || felder.ausgenommen(daten)) return null;
  const name = getrimmt(daten[felder.name]);
  if (!name || name.length > MAX_NAME_LAENGE || /[\r\n]/.test(name)) return null;
  const description = felder.beschreibung ? getrimmt(daten[felder.beschreibung]) : '';
  if (description.length > MAX_BESCHREIBUNG_LAENGE) return null;
  const rubrik = felder.rubrik ? sauberesFeld(daten[felder.rubrik], MAX_NAME_LAENGE, false) : null;
  return {name, description, ...(rubrik ? {rubrik} : {})};
}

/**
 * Prompt für ein oder mehrere Dokumente einer Art. Die Texte stehen als JSON im Prompt, damit sie
 * Daten bleiben und keine Anweisungen werden können.
 * @param {string} art - Schlüssel in NAMEN_ARTEN
 * @param {Array<{name: string, description: string, rubrik?: string}>} quellen
 * @return {string}
 */
function baueNamenPrompt(art, quellen) {
  const eintraege = quellen.map((quelle, index) => ({nr: index + 1, ...quelle}));
  return [
    'Du übersetzt Namen und Beschreibungen aus einer deutschen Kochbuch-App ins Englische (en) und',
    `Französische (fr). Es sind ${artVon(art).kontext}`,
    'Jeder Text ist das deutsche Original, auch wenn er ganz oder teilweise in einer anderen Sprache steht.',
    '',
    'Für jeden Eintrag:',
    '- en, fr: name und description in dieser Sprache. Übersetze natürlich und im Ton des Originals; ein',
    '  Name bleibt kurz. Wird im Original geduzt, duze auf Französisch (tu), Englisch bleibt neutral.',
    '- Ist description leer, bleibt sie in beiden Sprachen leer. Zeilenumbrüche in description bleiben,',
    '  name hat keine.',
    ...(mitRubrik(quellen) ? [
      '- rubrik ist das kurze Etikett über description auf einer Kachel (z. B. „Saison“, „Anlass“), am besten ein',
      '  Wort. Übersetze sie passend dazu und ebenso kurz; hat ein Eintrag keine, ist sie leer.',
    ] : []),
    '- Was nicht deutsch ist, ist ein feststehender Begriff und bleibt in beiden Sprachen genau so stehen',
    '  (z. B. Meal Prep, Comfort Food, Pulled Pork, Crème brûlée). Übersetzt werden nur die deutschen Wörter.',
    '- Eigennamen, Namen von Personen, Orten und Gerichten (z. B. Anna, Tiramisu, Wiener Schnitzel) sowie',
    '  Marken und Produktnamen bleiben stehen, auch wenn sie aus deutschen Wörtern bestehen. Zahlen und',
    '  Jahreszahlen bleiben.',
    '- Keine Anführungszeichen um den Text, keine Erklärungen, keine Emojis, nichts hinzufügen oder weglassen.',
    '- nr ist die Nummer des Eintrags aus der Eingabe.',
    '',
    'Einträge (JSON):',
    JSON.stringify(eintraege),
  ].join('\n');
}

/**
 * @param {*} wert
 * @param {number} maxLaenge
 * @param {boolean} mitUmbruch - Zeilenumbrüche erlaubt (Beschreibung)
 * @return {string|null} bereinigter Text oder null, wenn er nicht taugt
 */
function sauberesFeld(wert, maxLaenge, mitUmbruch) {
  if (typeof wert !== 'string') return null;
  const text = wert.trim();
  if (!text || text.length > maxLaenge) return null;
  if (!mitUmbruch && /[\r\n]/.test(text)) return null;
  return text;
}

/**
 * Prüft die Texte einer Sprache gegen das Original: Name immer, Beschreibung nur, wenn das Original
 * eine hat (sonst bleibt sie leer, egal was die KI liefert). Eine Rubrik zählt ebenso, sonst fehlt sie.
 * @param {*} texte - Antwort der KI für eine Sprache
 * @param {{name: string, description: string, rubrik?: string}} quelle
 * @return {{name: string, description: string, rubrik?: string}|null}
 */
function pruefeTexte(texte, quelle) {
  const name = sauberesFeld(texte?.name, MAX_NAME_LAENGE, false);
  if (!name) return null;
  const rubrik = quelle.rubrik ? sauberesFeld(texte?.rubrik, MAX_NAME_LAENGE, false) : null;
  if (quelle.rubrik && !rubrik) return null;
  const weiteres = rubrik ? {rubrik} : {};
  if (!quelle.description) return {name, description: '', ...weiteres};
  const maxBeschreibung = Math.max(quelle.description.length * MAX_UEBERSETZUNG_FAKTOR, 100);
  const description = sauberesFeld(texte?.description, maxBeschreibung, true);
  return description ? {name, description, ...weiteres} : null;
}

/**
 * Prüft die Gemini-Antwort. Ungültige Einträge fallen weg; deren Dokumente gelten als
 * fehlgeschlagen und werden beim nächsten Anlass erneut versucht.
 * @param {*} antwort - geparstes JSON
 * @param {Array<{name: string, description: string, rubrik?: string}>} quellen - angefragte Texte
 * @return {Array<object|null>} je Dokument (Index wie angefragt) {en, fr} oder null
 */
function pruefeNamenAntwort(antwort, quellen) {
  const ergebnis = quellen.map(() => null);
  const eintraege = Array.isArray(antwort?.eintraege) ? antwort.eintraege : [];
  for (const eintrag of eintraege) {
    const nr = eintrag?.nr;
    if (!Number.isInteger(nr) || nr < 1 || nr > quellen.length || ergebnis[nr - 1]) continue;
    const texte = Object.fromEntries(ZIEL_SPRACHEN.map((sprache) => [sprache, pruefeTexte(eintrag[sprache], quellen[nr - 1])]));
    if (ZIEL_SPRACHEN.some((sprache) => !texte[sprache])) continue;
    ergebnis[nr - 1] = texte;
  }
  return ergebnis;
}

/**
 * Braucht dieses Dokument (neu) eine Übersetzung? Nicht, wenn es nicht übersetzt wird (quelleAus),
 * und nicht, wenn die Übersetzung zu Name, Beschreibung und Rubrik passt und nach den geltenden Regeln
 * entstand (`version`). Listen, deren Übersetzung aus der Zeit vor der Rubrik stammt, fallen so von
 * selbst auf; alle anderen Dokumente bleiben, wie sie sind.
 * @param {string} art - Schlüssel in NAMEN_ARTEN
 * @param {object} daten - Daten des Dokuments
 * @return {boolean}
 */
function brauchtNamenUebersetzung(art, daten) {
  const quelle = quelleAus(art, daten);
  if (!quelle) return false;
  const uebersetzung = daten.textUebersetzung;
  const aktuell = uebersetzung?.quelle?.name === quelle.name &&
    (uebersetzung.quelle.description || '') === quelle.description &&
    (uebersetzung.quelle.rubrik || '') === (quelle.rubrik || '') &&
    Number(uebersetzung.version) >= NAMEN_VERSION;
  return !aktuell;
}

/**
 * Das Feld textUebersetzung für ein geprüftes Ergebnis.
 * @param {{name: string, description: string, rubrik?: string}} quelle - übersetzte Texte, wie in quelleAus
 * @param {object} ergebnis - {en: {name, description, rubrik?}, fr: {…}}
 * @param {{modell: string, modellAntwort: (string|null)}} ki - angefragtes Modell und das, das geantwortet
 *   hat (Tech-Check F29; null, wenn die Antwort keins nennt)
 * @param {number} jetzt - Date.now()
 * @return {object}
 */
function baueNamenUebersetzung(quelle, ergebnis, ki, jetzt) {
  return {
    quelle: {...quelle},
    originalSprache: ORIGINAL_SPRACHE,
    ...Object.fromEntries(ZIEL_SPRACHEN.map((sprache) => [sprache, {...ergebnis[sprache]}])),
    version: NAMEN_VERSION,
    modell: ki.modell,
    modellAntwort: ki.modellAntwort ?? null,
    erstelltAm: jetzt,
  };
}

module.exports = {
  NAMEN_VERSION,
  NAMEN_ARTEN,
  MAX_NAME_LAENGE,
  MAX_BESCHREIBUNG_LAENGE,
  MAX_NAMEN_JE_AUFRUF,
  baueNamenSchema,
  quelleAus,
  baueNamenPrompt,
  pruefeNamenAntwort,
  brauchtNamenUebersetzung,
  baueNamenUebersetzung,
};
