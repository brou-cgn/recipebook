/**
 * Hält Eingaben aus einem Formular auf diesem Gerät fest, bis sie gespeichert sind (Tech-Check P73): iOS räumt eine App im Hintergrund weg,
 * ohne es ihr zu sagen. Es gibt einen Platz, dort steht das Formular, in dem zuletzt jemand geschrieben hat.
 */
const SCHLUESSEL = 'ungespeicherteEingaben';
const HOECHSTENS_MS = 24 * 60 * 60 * 1000;
const PAUSE_MS = 400; // geschrieben wird erst, wenn jemand beim Tippen innehält
const VERSUCHE = 2;
const SPERRE_WARTET_MS = 2000;

// Mehrere Tabs teilen sich den Platz. Solange in dieser Seite etwas Ungespeichertes steht, hält sie eine Sperre mit ihrem Namen (Web Locks):
// Daran erkennt eine andere, dass die Eingaben noch jemandem gehören. Lebt die Seite nicht mehr, ist die Sperre frei.
const SEITE = `${SCHLUESSEL}-${Math.random().toString(36).slice(2)}`;
let gibFrei = null;
function halteSperre() {
  if (gibFrei) return;
  const ende = new Promise((fertig) => { gibFrei = fertig; });
  navigator.locks?.request(SEITE, () => ende);
}
async function istVerwaist(seite) {
  if (!navigator.locks) return true;
  try {
    // Nach einem Neuladen gibt der Browser die Sperre der alten Seite manchmal erst einen Moment später her
    return await navigator.locks.request(seite, { signal: AbortSignal.timeout(SPERRE_WARTET_MS) }, () => true);
  } catch {
    return false;
  }
}

function lies() {
  try {
    return JSON.parse(localStorage.getItem(SCHLUESSEL));
  } catch {
    return null; // Speicher gesperrt oder unlesbar
  }
}
function schreibe(eintrag) {
  try {
    localStorage.setItem(SCHLUESSEL, JSON.stringify(eintrag));
  } catch {
    // Speicher gesperrt oder voll: Dann überstehen die Eingaben keinen Neustart
  }
}
function leere() {
  try {
    localStorage.removeItem(SCHLUESSEL);
  } catch {
    // Speicher gesperrt, dann steht auch nichts darin
  }
}

let wartend = null; // { uhr, eintrag }: noch nicht geschrieben
function schreibeWartendes() {
  if (!wartend) return;
  const { uhr, eintrag } = wartend;
  clearTimeout(uhr);
  wartend = null;
  schreibe({ ...eintrag, seite: SEITE, zeit: Date.now() });
}
// Im Hintergrund räumt iOS die App weg, die Pause wartet es nicht ab
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') schreibeWartendes();
});

/** @param {{userId: string}} eintrag - samt allem, was nötig ist, um das Formular wieder zu öffnen */
export function merkeEingaben(eintrag) {
  clearTimeout(wartend?.uhr);
  wartend = { eintrag, uhr: setTimeout(schreibeWartendes, PAUSE_MS) };
  halteSperre();
}

/** Gespeichert oder verworfen. Was ein anderer Tab gemerkt hat, bleibt stehen, außer beim Abmelden (`auchFremde`) */
export function vergissEingaben({ auchFremde = false } = {}) {
  clearTimeout(wartend?.uhr);
  wartend = null;
  if (auchFremde || lies()?.seite === SEITE) leere();
  gibFrei?.();
  gibFrei = null;
}

/** @returns {Promise<object|null>} was vor einem Neustart in einem Formular stand, wenn es niemandem mehr gehört */
export async function findeEingaben(userId) {
  const eintrag = lies();
  if (!eintrag || eintrag.seite === SEITE) return null;
  if (eintrag.userId !== userId || Date.now() - eintrag.zeit > HOECHSTENS_MS || eintrag.versuche >= VERSUCHE) {
    leere();
    return null;
  }
  return await istVerwaist(eintrag.seite) ? eintrag : null;
}

/**
 * Kurz bevor sein Formular wieder aufgeht: Ab jetzt gehört der Eintrag dieser Seite, bis das Formular ihn erneuert oder vergisst. Kommt es nicht
 * so weit, weil die App dabei abstürzt, versucht es der nächste Start, der dritte nicht mehr.
 */
export function uebernimmEingaben(eintrag) {
  halteSperre();
  schreibe({ ...eintrag, seite: SEITE, versuche: (eintrag.versuche ?? 0) + 1 });
}
