/**
 * Tageszähler in der Recalc-Mail: ein Dokument je Berliner Tag mit dem Feld `tag` (kiVerbrauchTage, importTage). Die Mail
 * zeigt den Vortag und die letzten 30 Tage.
 */

const {berlinDate} = require('../callLogConsolidation');
const {escapeHtml} = require('./common');

const FENSTER_TAGE = 30;
const TAG_MS = 24 * 60 * 60 * 1000;

/**
 * Der Tag, der `tage` vor einem Zeitpunkt liegt, als JJJJ-MM-TT (Berlin).
 * @param {number} jetzt - Millisekunden
 * @param {number} tage
 * @return {string}
 */
function tagVor(jetzt, tage) {
  const {year, month, day} = berlinDate(new Date(jetzt));
  return new Date(Date.UTC(year, month - 1, day) - tage * TAG_MS).toISOString().slice(0, 10);
}

/**
 * Die Tagesdokumente der letzten 30 Tage bis einschließlich gestern.
 * @param {object} db - Firestore
 * @param {string} sammlung
 * @param {number} [jetzt=Date.now()]
 * @return {Promise<{gestern: string, tage: Array<object>}>}
 */
async function ladeTage(db, sammlung, jetzt = Date.now()) {
  const gestern = tagVor(jetzt, 1);
  const treffer = await db.collection(sammlung)
      .where('tag', '>=', tagVor(jetzt, FENSTER_TAGE)).where('tag', '<=', gestern)
      .orderBy('tag').limit(FENSTER_TAGE).get();
  return {gestern, tage: treffer.docs.map((dokument) => dokument.data())};
}

/**
 * Tabelle für beide Fassungen der Mail.
 * @param {Array<string>} koepfe
 * @param {Array<Array<string>>} zeilen
 * @param {number} linksbuendig - so viele Spalten am Anfang tragen Text, die übrigen Zahlen
 * @return {{text: string, html: string}}
 */
function mailTabelle(koepfe, zeilen, linksbuendig) {
  const zelle = (art) => (inhalt, spalte) =>
    `<${art} style="padding:2px 12px 2px 0;text-align:${spalte < linksbuendig ? 'left' : 'right'}">${escapeHtml(inhalt)}</${art}>`;
  const reihe = (art, zellen) => `<tr>${zellen.map(zelle(art)).join('')}</tr>`;
  return {
    text: [koepfe, ...zeilen].map((zellen) => `${zellen.join(' | ')}\n`).join(''),
    html: `<table style="border-collapse:collapse">${reihe('th', koepfe)}${zeilen.map((zellen) => reihe('td', zellen)).join('')}</table>`,
  };
}

/** Abschnitt ohne Tabelle: Überschrift und ein Satz. */
const mailHinweis = (titel, satz) => ({
  text: `\n${titel}\n${satz}\n`, html: `<h3>${escapeHtml(titel)}</h3><p>${escapeHtml(satz)}</p>`,
});

module.exports = {FENSTER_TAGE, ladeTage, mailTabelle, mailHinweis};
