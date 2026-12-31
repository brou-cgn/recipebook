/**
 * Abschnitt „Fehler auf den Geräten“ der Recalc-Mail (Tech-Check M29): wie oft was in welcher Ansicht schiefging und die Fehler vom
 * Vortag im Einzelnen. Die Daten sammelt fehlerProtokoll.js, dort steht nichts über Personen.
 */

const {escapeHtml} = require('./common');
const {ANSICHTEN, ARTEN} = require('./fehlerListen');
const {FAELLE_JE_TAG, FAELLE_SAMMLUNG, JE_TAG, TAGE_SAMMLUNG} = require('./fehlerProtokoll');
const {FENSTER_TAGE, ladeTage, mailHinweis, mailTabelle} = require('./tagesZaehler');

const EINZELFAELLE = 10;
const TITEL = `Fehler auf den Geräten (letzte ${FENSTER_TAGE} Tage)`;

const anzahl = (wert) => wert.toLocaleString('de-DE');
const datum = (tag) => tag.split('-').reverse().join('.');

/** Die Zähler der letzten 30 Tage und die Fehler von gestern, häufigste zuerst. */
async function ladeGeraeteFehler(db, jetzt) {
  const stand = await ladeTage(db, TAGE_SAMMLUNG, jetzt);
  const treffer = await db.collection(FAELLE_SAMMLUNG).where('tag', '==', stand.gestern).limit(FAELLE_JE_TAG).get();
  const faelle = treffer.docs.map((dokument) => dokument.data()).sort((a, b) => b.anzahl - a.anzahl);
  return {...stand, faelle};
}

/** Summen je Fehlerart und Ansicht als Map: „Ansicht abgestürzt|Rezept“ → 3. */
function summiere(tage) {
  const summen = new Map();
  for (const {fehler} of tage) {
    for (const [art, ansichten] of Object.entries(fehler ?? {})) {
      for (const [ansicht, wert] of Object.entries(ansichten ?? {})) {
        const schluessel = `${ARTEN[art] ?? art}|${ANSICHTEN[ansicht] ?? ansicht}`;
        summen.set(schluessel, (summen.get(schluessel) ?? 0) + wert);
      }
    }
  }
  return summen;
}

const fallZeilen = ({text, ansicht, geraet, version, stelle, anzahl: mal}) => [
  `${anzahl(mal)}× ${text}`,
  [ANSICHTEN[ansicht] ?? ansicht, geraet, version === 'unbekannt' ? 'Version unbekannt' : `v${version}`, stelle?.[0]]
      .filter(Boolean).join(' · '),
];

/**
 * @param {{gestern: string, tage: Array<object>, faelle: Array<object>}|{error: string}} daten - aus ladeGeraeteFehler
 * @return {{text: string, html: string, betreff: (string|undefined)}} `betreff` steht im Betreff der Mail
 */
function buildGeraeteFehlerSection(daten) {
  if (daten.error) return mailHinweis(TITEL, `Nicht verfügbar: ${daten.error}.`);
  const summen = summiere(daten.tage);
  if (summen.size === 0) return mailHinweis(TITEL, 'Keine Fehler gemeldet.');

  const vortag = summiere(daten.tage.filter(({tag}) => tag === daten.gestern));
  const zeilen = [...summen].map(([schluessel, gesamt]) => [schluessel, vortag.get(schluessel) ?? 0, gesamt])
      .sort(([, a, aGesamt], [, b, bGesamt]) => b - a || bGesamt - aGesamt)
      .map(([schluessel, gestern, gesamt]) => [...schluessel.split('|'), anzahl(gestern), anzahl(gesamt)]);
  const tabelle = mailTabelle(['Art', 'Ansicht', 'gestern', 'gesamt'], zeilen, 2);

  const faelle = daten.faelle.slice(0, EINZELFAELLE).map(fallZeilen);
  const weitere = daten.faelle.length - faelle.length;
  const ueberschrift = `Gestern im Einzelnen${weitere > 0 ? ` (die ${EINZELFAELLE} häufigsten, ${weitere} weitere in ${FAELLE_SAMMLUNG})` : ''}`;

  const voll = daten.tage.filter((tag) => tag.anzahl >= JE_TAG).map(({tag}) => datum(tag));
  const warnung = voll.length === 0 ? '' :
    `⚠️ Grenze von ${JE_TAG} Meldungen am Tag erreicht, mehr ist nicht gezählt: ${voll.join(', ')}.`;

  const gestern = [...vortag.values()].reduce((summe, wert) => summe + wert, 0);
  return {
    text: `\n${TITEL}\n${tabelle.text}${warnung && `${warnung}\n`}` +
      (faelle.length > 0 ? `\n${ueberschrift}\n${faelle.map(([kopf, fuss]) => `${kopf}\n   ${fuss}\n`).join('')}` : ''),
    html: `<h3>${TITEL}</h3>${tabelle.html}${warnung && `<p style="color:#c62828">${warnung}</p>`}` +
      (faelle.length > 0 ? `<p><strong>${ueberschrift}</strong></p><ul>${faelle.map(([kopf, fuss]) =>
        `<li>${escapeHtml(kopf)}<br><span style="color:#666;font-size:12px">${escapeHtml(fuss)}</span></li>`).join('')}</ul>` : ''),
    betreff: gestern === 0 ? undefined : `⚠️ ${anzahl(gestern)} Gerätefehler`,
  };
}

module.exports = {ladeGeraeteFehler, buildGeraeteFehlerSection};
