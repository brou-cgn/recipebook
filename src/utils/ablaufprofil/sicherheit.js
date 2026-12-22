/**
 * Grenzen der ungekühlten Wartezeit im Client (Quellen und Begründung: SICHERHEIT und sicherheitsGrenzen in
 * functions/shared/ablaufprofil.js; konsistenz.test.js prüft die Gleichheit). Die Cloud Function senkt
 * `wartetHoechstens` schon beim Schätzen darauf. Der Planer braucht die Grenze noch einmal: Er darf eine
 * Wartezeit um wenige Minuten überziehen, wenn es nur um Geschmack geht, nie über diese Grenze.
 */
import { HEISSE_GERAETE } from './schema';

export const SICHERHEIT = {
  ROHES_EI: 0,
  UNGEKUEHLT: 120,
};

/**
 * @param {Array<{id: string, geraet: string, nach: string[], empfindlich?: string[]}>} abschnitte
 * @returns {Object<string, (number|null)>} Minuten je id, null ohne Grenze (Kühlschrank oder nichts Empfindliches)
 */
export function sicherheitsGrenzen(abschnitte) {
  const nachId = new Map(abschnitte.map((abschnitt) => [abschnitt.id, abschnitt]));
  const erhitzt = new Map();
  const istErhitzt = (abschnitt) => {
    if (erhitzt.has(abschnitt.id)) return erhitzt.get(abschnitt.id);
    erhitzt.set(abschnitt.id, false); // Schutz vor Schleifen
    let wert = false;
    if (HEISSE_GERAETE.includes(abschnitt.geraet)) {
      wert = true;
    } else if (abschnitt.geraet !== 'kuehlschrank') {
      wert = (abschnitt.nach || []).some((id) => nachId.has(id) && istErhitzt(nachId.get(id)));
    }
    erhitzt.set(abschnitt.id, wert);
    return wert;
  };
  const grenzen = {};
  for (const abschnitt of abschnitte) {
    const gruppen = Array.isArray(abschnitt.empfindlich) ? abschnitt.empfindlich : [];
    let grenze = null;
    if (abschnitt.geraet !== 'kuehlschrank') {
      if (gruppen.includes('ei')) grenze = SICHERHEIT.ROHES_EI;
      else if (gruppen.length > 0 || istErhitzt(abschnitt)) grenze = SICHERHEIT.UNGEKUEHLT;
    }
    grenzen[abschnitt.id] = grenze;
  }
  return grenzen;
}
