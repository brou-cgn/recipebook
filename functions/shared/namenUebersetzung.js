/**
 * Namen und Beschreibungen von Listen, Menüs, Events, Tutorials und der Kochschule übersetzen (Vorhaben
 * Mehrsprachigkeit, docs/vorhaben/mehrsprachigkeit.md, PR 6u und 6w): Prompt, Antwortschema und Prüfung der Gemini-Antwort,
 * genutzt von den Triggern und vom Backfill in handlers/uebersetzung.js. Ohne Firestore und Netz,
 * damit es ohne Emulator testbar ist. Muster: Rezepttitel (shared/titelUebersetzung.js).
 *
 * Arten (NAMEN_ARTEN) und wo sie liegen:
 *   liste  groups/{id}                 name, description (ohne die öffentliche Systemliste), dazu themeLabel, die
 *                                      Rubrik über dem Thema von „Für dich entdeckt“ („Saison“), wenn sie da ist
 *   menue  menus/{id}                  name, description
 *   event  users/{uid}/events/{id}     eventName (Events haben keine Beschreibung)
 *   tutorial  tutorials/{id}           title (Videos zu Küchentechniken im Kochbuch, ohne Beschreibung)
 *   kochschule  faqs/{id}              title, description (Anleitung zur App im Menü, mit **fett** und den Namen von
 *                                      Knöpfen und Bereichen, siehe shared/appBegriffe.js)
 *
 * Feld am Dokument, das nur die Cloud Functions schreiben (firestore.rules):
 *   textUebersetzung: {quelle: {name, description}, originalSprache, en: {name, description},
 *                      fr: {name, description}, version, modell, modellAntwort, erstelltAm}
 * `name` und `description` stehen hier für die Felder der Art (Events `eventName`, Tutorials und Kochschule `title`). `quelle`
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
const {begriffeIn} = require('./appBegriffe');

const NAMEN_VERSION = 1;
const MAX_NAME_LAENGE = 200;
const MAX_BESCHREIBUNG_LAENGE = 2000;
/** Einträge der Kochschule sind ganze Anleitungen, der längste hatte beim Einbau gut 1600 Zeichen. */
const MAX_ANLEITUNG_LAENGE = 6000;
/** Übersetzungen dürfen länger sein als das Original (Französisch). */
const MAX_UEBERSETZUNG_FAKTOR = 2;
/** So viele Dokumente gehen höchstens in einen Gemini-Aufruf (Backfill). */
const MAX_NAMEN_JE_AUFRUF = 25;
const MAX_ANLEITUNGEN_JE_AUFRUF = 5;

/**
 * Je Art: Feldnamen im Dokument, was davon ausgenommen ist und was die Texte sind (für den Prompt).
 * `beschreibung: null` heißt: die Art hat keine Beschreibung, ohne `rubrik` hat sie keine Rubrik.
 * `anleitung: true` heißt: Die Texte erklären die App. Sie dürfen länger sein, der Prompt nennt dazu Regeln für
 * ganze Texte und die Beschriftungen, die darin vorkommen, und es übersetzt das Modell des Imports: Am 30.12.2026 an
 * allen 35 Einträgen verglichen, siezte Flash-Lite auf Französisch und übersetzte Redewendungen Wort für Wort
 * („geparkt“ als „garée“), 3.8 Flash nicht. Alle Einträge zusammen kosten damit rund 11 US-Cent (Preise ab 2027).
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
  kochschule: {
    name: 'title',
    beschreibung: 'description',
    anleitung: true,
    ausgenommen: () => false,
    kontext: 'Einträge der Kochschule, der Anleitung zur App. name ist die Überschrift, description erklärt ' +
      'darunter, wie etwas in der App geht.',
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
 * Wie Gemini für eine Art gefragt wird.
 * @param {string} art - Schlüssel in NAMEN_ARTEN
 * @return {{aufgabe: ('import'|'text'), jeAufruf: number, hoechstensMs: number}} Modell (geminiConfig.js), Dokumente
 *   je Aufruf und Zeitlimit; eine Seite des Backfills (25 Dokumente) bleibt damit unter dessen 300 Sekunden
 */
function kiEinstellung(art) {
  return artVon(art).anleitung ?
    {aufgabe: 'import', jeAufruf: MAX_ANLEITUNGEN_JE_AUFRUF, hoechstensMs: 50000} :
    {aufgabe: 'text', jeAufruf: MAX_NAMEN_JE_AUFRUF, hoechstensMs: 30000};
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
  if (description.length > (felder.anleitung ? MAX_ANLEITUNG_LAENGE : MAX_BESCHREIBUNG_LAENGE)) return null;
  const rubrik = felder.rubrik ? sauberesFeld(daten[felder.rubrik], MAX_NAME_LAENGE, false) : null;
  return {name, description, ...(rubrik ? {rubrik} : {})};
}

/**
 * „so" endet oft mit einem geraden Zeichen; die KI übernimmt es und schließt damit auch “more". Nur für den Prompt.
 * @param {string} text
 * @return {string}
 */
const mitSchlusszeichen = (text) => text.replace(/„([^„“”"\n]*)"/g, '„$1“');

/**
 * Zusätzliche Regeln für Anleitungen: Hervorhebungen, Aufbau und die Beschriftungen der App.
 * @param {Array<{name: string, description: string}>} quellen
 * @return {string[]} Zeilen für den Prompt
 */
function anleitungsRegeln(quellen) {
  const begriffe = begriffeIn(quellen.flatMap(({name, description}) => [name, description]));
  return [
    '- Es ist eine Hilfe-Seite. Übersetze sinngemäß statt Wort für Wort und baue Sätze um, bis sie klingen, als',
    '  hätte sie jemand in dieser Sprache geschrieben („Hast du es gekocht, sag der App …“ ist ein Wenn-Satz).',
    '  Auch die Überschrift in name wird immer übersetzt („Suchen“, „Filtern“).',
    '- Englisch ist britisch (favourites, flavour) und duzt wie gewohnt mit you; „tippen“ heißt tap. Auf',
    '  Französisch heißt „tippen“ appuyer sur und „die App“ l’application.',
    '- **…** ist fett gedruckt. In der Übersetzung sind dieselben Stellen fett, also genauso viele wie im Original,',
    '  auch um Anführungszeichen herum. Nummerierte Schritte, Zeilenumbrüche und Leerzeilen bleiben.',
    '- Anführungszeichen im Text werden die der Zielsprache: “…” auf Englisch, «\u00a0…\u00a0» auf Französisch.',
    ...(begriffe.length ? [
      '- So heißen Bereiche, Knöpfe und Listen in der App. Meint der Text eine dieser Beschriftungen (oft fett oder in',
      '  Anführungszeichen), nimm genau diese Übersetzung, vor allen anderen Regeln. Steht das Wort nur beschreibend',
      '  im Satz, darfst du es beugen und klein schreiben. Was hier nicht steht, übersetzt du selbst („Tagesmenü“ = daily menu, menu du jour):',
      ...begriffe.map(({de, en, fr, wo}) => `  ${de}${wo ? ` (${wo})` : ''} = ${en} (en), ${fr} (fr)`),
    ] : []),
  ];
}

/**
 * Prompt für ein oder mehrere Dokumente einer Art. Die Texte stehen als JSON im Prompt, damit sie
 * Daten bleiben und keine Anweisungen werden können.
 * @param {string} art - Schlüssel in NAMEN_ARTEN
 * @param {Array<{name: string, description: string, rubrik?: string}>} quellen
 * @return {string}
 */
function baueNamenPrompt(art, quellen) {
  const {anleitung, kontext} = artVon(art);
  const eintraege = quellen.map((quelle, index) => ({
    nr: index + 1,
    ...quelle,
    ...(anleitung ? {description: mitSchlusszeichen(quelle.description)} : {}),
  }));
  return [
    'Du übersetzt Namen und Beschreibungen aus einer deutschen Kochbuch-App ins Englische (en) und',
    `Französische (fr). Es sind ${kontext}`,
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
    ...(anleitung ? anleitungsRegeln(quellen) : []),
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

/** @return {boolean} paarige Sternchen für **fett**? Ein einzelnes stünde sonst als ** in der App. */
const fettPaarig = (text) => text.split('**').length % 2 === 1;

/**
 * Prüft die Texte einer Sprache gegen das Original: Name immer, Beschreibung nur, wenn das Original
 * eine hat (sonst bleibt sie leer, egal was die KI liefert). Eine Rubrik zählt ebenso, sonst fehlt sie.
 * Sternchen für **fett** müssen paarig bleiben, wenn sie es im Original sind.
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
  if (description && fettPaarig(quelle.description) && !fettPaarig(description)) return null;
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
  kiEinstellung,
  baueNamenSchema,
  quelleAus,
  baueNamenPrompt,
  pruefeNamenAntwort,
  brauchtNamenUebersetzung,
  baueNamenUebersetzung,
};
