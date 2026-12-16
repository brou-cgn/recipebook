/**
 * Kochdauer eines importierten Rezepts (Client-Seite).
 *
 * Spiegel von functions/shared/kochdauer.js – dort steht, wie es zusammenhängt. Kurz: kochdauer = Vorbereitung +
 * Garen in Minuten, ohne Ruhe-, Kühl-, Geh- und Marinierzeit; ohne bekannte Zeit fehlt das Feld. Die Summe wird
 * aufgerundet (kochdauerAufrunden), einzelne Angaben (minutenAus) nicht.
 *
 * Beide Seiten liefern dieselben Ergebnisse; das prüft kochdauer.test.js. Nur hier: zeitAusAngabe, zeitAusZeile und
 * kochdauerAusAngaben für die Text-Parser im Client (parseOcrText, notionParser). Die Regel für Gemini
 * (ZEITEN_REGEL) gibt es nur in functions/, dort entstehen die Prompts.
 */

// Zahl mit Komma oder Punkt („1,5“, „1.5“)
const ZAHL = '(\\d+(?:[.,]\\d+)?)';

// ISO-8601-Dauer wie in schema.org (PT1H30M, P1DT2H)
const ISO_DAUER = new RegExp(`^P(?:${ZAHL}D)?(?:T(?:${ZAHL}H)?(?:${ZAHL}M)?(?:${ZAHL}S)?)?$`, 'i');

// Spanne „30-40“, „30 – 40“, „30 bis 40“, „30 to 40“: Es gilt der kleinere Wert.
const SPANNE = new RegExp(`${ZAHL}\\s*(?:-|–|—|bis\\b|to\\b)\\s*${ZAHL}`, 'gi');

// Stunden und Minuten mit Doppelpunkt („1:30 Std.“)
const UHRZEIT_FORM = /(\d+):([0-5]\d)(?!\d)/;

// Zahl mit optionaler Einheit; ohne Einheit zählt sie als Minuten („1 Std. 30“).
const TEIL = new RegExp(`${ZAHL}\\s*(tagen|tage|tag|days?|d(?![a-zäöü])|stunden|stunde|std\\.?|hours?|hrs?|h(?![a-zäöü])|` +
  'minuten|minutes|minute|mins?|m(?![a-zäöü])|sekunden|sekunde|sek|seconds?|secs?|s(?![a-zäöü]))?', 'gi');

const zahl = (text) => parseFloat(String(text).replace(',', '.'));

/**
 * Minuten pro Einheit.
 * @param {string|undefined} einheit - kleingeschrieben
 * @returns {number}
 */
function faktor(einheit) {
  if (!einheit) return 1;
  if (/^(tag|day|d$)/.test(einheit)) return 24 * 60;
  if (/^(stund|std|hour|hr|h$)/.test(einheit)) return 60;
  if (/^(sek|sec|s$)/.test(einheit)) return 1 / 60;
  return 1;
}

/**
 * Minuten aus einer Zeitangabe, ohne Rundung auf 5er-Schritte (nur auf ganze Minuten). Versteht Zahlen,
 * „30 min“, „1 Std. 30 Min.“, „1,5 Std.“, „1:30 h“, „PT1H30M“ und Spannen („30-40 Minuten“: der kleinere Wert).
 * @param {*} wert
 * @returns {number|null} Minuten > 0 oder null
 */
export function minutenAus(wert) {
  if (wert === null || wert === undefined || typeof wert === 'boolean') return null;
  if (typeof wert === 'number') {
    return Number.isFinite(wert) && Math.round(wert) > 0 ? Math.round(wert) : null;
  }
  let text = String(wert).trim().toLowerCase();
  if (!text) return null;

  let minuten = 0;
  const iso = text.match(ISO_DAUER);
  if (iso && text !== 'p' && text !== 'pt') {
    const [, tage, stunden, min, sekunden] = iso;
    minuten = (tage ? zahl(tage) * 24 * 60 : 0) + (stunden ? zahl(stunden) * 60 : 0) +
      (min ? zahl(min) : 0) + (sekunden ? zahl(sekunden) / 60 : 0);
  } else {
    text = text
        .replace(/(\d)\s*½/g, '$1,5').replace(/(\d)\s*¼/g, '$1,25').replace(/(\d)\s*¾/g, '$1,75')
        .replace(/½/g, '0,5').replace(/¼/g, '0,25').replace(/¾/g, '0,75')
        .replace(SPANNE, (_, a, b) => String(Math.min(zahl(a), zahl(b))));
    const uhrzeit = text.match(UHRZEIT_FORM);
    if (uhrzeit) {
      minuten = parseInt(uhrzeit[1], 10) * 60 + parseInt(uhrzeit[2], 10);
    } else {
      for (const teil of text.matchAll(TEIL)) {
        minuten += zahl(teil[1]) * faktor(teil[2]);
      }
    }
  }
  const gerundet = Math.round(minuten);
  return Number.isFinite(gerundet) && gerundet > 0 ? gerundet : null;
}

/**
 * Rundet eine Kochdauer auf: bis 45 Minuten auf 5er-Schritte, bis 120 auf 15er, bis 300 auf 30er, darüber auf 60er.
 * @param {number} minuten
 * @returns {number}
 */
export function kochdauerAufrunden(minuten) {
  const schritt = minuten <= 45 ? 5 : minuten <= 120 ? 15 : minuten <= 300 ? 30 : 60;
  return Math.ceil(minuten / schritt) * schritt;
}

/**
 * Kochdauer aus Vorbereitung und Garen: beide da, addieren; nur eine da, diese; keine, null. Das Ergebnis wird
 * immer aufgerundet (kochdauerAufrunden).
 * @param {*} vorbereitung - z. B. prepTime / zubereitungszeit
 * @param {*} garen - z. B. cookTime / kochzeit
 * @returns {number|null}
 */
export function kochdauerAus(vorbereitung, garen) {
  const summe = (minutenAus(vorbereitung) || 0) + (minutenAus(garen) || 0);
  return summe > 0 ? kochdauerAufrunden(summe) : null;
}

// Art einer benannten Zeitangabe („Kochzeit: 30 Min.“). Reihenfolge zählt: „Ruhezeit“ enthält „zeit“,
// „Gesamtkochzeit“ enthält „koch“.
const ZEIT_ARTEN = [
  ['ruhe', /ruhe|kühl|kuehl|gehzeit|gehen|gär|gaer|marinier|marinat|warte|einweich|ziehzeit|rest|chill|proof|rising|rise|soak|inactive/],
  ['kochdauer', /^kochdauer\b/],
  ['gesamt', /gesamt|insgesamt|total/],
  ['vorbereitung', /zubereitung|vorbereitung|arbeitszeit|aktiv|prep/],
  ['garen', /koch|gar(zeit|en)|back|brat|grill|frittier|dämpf|daempf|schmor|cook|bake|baking|roast|fry/],
  ['gesamt', /dauer|zeit|time/],
];

/**
 * Art einer benannten Zeitangabe.
 * @param {string} schluessel - z. B. „Zubereitungszeit“, „Cook time“
 * @returns {'ruhe'|'kochdauer'|'gesamt'|'vorbereitung'|'garen'|null}
 */
export function zeitArt(schluessel) {
  const name = String(schluessel || '').toLowerCase().replace(/[*_]/g, '').trim();
  if (!name) return null;
  const treffer = ZEIT_ARTEN.find(([, muster]) => muster.test(name));
  return treffer ? treffer[0] : null;
}

// Wert, der mit einer Zeit beginnt („20 Min.“, „1 Std. 30 Min.“, „1,5 Std.“, „30-40 Minuten“, „45“, „PT20M“),
// nicht „1. Ofen vorheizen“.
const ZEITANGABE = new RegExp('^(?:ca\\.?|etwa|circa|about|approx\\.?|~)?\\s*(?:' +
  '[½¼¾]|\\d+(?:[.,]\\d+)?\\s*[½¼¾]?\\s*(?:(?:-|–|—|bis|to)\\s*\\d+(?:[.,]\\d+)?\\s*)?' +
  '(?:$|:[0-5]\\d|min|std|stunde|h\\b|h\\d|hour|hr|tag|day|sek|sec)|p(?:\\d+d)?t?\\d)', 'i');

/**
 * Zeitangabe aus Name und Wert („Kochzeit“, „30 Min.“).
 * @param {string} schluessel
 * @param {string} wert
 * @returns {{art: string, minuten: number}|null} null, wenn der Name keine Zeit benennt oder der Wert keine ist
 */
export function zeitAusAngabe(schluessel, wert) {
  const art = zeitArt(schluessel);
  if (!art) return null;
  const text = String(wert ?? '').replace(/\*/g, '').trim();
  if (!ZEITANGABE.test(text)) return null;
  const minuten = minutenAus(text);
  return minuten ? { art, minuten } : null;
}

// „Kochzeit: 30 Min.“, „**Kochdauer:** 45 Minuten“, „Koch-/Backzeit: 30 Min.“
const ZEIT_ZEILE = /^(?:[-*•]\s+)?\**\s*([A-Za-zäöüÄÖÜß][A-Za-zäöüÄÖÜß\s\-/.]*?)\s*\**\s*:\s*\**\s*(.+)$/;

/**
 * Zeitangabe aus einer Textzeile.
 * @param {string} zeile
 * @returns {{art: string, minuten: number}|null}
 */
export function zeitAusZeile(zeile) {
  const treffer = String(zeile || '').trim().match(ZEIT_ZEILE);
  return treffer ? zeitAusAngabe(treffer[1], treffer[2]) : null;
}

/**
 * Sammelt Zeitangaben eines Rezepts: gleiche Art wird addiert (Kochzeit + Backzeit), bei „kochdauer“ und
 * „gesamt“ gilt die erste.
 * @param {Object} zeiten - wird ergänzt
 * @param {{art: string, minuten: number}|null} zeit
 * @returns {Object} zeiten
 */
export function sammleZeit(zeiten, zeit) {
  if (!zeit) return zeiten;
  if (zeit.art === 'kochdauer' || zeit.art === 'gesamt') {
    if (!zeiten[zeit.art]) zeiten[zeit.art] = zeit.minuten;
  } else {
    zeiten[zeit.art] = (zeiten[zeit.art] || 0) + zeit.minuten;
  }
  return zeiten;
}

/**
 * Kochdauer aus den gesammelten Zeitangaben eines Textes. Eine ausdrückliche „Kochdauer“ gilt unverändert; sonst
 * Vorbereitung + Garen (aufgerundet); die Gesamtzeit nur, wenn beide fehlen, und dann ohne die Ruhezeiten.
 * @param {{kochdauer?: number, vorbereitung?: number, garen?: number, gesamt?: number, ruhe?: number}} zeiten
 * @returns {number|null}
 */
export function kochdauerAusAngaben(zeiten = {}) {
  if (zeiten.kochdauer) return zeiten.kochdauer;
  if (zeiten.vorbereitung || zeiten.garen) return kochdauerAus(zeiten.vorbereitung, zeiten.garen);
  if (zeiten.gesamt) {
    const rest = zeiten.gesamt - (zeiten.ruhe || 0);
    return rest > 0 ? kochdauerAus(rest, null) : null;
  }
  return null;
}
