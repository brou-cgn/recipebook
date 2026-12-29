/**
 * Schrittnummern, inputHash und geltender Teil des Ablaufprofils im Client. Alles muss Zeichen für
 * Zeichen der Cloud Function entsprechen (functions/shared/ablaufprofil.js); konsistenz.test.js
 * prüft das. Damit erkennt die App ein veraltetes Profil, ohne die Function zu fragen: Anzeigen
 * löst nie einen KI-Aufruf aus.
 */
import { SCHEMA_VERSION, STANDARD_PORTIONEN } from './schema';
import { sha256Hex } from '../sha256';

export const HASH_KENNUNG = 'ablaufprofil-v1';

const eintragText = (eintrag) => {
  if (typeof eintrag === 'string') return eintrag.trim();
  if (eintrag && typeof eintrag.text === 'string') return eintrag.text.trim();
  return '';
};

const istUeberschrift = (eintrag) => Boolean(eintrag) && typeof eintrag === 'object' && eintrag.type === 'heading';
const istSignatur = (eintrag) => Boolean(eintrag) && typeof eintrag === 'object' && eintrag.isAuthorSignature === true;

/**
 * Zubereitung als Folge von Überschriften und Schritten, ohne leere Einträge und ohne Signatur.
 * @param {Object} rezept
 * @returns {Array<{art: ('ueberschrift'|'schritt'), text: string, nr?: number}>}
 */
export function zubereitung(rezept) {
  const liste = Array.isArray(rezept?.steps) ? rezept.steps : [];
  let nr = 0;
  const ergebnis = [];
  for (const eintrag of liste) {
    const text = eintragText(eintrag);
    if (!text || istSignatur(eintrag)) continue;
    if (istUeberschrift(eintrag)) {
      ergebnis.push({ art: 'ueberschrift', text });
    } else {
      nr += 1;
      ergebnis.push({ art: 'schritt', text, nr });
    }
  }
  return ergebnis;
}

/**
 * Nummerierte Schritte, Überschriften zählen nicht mit (wie Schrittliste und Kochmodus).
 * @param {Object} rezept
 * @returns {Array<{nr: number, text: string}>}
 */
export function nummerierteSchritte(rezept) {
  return zubereitung(rezept).filter((eintrag) => eintrag.art === 'schritt').map(({ nr, text }) => ({ nr, text }));
}

/**
 * Portionen, für die das Profil gilt.
 * @param {Object} rezept
 * @returns {number}
 */
export function portionenBasis(rezept) {
  const portionen = Number(rezept?.portionen);
  return Number.isFinite(portionen) && portionen > 0 ? portionen : STANDARD_PORTIONEN;
}

/**
 * Eingabe des inputHash: Titel, Zutaten-Texte, Zubereitung mit Überschriften, Portionen.
 * @param {Object} rezept
 * @returns {string}
 */
export function ablaufHashEingabe(rezept) {
  return JSON.stringify([
    HASH_KENNUNG,
    typeof rezept?.title === 'string' ? rezept.title.trim() : '',
    (Array.isArray(rezept?.ingredients) ? rezept.ingredients : []).map(eintragText).filter(Boolean),
    zubereitung(rezept).map(({ art, text }) => [art === 'ueberschrift' ? 'h' : 's', text]),
    portionenBasis(rezept),
  ]);
}

/**
 * sha256 der Hash-Eingabe als Hex.
 * @param {Object} rezept
 * @param {{subtle?: SubtleCrypto}} [optionen] - für Tests austauschbar
 * @returns {Promise<string>}
 */
export async function ablaufInputHash(rezept, optionen = {}) {
  return sha256Hex(ablaufHashEingabe(rezept), optionen);
}

/**
 * Welcher Teil von ablaufprofile/{recipeId} gilt? Die Bestätigung des Autors vor der Schätzung,
 * jeweils nur, solange sie zum aktuellen Rezept passt. null: Das Rezept braucht eine Schätzung.
 * @param {*} dokument
 * @param {string} inputHash
 * @returns {('autor'|'ki'|null)}
 */
export function geltenderTeil(dokument, inputHash) {
  const passt = (teil) => Boolean(teil) && typeof teil === 'object' && teil.schemaVersion === SCHEMA_VERSION
    && teil.inputHash === inputHash && Array.isArray(teil.abschnitte) && teil.abschnitte.length > 0;
  if (passt(dokument?.autor)) return 'autor';
  if (passt(dokument?.ki)) return 'ki';
  return null;
}

/**
 * Steht im Profil eine verworfene Antwort zu genau diesem Rezeptinhalt (wie hatFehlversuch in functions/shared/ablaufprofil.js)? Daneben
 * kann ein Ablauf weiter gelten (geltenderTeil). Gilt keiner, schätzt generateAblaufprofile von selbst erst wieder, wenn sich das Rezept
 * oder die Anweisung ändert (functions/shared/ablaufStand.js).
 * @param {*} dokument
 * @param {string} inputHash
 * @returns {boolean}
 */
export function hatFehlversuch(dokument, inputHash) {
  const versuch = dokument?.fehlversuch;
  return Boolean(versuch) && typeof versuch === 'object' && versuch.schemaVersion === SCHEMA_VERSION
    && versuch.inputHash === inputHash;
}
