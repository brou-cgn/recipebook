/**
 * Was die KI verbraucht, je Funktion und Tag (Tech-Check F30). Google rechnet nur eine Summe ab; welche Funktion
 * wie viel davon braucht und ob das Denken Antworten abschneidet, war bis Dezember 2026 nicht zu sehen.
 *
 * Jeder Aufruf zählt in ein Dokument je Berliner Tag, kiVerbrauchTage/{JJJJ-MM-TT}:
 *   {tag, zwecke: {[zweck]: {[modell]: {aufrufe, ohneAntwort, abgeschnitten, eingabe, ausgabe, denken}}}}
 * Nur Zahlen: kein Text, keine IDs, nichts über Personen. Gezählt wird in geminiAufruf.js, dem einzigen Weg zu Gemini.
 * Die Recalc-Mail zeigt den Vortag und die letzten 30 Tage; nightlyLoeschfristen löscht nach 60 Tagen.
 */

const {getFirestore, FieldValue} = require('firebase-admin/firestore');
const {berlinDate} = require('../callLogConsolidation');
const {escapeHtml} = require('./common');
const {FENSTER_TAGE, ladeTage, mailHinweis, mailTabelle} = require('./tagesZaehler');

const SAMMLUNG = 'kiVerbrauchTage';
// Länger darf das Zählen eine fertige Antwort nicht aufhalten.
const ZAEHLEN_HOECHSTENS_MS = 3000;

/** Wofür ein Aufruf ist: Schlüssel im Tagesdokument und Name in der Mail. */
const KI_ZWECKE = Object.freeze({
  importFoto: 'Import: Fotos',
  importText: 'Import: Webseite und Text',
  importVideo: 'Import: Video abschreiben',
  umformulieren: 'Schritte umformulieren',
  abwandlung: 'Eigene Version per Beschreibung',
  ablaufprofil: 'Ablaufprofil',
  ablaufNamen: 'Ablaufprofil: Namen der Teilerzeugnisse',
  titel: 'Übersetzung: Titel',
  inhalt: 'Übersetzung: Zutaten und Schritte',
  namen: 'Übersetzung: Listen, Menüs, Events, Tutorials, Kochschule',
  listenwerte: 'Übersetzung: Auswahllisten',
  weinprofil: 'Weinprofil',
  weinLink: 'Wein aus Link',
  naehrwertMenge: 'Nährwerte: Menge lesen',
  naehrwertSchaetzung: 'Nährwerte: Werte schätzen',
  naehrwertSuchbegriff: 'Nährwerte: Suchbegriff',
});

const ZAEHLER = ['aufrufe', 'ohneAntwort', 'abgeschnitten', 'eingabe', 'ausgabe', 'denken'];

const zahl = (wert) => (Number.isFinite(wert) && wert > 0 ? Math.round(wert) : 0);

/**
 * Zähler eines Aufrufs. Denken steht getrennt, obwohl es zu maxOutputTokens zählt: Daran sieht man, ob es Antworten
 * abschneidet.
 * @param {object|null} antwort - Antwort von generateContent, null wenn keine kam
 * @return {Object<string, number>} nur, was größer als 0 ist
 */
function zaehlerEinesAufrufs(antwort) {
  const verbrauch = antwort?.usageMetadata;
  const werte = {
    aufrufe: 1,
    ohneAntwort: antwort ? 0 : 1,
    abgeschnitten: antwort?.candidates?.[0]?.finishReason === 'MAX_TOKENS' ? 1 : 0,
    eingabe: zahl(verbrauch?.promptTokenCount),
    ausgabe: zahl(verbrauch?.candidatesTokenCount),
    denken: zahl(verbrauch?.thoughtsTokenCount),
  };
  return Object.fromEntries(Object.entries(werte).filter(([, wert]) => wert > 0));
}

/**
 * Zählt einen Aufruf. Wirft nie: Ein fehlender Zähler darf keine Antwort kosten.
 * @param {string} zweck - Schlüssel aus KI_ZWECKE
 * @param {string} modell - angefragtes Modell
 * @param {object|null} antwort - Antwort von generateContent, null wenn keine kam
 * @return {Promise<void>}
 */
async function zaehleKiVerbrauch(zweck, modell, antwort) {
  let timer;
  try {
    const {key: tag} = berlinDate(new Date());
    const felder = Object.fromEntries(Object.entries(zaehlerEinesAufrufs(antwort))
        .map(([feld, wert]) => [feld, FieldValue.increment(wert)]));
    const schreiben = getFirestore().collection(SAMMLUNG).doc(tag)
        .set({tag, zwecke: {[zweck]: {[modell]: felder}}}, {merge: true});
    const frist = new Promise((_, ablehnen) => {
      timer = setTimeout(() => ablehnen(new Error('Zeitüberschreitung')), ZAEHLEN_HOECHSTENS_MS);
    });
    await Promise.race([schreiben, frist]);
  } catch (error) {
    console.warn(`kiVerbrauch: ${zweck} nicht gezählt: ${error?.message}`);
  } finally {
    clearTimeout(timer);
  }
}

const ladeKiVerbrauch = (db, jetzt) => ladeTage(db, SAMMLUNG, jetzt);

/**
 * Summen je Zweck und Modell, größter Verbrauch zuerst.
 * @param {Array<object>} tage - Tagesdokumente
 * @return {Array<object>} {zweck, modell, …ZAEHLER}
 */
function summiereVerbrauch(tage) {
  const summen = new Map();
  for (const tag of tage) {
    for (const [zweck, modelle] of Object.entries(tag?.zwecke ?? {})) {
      for (const [modell, werte] of Object.entries(modelle ?? {})) {
        const schluessel = `${zweck} ${modell}`;
        const summe = summen.get(schluessel) ?? {zweck, modell, ...Object.fromEntries(ZAEHLER.map((feld) => [feld, 0]))};
        for (const feld of ZAEHLER) summe[feld] += zahl(werte?.[feld]);
        summen.set(schluessel, summe);
      }
    }
  }
  const tokens = ({eingabe, ausgabe, denken}) => eingabe + ausgabe + denken;
  return [...summen.values()].sort((a, b) => tokens(b) - tokens(a) || a.zweck.localeCompare(b.zweck));
}

const anzahl = (wert) => wert.toLocaleString('de-DE');

/**
 * Abschnitt „KI-Verbrauch“ für die Recalc-Mail.
 * @param {{gestern: string, tage: Array<object>}|{error: string}} verbrauch - aus ladeKiVerbrauch
 * @return {{text: string, html: string}}
 */
function buildKiVerbrauchSection(verbrauch) {
  const titel = `KI-Verbrauch in Tokens (letzte ${FENSTER_TAGE} Tage)`;
  if (verbrauch?.error) return mailHinweis(titel, `Nicht verfügbar: ${verbrauch.error}.`);
  const zeilen = summiereVerbrauch(verbrauch.tage);
  if (zeilen.length === 0) return mailHinweis(titel, 'Noch keine Aufrufe gezählt.');

  const vortag = new Map(summiereVerbrauch(verbrauch.tage.filter(({tag}) => tag === verbrauch.gestern))
      .map((zeile) => [`${zeile.zweck} ${zeile.modell}`, zeile.aufrufe]));
  const name = ({zweck}) => KI_ZWECKE[zweck] ?? zweck;
  const gestern = ({zweck, modell}) => vortag.get(`${zweck} ${modell}`) ?? 0;
  const auffaellig = zeilen.flatMap((zeile) => [
    [zeile.abgeschnitten, 'abgeschnitten (maxOutputTokens erreicht)'],
    [zeile.ohneAntwort, 'ohne Antwort'],
  ].filter(([wert]) => wert > 0)
      .map(([wert, was]) => `${name(zeile)}: ${anzahl(wert)} von ${anzahl(zeile.aufrufe)} ${was}`));

  const tabelle = mailTabelle(
      ['Funktion', 'Modell', 'Aufrufe gestern', 'Aufrufe', 'Eingabe', 'Ausgabe', 'davon Denken'],
      zeilen.map((zeile) => [name(zeile), zeile.modell, ...[
        gestern(zeile), zeile.aufrufe, zeile.eingabe, zeile.ausgabe + zeile.denken, zeile.denken,
      ].map(anzahl)]), 2);
  const text = `\n${titel}\n${tabelle.text}` + auffaellig.map((satz) => `⚠️ ${satz}\n`).join('') +
    'Preise: https://ai.google.dev/gemini-api/docs/pricing\n';
  const html = `
      <h3>${titel}</h3>
      ${tabelle.html}` +
    auffaellig.map((satz) => `<p style="color:#c62828">⚠️ ${escapeHtml(satz)}</p>`).join('') + `
      <p style="color:#666;font-size:12px">Denken rechnet Google wie Ausgabe ab. Preise: ` +
    '<a href="https://ai.google.dev/gemini-api/docs/pricing">ai.google.dev/gemini-api/docs/pricing</a></p>';
  return {text, html};
}

module.exports = {SAMMLUNG, KI_ZWECKE, zaehleKiVerbrauch, ladeKiVerbrauch, buildKiVerbrauchSection};
