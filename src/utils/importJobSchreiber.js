/**
 * Ist das Dokument noch ein unfertiger Import, in den ein Import-Job schreiben darf?
 * (Tech-Check F26)
 * Reine Funktion, ohne Firebase, damit sie auch in Tests echt läuft.
 *
 * - Bestätigte Rezepte (isTemp fehlt) und gelöschte Jobs (kein Dokument) nie.
 * - nurLaufend (Standard): Zusätzlich muss importStatus gesetzt sein, der Job läuft
 *   also noch oder ist gescheitert. Gilt für Start, Lebenszeichen, Fortschritt,
 *   Neustart und Fehler: Hat der Server das Ergebnis schon geschrieben
 *   (finalizeImportJob löscht importStatus), macht ein später Fehler im Browser
 *   das fertige Ergebnis nicht wieder zum gescheiterten Job.
 * - nurLaufend: false nur für das Ergebnis aus dem Browser. Es darf ein
 *   Server-Ergebnis überschreiben, solange das Rezept nicht bestätigt ist: Der
 *   Browser ergänzt es (bei Web-Importen den Link in sourceUrl, den der Server
 *   nicht schreibt).
 * @param {Object|null} daten - Dokumentdaten, null wenn es das Dokument nicht gibt
 * @param {{nurLaufend?: boolean}} [optionen]
 * @returns {boolean}
 */
export const istOffenerImport = (daten, { nurLaufend = true } = {}) => (
  Boolean(daten) && daten.isTemp === true && (!nurLaufend || Boolean(daten.importStatus))
);

/**
 * Reihenfolge und Rückstau der Schreibvorgänge eines Import-Jobs
 * (RecipeImportQueueContext, Tech-Check F26).
 *
 * Jeder Schreibvorgang eines Jobs prüft in einer Transaktion, ob das Rezept noch
 * ein unfertiger Import ist (aktualisiereOffenenImport). Transaktionen laufen
 * nicht wie einfache Updates in einer festen Reihenfolge: Ohne Reihe könnte ein
 * Neustart ('queued') den anschließenden Start ('processing') überholen. Deshalb
 * läuft je Job immer nur ein Schreibvorgang, die übrigen warten.
 *
 * Fortschritt und Lebenszeichen kommen bis zu einmal je Sekunde, eine Transaktion
 * braucht zwei Umläufe zum Server. Damit sich bei langsamer Verbindung kein
 * Rückstau aufbaut, werden wartende Vorgänge mit derselben Bedingung
 * zusammengeführt (spätere Felder gewinnen). Das ergibt dasselbe Dokument wie
 * nacheinander geschrieben, weil Firestore-Updates feldweise wirken.
 *
 * @param {(jobId: string, patch: Object, optionen?: {nurLaufend?: boolean}) => Promise<boolean>} schreibe
 *   Der eigentliche Schreibvorgang, in der App aktualisiereOffenenImport
 * @returns {(jobId: string, patch: Object, optionen?: {nurLaufend?: boolean}) => Promise<boolean>}
 *   Liefert dasselbe wie schreibe für den (ggf. zusammengeführten) Vorgang
 */
export function erstelleJobSchreiber(schreibe) {
  const jobs = new Map();

  const naechster = (jobId) => {
    const zustand = jobs.get(jobId);
    const vorgang = zustand.wartend.shift();
    if (!vorgang) {
      jobs.delete(jobId);
      return;
    }
    Promise.resolve()
      .then(() => schreibe(jobId, vorgang.patch, vorgang.optionen))
      .then(vorgang.resolve, vorgang.reject)
      .then(() => naechster(jobId));
  };

  return (jobId, patch, optionen) => {
    const nurLaufend = optionen?.nurLaufend !== false;
    let zustand = jobs.get(jobId);
    if (!zustand) {
      zustand = { wartend: [] };
      jobs.set(jobId, zustand);
      zustand.wartend.push(neuerVorgang(patch, optionen, nurLaufend));
      const { promise } = zustand.wartend[0];
      naechster(jobId);
      return promise;
    }
    const letzter = zustand.wartend[zustand.wartend.length - 1];
    if (letzter && letzter.nurLaufend === nurLaufend) {
      letzter.patch = { ...letzter.patch, ...patch };
      return letzter.promise;
    }
    const vorgang = neuerVorgang(patch, optionen, nurLaufend);
    zustand.wartend.push(vorgang);
    return vorgang.promise;
  };
}

function neuerVorgang(patch, optionen, nurLaufend) {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { patch: { ...patch }, optionen, nurLaufend, promise, resolve, reject };
}
