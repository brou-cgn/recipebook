/**
 * Was dieses Gerät von den gepflegten Icons schon kennt: im Speicher und im localStorage, dort mit dem
 * Stand des Pakets, aus dem sie kommen. Gelesen und gepflegt werden sie in buttonIconsFirestore.js.
 *
 * Eigene Datei ohne Firestore und ohne Promise: Jede Ansicht zeichnet damit schon ihren ersten Render mit
 * den gepflegten Icons, statt kurz die Standard-Symbole zu zeigen (hooks/useButtonIcons.js, Tech-Check P13).
 */
import { DEFAULT_BUTTON_ICONS } from './buttonIconDefaults';

const CACHE_KEY = 'buttonIconsCache';

// undefined: noch nicht im localStorage nachgesehen, null: dort liegt nichts
let gemerkt;

function leseLocalStorage() {
  try {
    const gespeichert = JSON.parse(localStorage.getItem(CACHE_KEY));
    // Frühere Fassungen speicherten die Icons ohne Hülle; das Paket ersetzt sie
    return gespeichert?.icons && gespeichert.stand ? gespeichert : null;
  } catch {
    return null;
  }
}

function leereLocalStorage() {
  try {
    localStorage.removeItem(CACHE_KEY);
  } catch {
    // Ohne localStorage gibt es dort nichts zu verwerfen
  }
}

/** Merkt Icons nur für diese Sitzung, etwa eines, das gerade gespeichert wird. */
export function setzeIcons(gepflegt, stand) {
  gemerkt = { gepflegt, stand, icons: { ...DEFAULT_BUTTON_ICONS, ...gepflegt } };
}

/**
 * Merkt Icons auch über das Neuladen hinaus.
 * @param {Object<string, string>} gepflegt - nur gepflegte Icons: Neue Standards sollen sofort gelten
 * @param {number|null} stand - Stand des Pakets; ohne ihn ließe sich beim nächsten Start nicht sagen, ob
 *   die Icons noch gelten, dann bleiben sie nur im Speicher
 */
export function merkeIcons(gepflegt, stand) {
  setzeIcons(gepflegt, stand);
  if (!stand) return;
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ icons: gepflegt, stand }));
  } catch {
    // Voller Speicher: Der alte Stand darf nicht liegen bleiben
    leereLocalStorage();
  }
}

/**
 * Die zuletzt gemerkten Icons, ob sie noch gelten oder nicht. Dasselbe Objekt, solange sich nichts ändert.
 * @returns {{gepflegt: Object<string, string>, stand: number|null, icons: Object<string, string>}|null}
 *   `icons` sind die gepflegten, ergänzt um die Standards
 */
export function gemerkteIcons() {
  if (gemerkt === undefined) {
    gemerkt = null;
    const gespeichert = leseLocalStorage();
    if (gespeichert) setzeIcons(gespeichert.icons, gespeichert.stand);
  }
  return gemerkt;
}

/** Verwirft alles, im Speicher und im localStorage. */
export function vergissIcons() {
  gemerkt = undefined;
  leereLocalStorage();
}
