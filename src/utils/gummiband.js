/**
 * Gummiband am Anfang und Ende der Seite wie in iOS (Rückmeldung 17.12.2026): Die Seite lässt sich ein Stück
 * über den Inhalt hinaus ziehen, immer schwerer, und federt beim Loslassen zurück. Hier nur die Rechnung, ohne
 * DOM; das Verhalten steht in `components/Gummiband.js`, der Scrollbalken staucht sich mit dem Versatz
 * (`scrollbalkenGeometrie.js`).
 *
 * Versatz mit Vorzeichen: positiv = Inhalt nach unten gezogen (über den Anfang hinaus), negativ = nach oben
 * geschoben (über das Ende hinaus). In Pixeln, wie `top` am Inhalt.
 */

// Widerstand wie UIScrollView: anfangs folgt der Inhalt dem Finger etwa zur Hälfte, nie weiter als die Sichthöhe
export const GUMMI_KONSTANTE = 0.55;

// Feder zurück: kritisch gedämpft (schwingt nicht über die Kante zurück), Antwort 0,4 s wie Apples Standard
export const FEDER_ANTWORT_S = 0.4;
export const FEDER_OMEGA = (2 * Math.PI) / FEDER_ANTWORT_S;

// Schwung, der an der Kante ankommt (px/s): darunter federt nichts nach, darüber nicht stärker
export const SCHWUNG_MIN = 250;
export const SCHWUNG_MAX = 4000;

/** Wie weit der Inhalt folgt, wenn der Finger `weg` Pixel über die Kante zieht (Sichthöhe `dimension`). */
export function gummiband(weg, dimension, konstante = GUMMI_KONSTANTE) {
  if (!(weg > 0) || !(dimension > 0)) return 0;
  return (weg * dimension * konstante) / (dimension + konstante * weg);
}

/** Umkehrung: welcher Fingerweg einen Versatz ergibt (zum Weiterziehen einer laufenden Feder). */
export function gummibandWeg(versatz, dimension, konstante = GUMMI_KONSTANTE) {
  if (!(versatz > 0) || !(dimension > 0)) return 0;
  const v = Math.min(versatz, dimension * 0.99);
  return (v * dimension) / (konstante * (dimension - v));
}

/** Versatz mit Vorzeichen aus einem Fingerweg mit Vorzeichen. */
export function versatzFuerWeg(weg, dimension) {
  return Math.sign(weg) * gummiband(Math.abs(weg), dimension);
}

/** Fingerweg mit Vorzeichen für einen Versatz mit Vorzeichen. */
export function wegFuerVersatz(versatz, dimension) {
  return Math.sign(versatz) * gummibandWeg(Math.abs(versatz), dimension);
}

/**
 * Kritisch gedämpfte Feder zur Ruhelage 0: Lage und Geschwindigkeit nach `t` Sekunden, ausgehend von Lage `x0`
 * und Geschwindigkeit `v0` (px/s). Mit `x0 = 0` und Schwung schießt sie einmal über und kommt zurück – so
 * federt ein Wisch an der Kante nach.
 */
export function feder(x0, v0, t, omega = FEDER_OMEGA) {
  const abfall = Math.exp(-omega * t);
  const b = v0 + omega * x0;
  return {
    x: (x0 + b * t) * abfall,
    v: (v0 - omega * b * t) * abfall,
  };
}

/** Geschwindigkeit (pro Sekunde) aus Proben `{ t, wert }` (t in ms) der letzten `fensterMs`. */
export function geschwindigkeit(proben, fensterMs = 100) {
  if (!proben || proben.length < 2) return 0;
  const letzte = proben[proben.length - 1];
  let erste = null;
  for (let i = proben.length - 2; i >= 0; i -= 1) {
    if (letzte.t - proben[i].t > fensterMs) break;
    erste = proben[i];
  }
  if (!erste || letzte.t <= erste.t) return 0;
  return ((letzte.wert - erste.wert) / (letzte.t - erste.t)) * 1000;
}

// Geteilter Stand: der Scrollbalken liest den Versatz, um sich zu stauchen
export const GUMMIBAND_EREIGNIS = 'gummiband';
let aktuellerVersatz = 0;

export function gummibandVersatz() {
  return aktuellerVersatz;
}

export function setzeGummibandVersatz(versatz) {
  aktuellerVersatz = versatz;
}
