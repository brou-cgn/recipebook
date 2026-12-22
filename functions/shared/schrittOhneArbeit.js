/**
 * Hat ein Rezeptschritt keine eigene Arbeit (Servieren, Hinweis, Schlusssatz)? Nur dann darf die KI ihn beim
 * Ablaufprofil vergessen haben (pruefeAblaufprofil in ./ablaufprofil.js, Tracker docs/vorhaben/abendplaner.md).
 *
 * Echte Arbeit darf nie still verschwinden, deshalb eine Erlaubnisliste: Neben „servieren“ dürfen nur Namenwörter
 * und die Füllwörter unten stehen. Verben und Partizipien schreibt man klein, also gilt jedes andere
 * kleingeschriebene Wort als mögliche Arbeit („garnieren“, „geröstet“, „gekühlt“), ebenso Zahlen, ein zweiter Satz
 * und Namenwörter, die Schneiden, Garen oder Warten verraten („in Scheiben“, „im Ofen“, „eine Stunde“).
 * Geprüft am 22.12.2026 an allen 1868 Schritten im Bestand: 17 Treffer, keiner mit Arbeit.
 */

const FUELLWOERTER = new Set([
  'der', 'die', 'das', 'den', 'dem', 'des', 'ein', 'eine', 'einen', 'einem', 'einer', 'etwas',
  'dein', 'deine', 'deinen', 'eure', 'euer', 'jede', 'dazu', 'und', 'oder', 'mit', 'zu', 'für',
  'sofort', 'direkt', 'gleich', 'nun', 'jetzt', 'heiß', 'warm',
]);
const LOB = /^(?:goldbraun|köstlich|lecker|perfekt|wunderbar)(?:e|en|em|er|es)?$/;
const SERVIEREN = /^(?:servieren?|genie(?:ß|ss)en?)$/;
// Namenwörter, hinter denen Arbeit, Garen oder Warten steckt.
const VERRAET_ARBEIT = /ofen|herd|pfanne|(?<!ein)topf|grill|kühl|gefrier|eisfach|minute|stunde|nacht|tag(?:e|en)?$|scheibe|stück|streifen|würfel|spalte|hälfte|viertel|raspel|späne|hobel/i;
const NAMENWORT = /^\p{Lu}[\p{L}-]+$/u;

const SCHLUSSFORMEL = /^(?:guten appetit|lasst? es (?:dir|euch) schmecken)$/i;
const HINWEIS = /^(.+?) (?:lässt|lassen) sich (?:(?:sehr|gut|prima|problemlos|auch|super|bestens|schon|am Vortag) )*(?:vorbereiten|einfrieren|aufbewahren)$/;
const MAX_ZEICHEN = 120;

const istHarmlos = (wort) => FUELLWOERTER.has(wort.toLowerCase()) || LOB.test(wort.toLowerCase());
const istNamenwort = (wort) => NAMENWORT.test(wort) && !VERRAET_ARBEIT.test(wort);
const istServieren = (wort) => SERVIEREN.test(wort.toLowerCase());

/**
 * Nur harmlose Wörter? Das erste Wort darf kein unbekanntes sein: Am Anfang schreibt man auch Verben groß
 * („Toaste Brot dazu“).
 * @param {string} teil
 * @param {function(string): boolean} [erlaubt] - weitere erlaubte Wörter
 * @return {boolean}
 */
function nurHarmlos(teil, erlaubt = () => false) {
  return teil.split(/\s+/).filter(Boolean)
      .every((wort, index) => istHarmlos(wort) || erlaubt(wort) || (index > 0 && istNamenwort(wort)));
}

/**
 * @param {string} text - Text eines Rezeptschritts
 * @return {boolean} true nur bei einem einzelnen Satz, der sicher keine Arbeit nennt; im Zweifel false
 */
function ohneEigeneArbeit(text) {
  const satz = String(text).trim().replace(/[.!]+$/, '');
  if (SCHLUSSFORMEL.test(satz)) return true;
  if (satz.length > MAX_ZEICHEN || /[.!?;:()\d\n]/.test(satz)) return false;

  // „Teig und Füllung lassen sich prima am Vortag vorbereiten“
  const hinweis = satz.match(HINWEIS);
  if (hinweis) return hinweis[1].split(/\s+/).every((wort) => istHarmlos(wort) || istNamenwort(wort));

  // „Fertig ist der Auflauf – lecker und goldbraun“
  const fertig = satz.match(/^Fertig (?:ist|sind) (.+)$/);
  if (fertig) return fertig[1].split(/,|\s[–—-]\s/).every((teil) => nurHarmlos(teil));

  // „Serviere den Auflauf mit Salat“, „Direkt heiß servieren“
  return satz.split(/\s+/).some(istServieren) && nurHarmlos(satz, istServieren);
}

module.exports = {ohneEigeneArbeit};
