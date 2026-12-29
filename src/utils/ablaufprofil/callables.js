/**
 * Aufrufe der Cloud Functions zum Ablaufprofil (functions/handlers/ablaufprofil.js, Paket 6,
 * Tracker docs/vorhaben/abendplaner.md). Nur auf ausdrücklichen Wunsch: „Ablauf schätzen“ und
 * „Ablauf bestätigen“ in „Ablauf prüfen“ am Rezept, „Ablaufprofile nachtragen“ für Admins in
 * Einstellungen › KI. Das Anzeigen löst nie einen KI-Aufruf aus.
 */
import { httpsCallable } from 'firebase/functions';
import { functions } from '../../firebase';

// Die Function darf 300 s laufen (20 Rezepte, je höchstens 60 s, vier gleichzeitig). Der Standard
// des Callable-SDK (70 s) bräche sonst ab, während die Function noch erfolgreich schreibt.
const SCHAETZEN_TIMEOUT_MS = 310000;
// backfillAblaufprofile darf 540 s laufen.
const NACHTRAGEN_TIMEOUT_MS = 550000;

/**
 * @param {string[]} recipeIds - 1 bis 20 Rezept-IDs
 * @param {{fehlversucheWiederholen?: boolean, neuSchaetzen?: boolean}} [optionen] - nur für Admins (Diagnose):
 *   auch einen Inhalt schätzen, dessen letzte Antwort verworfen wurde, oder eine geltende Schätzung samt
 *   Bestätigung ersetzen; die Function lehnt beides für andere Rollen ab
 * @returns {Promise<{profile: Object, uebersprungen: string[], fehlgeschlagen: string[], fehlerGruende: Object}>}
 */
export async function schaetzeAblaufprofile(recipeIds, { fehlversucheWiederholen = false, neuSchaetzen = false } = {}) {
  const callable = httpsCallable(functions, 'generateAblaufprofile', { timeout: SCHAETZEN_TIMEOUT_MS });
  const ergebnis = await callable({
    recipeIds,
    ...(fehlversucheWiederholen ? { fehlversucheWiederholen: true } : {}),
    ...(neuSchaetzen ? { neuSchaetzen: true } : {}),
  });
  return ergebnis?.data || { profile: {}, uebersprungen: [], fehlgeschlagen: [], fehlerGruende: {} };
}

/**
 * Bestätigt den Ablauf eines Rezepts (nur Autor und Admin). Ändert nur Minuten; `inputHash` ist der
 * Stand des Rezepts, den die Person gesehen hat.
 * @param {{recipeId: string, inputHash: string, minuten: Object<string, number>}} eingabe
 * @returns {Promise<{profil: Object|null}>} profil mit teil 'autor'
 */
export async function bestaetigeAblaufprofil({ recipeId, inputHash, minuten }) {
  const callable = httpsCallable(functions, 'bestaetigeAblaufprofil');
  const ergebnis = await callable({ recipeId, inputHash, minuten });
  return ergebnis?.data || { profil: null };
}

/**
 * Merkt sich die Dauer einzelner Abschnitte, ohne den Ablauf zu bestätigen: Der Rest ist danach so sicher oder unsicher wie zuvor.
 * @param {{recipeId: string, inputHash: string, minuten: Object<string, number>}} eingabe - wie bei bestaetigeAblaufprofil
 * @returns {Promise<{profil: Object|null}>} profil mit dem Teil, der schon galt
 */
export async function merkeAblaufMinuten({ recipeId, inputHash, minuten }) {
  const callable = httpsCallable(functions, 'bestaetigeAblaufprofil');
  const ergebnis = await callable({ recipeId, inputHash, minuten, nurMerken: true });
  return ergebnis?.data || { profil: null };
}

/**
 * Ergänzt vorhandene Abläufe um fehlende Handarbeit, Betreuung, Schneiden und Wartestufen (nur admin, Diagnose in „Ablauf prüfen“).
 * Minuten und Bestätigung bleiben. Immer nur für ausdrücklich genannte Rezepte, nie für den ganzen Bestand. Der Name der Function
 * stammt aus der Zeit, als es nur die Stufen waren.
 * @param {string[]} recipeIds - 1 bis 20 Rezept-IDs
 * @returns {Promise<{profile: Object, fehlerGruende: Object, verworfen: Object<string, {fehler: string, detail: (Array|null)}>}>}
 */
export async function ergaenzeAblaufStufen(recipeIds) {
  // Die Function darf 330 s laufen (20 Rezepte, vier gleichzeitig).
  const callable = httpsCallable(functions, 'ergaenzeAblaufStufen', { timeout: 340000 });
  const ergebnis = await callable({ recipeIds });
  return ergebnis?.data || { profile: {}, fehlerGruende: {}, verworfen: {} };
}

/** Rezepte je Seite beim Nachtragen (die Function erlaubt 1 bis 20). */
export const NACHTRAGEN_ANZAHL = 12;

const nachtragen = async (eingabe) => {
  const callable = httpsCallable(functions, 'backfillAblaufprofile', { timeout: NACHTRAGEN_TIMEOUT_MS });
  const ergebnis = await callable(eingabe);
  return ergebnis?.data || null;
};

/**
 * Was „Ablaufprofile nachtragen“ tun würde und was es kostet, ohne die KI zu fragen (nur admin).
 * @returns {Promise<{stand: number, gesamt: number, faelle: Object<string, number>, ruht: Object<string, number>, dollar: number,
 *   minuten: number, ansehen: Array<{id: string, titel: string, neueAbschnitte: number}>}|null>} siehe backfillAblaufprofile
 */
export const ladeAblaufVorschau = () => nachtragen({ vorschau: true });

/**
 * Bringt die nächste Seite des Rezeptbestands ab `cursor` (null = von vorn) auf den aktuellen Stand der Anweisung (nur admin).
 * @param {{cursor: string|null, stand: number}} eingabe - `stand` aus der Vorschau: Ohne sie startet die Function keinen Lauf
 * @returns {Promise<Object|null>} Seite wie trageWeinprofileNach
 */
export const trageAblaufprofileNach = ({ cursor, stand }) => nachtragen({ cursor, stand, anzahl: NACHTRAGEN_ANZAHL });
