/**
 * Fehlertexte ohne Personenbezug (Tech-Check M29). Was ein Browser als Fehlertext liefert, kann Inhalte tragen: die ID eines
 * Rezepts, die Adresse einer Seite samt Zugang aus einem geteilten Link oder ein Stück der Daten, an denen etwas scheiterte
 * („Unexpected token 'T', "Tomatensuppe"…“). Gespeichert wird nur, was hier übrig bleibt.
 *
 * Zitate bleiben allein dort stehen, wo ein Browser aus dem Programm zitiert (Name einer Eigenschaft, Ausdruck, eigene Funktion).
 */

const MAX_EINGABE = 500;
const MAX_TEXT = 200;

// Wörter aus dem Programm (removeEventListener, permission-denied, ERR_NETWORK). IDs von Firestore und Anmeldung enthalten fast immer
// Ziffern, die übrigen wechseln anders zwischen Groß und Klein.
const WORT = /^(?:[A-Za-z]?[a-z]+(?:[A-Z][a-z]{2,})*|[A-Z]{1,15})$/;
// Eigenschaften beginnen im Programm klein. Groß beginnt eher ein Schlüssel aus den Daten, etwa ein Name.
const EIGENSCHAFT = /^(?:[a-z$_][\w$]{0,40}|\d{1,4})$/;
const AUSDRUCK = /^[\w$.()[\]?!, …-]{1,80}$/;

const TEILE = new RegExp([
  // Teile der App nennt ein Ladefehler mit voller Adresse, der Dateiname sagt, welcher fehlt
  /(?:https?:\/\/[^\s/]+)?\/assets\/(?<datei>[\w.-]{1,60}\.(?:js|css))(?![\w/?#])/,
  /(?<adresse>\b[a-z][a-z0-9+.-]*:\/\/\S+|\b(?:data|blob|javascript):\S+|(?<![\w.)-])\/[^\s/]\S*)/,
  /(?<mail>[^\s@"'<>()]+@[^\s@"'<>()]+)/,
  // Chrome über Funktionen des Browsers: „Failed to execute 'removeChild' on 'Node'“
  /(?<browser>Failed to (?:execute|read|set|construct)(?: the)? '\w{1,40}'(?: property)?(?: (?:on|from) '\w{1,40}')?)/,
  // Chrome „reading 'titel'“, Firefox „access property "titel"“, Safari „evaluating 'a.titel'“ und „In 'a.map(b)', 'a.map' is undefined“
  /(?<davor>\b(?:reading|setting|property|access|of|evaluating|In)) (?<zeichen>['"])(?<zitat>[^'"]*)\k<zeichen>(?:, '(?<zitat2>[^']*)'(?= is ))?/,
  /(?<inhalt>"[^"]*"?|„[^“”"]*[“”"]?|“[^”]*”?|«[^»]*»?|`[^`]*`?|(?<!\w)'[^']*'?)/,
  // Pfade von Dokumenten: „recipes/AbC…“, auch mit „projects/…/documents/“ davor
  /(?:projects\/\S*?\/documents\/)?(?<sammlung>[A-Za-z][\w-]*)\/[^\s,;:)"']+/,
  /(?<wort>[A-Za-z0-9_-]{5,})/,
].map(({source}) => source).join('|'), 'gi');

function istKennung(wort) {
  const ziffern = wort.replace(/\D/g, '').length;
  if (ziffern === wort.length) return true;
  if (wort.length >= 8 && ziffern >= 2) return true;
  return wort.length >= 16 && !wort.split(/[-_]+/).filter(Boolean).every((teil) => WORT.test(teil));
}
const ohneKennung = (wort) => (istKennung(wort) ? '[ID]' : wort);

function ersetze({datei, adresse, mail, browser, davor, zeichen, zitat, zitat2, inhalt, sammlung, wort}) {
  if (datei || browser) return datei || browser;
  if (adresse) return '[Adresse]';
  if (mail) return '[E-Mail]';
  if (davor) {
    const erlaubt = /^(?:evaluating|In)$/i.test(davor) ? AUSDRUCK : EIGENSCHAFT;
    const zitiere = (teil) => `${zeichen}${erlaubt.test(teil) ? teil.replace(/[\w-]{5,}/g, ohneKennung) : '…'}${zeichen}`;
    return `${davor} ${zitiere(zitat)}${zitat2 === undefined ? '' : `, ${zitiere(zitat2)}`}`;
  }
  if (inhalt) return '[Text]';
  if (sammlung) return `${ohneKennung(sammlung)}/[ID]`;
  return ohneKennung(wort);
}

/**
 * Fehlertext, wie er gespeichert werden darf: ohne Adressen, E-Mails, Kennungen, Pfade und Zitate aus Inhalten.
 * @param {*} eingabe
 * @return {string} höchstens MAX_TEXT Zeichen; leer, wenn nichts übrig bleibt
 */
function saeubereFehlertext(eingabe) {
  let text = String(eingabe ?? '').slice(0, MAX_EINGABE);
  // Abgeschnitten: Das letzte Wort könnte eine halbe Kennung sein, und die fiele nicht mehr auf
  if (text.length === MAX_EINGABE) text = text.replace(/\S*$/, '');
  return text
      .replace(/[\p{Cc}\s]+/gu, ' ')
      .replace(TEILE, (...treffer) => ersetze(treffer.at(-1)))
      .trim()
      .slice(0, MAX_TEXT);
}

module.exports = {MAX_TEXT, saeubereFehlertext};
