/**
 * Diagnose zum Ablaufprofil für Admins (AblaufEinblick in „Ablauf prüfen“, Abendplaner Paket 6,
 * Tracker docs/vorhaben/abendplaner.md): Warum wurde eine Schätzung verworfen, und die Daten für die
 * Abnahme (PR 4: gegengelesene Profile als feste Tests) als eine Zeile JSON.
 */
import { geltenderTeil, hatFehlversuch } from './hash';

/**
 * Stand des Dokuments für den aktuellen Rezeptinhalt.
 * @param {object|null} dokument - Daten aus ablaufprofile/{recipeId}
 * @param {string} inputHash - des aktuellen Rezepts
 * @returns {{teil: ('autor'|'ki'|null), fehlversuchAktuell: boolean, kiAktuell: boolean, autorAktuell: boolean}}
 */
export function einblickStand(dokument, inputHash) {
  const passt = (teil) => Boolean(teil) && teil.inputHash === inputHash;
  return {
    teil: geltenderTeil(dokument, inputHash),
    fehlversuchAktuell: hatFehlversuch(dokument, inputHash),
    kiAktuell: passt(dokument?.ki),
    autorAktuell: passt(dokument?.autor),
  };
}

/**
 * Alles, was für einen festen Test gebraucht wird: das Rezept, wie die Function es liest, dazu
 * Schätzung, Bestätigung und letzter Fehlversuch.
 * @param {object} rezept
 * @param {object|null} dokument
 * @param {string} inputHash
 * @returns {object}
 */
export function abnahmeDaten(rezept, dokument, inputHash) {
  return {
    art: 'ablaufprofil-abnahme',
    rezeptId: rezept?.id ?? null,
    titel: rezept?.title ?? '',
    portionen: rezept?.portionen ?? null,
    kochdauer: rezept?.kochdauer ?? null,
    ingredients: Array.isArray(rezept?.ingredients) ? rezept.ingredients : [],
    steps: Array.isArray(rezept?.steps) ? rezept.steps : [],
    inputHash,
    teil: geltenderTeil(dokument, inputHash),
    ki: dokument?.ki ?? null,
    autor: dokument?.autor ?? null,
    fehlversuch: dokument?.fehlversuch ?? null,
  };
}

/**
 * @param {object} rezept
 * @param {object|null} dokument
 * @param {string} inputHash
 * @returns {string} eine Zeile JSON
 */
export function abnahmeText(rezept, dokument, inputHash) {
  return JSON.stringify(abnahmeDaten(rezept, dokument, inputHash));
}
