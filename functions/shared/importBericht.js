/**
 * Abschnitt „Importe“ der Recalc-Mail (Tech-Check F33): wie viele Importe es je Quelle gab, woher das Rezept kam und woran
 * die übrigen scheiterten. Liest die Tageszähler aus importProtokoll.js, dort steht nichts über Personen.
 */

const {TAGE_SAMMLUNG} = require('./importProtokoll');
const {FENSTER_TAGE, ladeTage, mailHinweis, mailTabelle} = require('./tagesZaehler');

const QUELLEN = Object.freeze({
  instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', pinterest: 'Pinterest', facebook: 'Facebook',
  web: 'Webseite', ohneLink: 'Ohne Link',
});
const STUFEN = Object.freeze({
  jsonld: 'Rezeptdaten der Seite',
  microdata: 'Rezeptdaten der Seite',
  text: 'Text der Seite',
  bildschirmfoto: 'Bildschirmfoto',
  bildschirmfotoTrotzDaten: 'Bildschirmfoto trotz Rezeptdaten',
  instagram: 'Beitrag',
  video: 'Video',
  eingabe: 'Eingegebener Text',
  foto: 'Foto',
  sonstige: 'Sonstiges',
});
const URSACHEN = Object.freeze({
  anmeldung: 'Anmeldung nötig',
  videoZuGross: 'Video zu groß',
  keinRezept: 'kein Rezept gefunden',
  nichtErreichbar: 'nicht erreichbar',
  tageslimit: 'Tageslimit erreicht',
  sonstiges: 'anderer Fehler',
});

const anzahl = (wert) => wert.toLocaleString('de-DE');

/** Summen je Quelle und Ergebnis als Map: „Webseite|Text der Seite“ → 3. */
function summiereImporte(tage) {
  const summen = new Map();
  const zaehle = (zaehler, ergebnis) => {
    for (const [quelle, werte] of Object.entries(zaehler ?? {})) {
      for (const [art, wert] of Object.entries(werte ?? {})) {
        const schluessel = `${QUELLEN[quelle] ?? quelle}|${ergebnis(art)}`;
        if (wert > 0) summen.set(schluessel, (summen.get(schluessel) ?? 0) + wert);
      }
    }
  };
  for (const {erfolg, fehler} of tage) {
    zaehle(erfolg, (stufe) => STUFEN[stufe] ?? stufe);
    zaehle(fehler, (ursache) => `Gescheitert: ${URSACHEN[ursache] ?? ursache}`);
  }
  return summen;
}

const ladeImporte = (db, jetzt) => ladeTage(db, TAGE_SAMMLUNG, jetzt);

/**
 * @param {{gestern: string, tage: Array<object>}|{error: string}} importe - aus ladeImporte
 * @return {{text: string, html: string}}
 */
function buildImportSection(importe) {
  const titel = `Importe (letzte ${FENSTER_TAGE} Tage)`;
  if (importe.error) return mailHinweis(titel, `Nicht verfügbar: ${importe.error}.`);
  const summen = summiereImporte(importe.tage);
  if (summen.size === 0) return mailHinweis(titel, 'Keine Importe.');

  const vortag = summiereImporte(importe.tage.filter(({tag}) => tag === importe.gestern));
  const zeilen = [...summen].sort(([, a], [, b]) => b - a)
      .map(([schluessel, wert]) => [...schluessel.split('|'), anzahl(vortag.get(schluessel) ?? 0), anzahl(wert)]);
  const tabelle = mailTabelle(['Quelle', 'Ergebnis', 'gestern', 'gesamt'], zeilen, 2);

  const umwege = [...summen].filter(([schluessel]) => schluessel.endsWith(`|${STUFEN.bildschirmfotoTrotzDaten}`))
      .reduce((summe, [, wert]) => summe + wert, 0);
  const warnung = umwege === 0 ? '' :
    `⚠️ ${anzahl(umwege)} ${umwege === 1 ? 'Import ging' : 'Importe gingen'} bis zum Bildschirmfoto, obwohl die Seite Zutaten ` +
    'und Schritte in ihren Rezeptdaten nennt. Richtig ist das nur bei Seiten, die ihr Rezept erst im Browser aufbauen, ' +
    'etwa KptnCook (Tech-Check F33).';
  return {
    text: `\n${titel}\n${tabelle.text}${warnung && `${warnung}\n`}`,
    html: `<h3>${titel}</h3>${tabelle.html}${warnung && `<p style="color:#c62828">${warnung}</p>`}`,
  };
}

module.exports = {QUELLEN, STUFEN, URSACHEN, ladeImporte, buildImportSection};
