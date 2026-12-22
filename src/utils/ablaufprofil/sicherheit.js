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

// Geräucherter Fisch und Sardellen (`raeucherfisch`) fehlen mit Absicht: gekühlt ja, aber keine Frist für roh Gegessenes.
const ROH_GEFAEHRLICH = ['gefluegel', 'hackfleisch', 'fisch', 'fleisch', 'ei'];

/**
 * Was Rohes steckt im Ergebnis eines Abschnitts? (Gleichlauf mit der Cloud Function: konsistenz.test.js) `ei` steht im Profil nur für rohes oder kaum gestocktes Ei; Fleisch,
 * Hack, Geflügel und Fisch gelten als roh, bis ein Abschnitt, der sie nennt oder verarbeitet, auf ein heißes Gerät kommt.
 * @param {Array<{id: string, geraet: string, nach: string[], empfindlich?: string[]}>} abschnitte - auch aus mehreren
 *   Rezepten, wenn `nach` über Verweise reicht
 * @returns {Object<string, string[]>} Gruppen je id
 */
export function roheGruppen(abschnitte) {
  const nachId = new Map(abschnitte.map((abschnitt) => [abschnitt.id, abschnitt]));
  const fertig = new Map();
  const stand = (abschnitt) => {
    if (fertig.has(abschnitt.id)) return fertig.get(abschnitt.id);
    fertig.set(abschnitt.id, { roh: new Set(), gegart: new Set() }); // Schutz vor Schleifen
    const vorher = (abschnitt.nach || []).filter((id) => nachId.has(id)).map((id) => stand(nachId.get(id)));
    const roh = new Set(vorher.flatMap((x) => [...x.roh]));
    const gegart = new Set(vorher.flatMap((x) => [...x.gegart]));
    const eigene = (abschnitt.empfindlich || []).filter((gruppe) => ROH_GEFAEHRLICH.includes(gruppe));
    if (HEISSE_GERAETE.includes(abschnitt.geraet)) {
      for (const gruppe of [...roh, ...eigene]) gegart.add(gruppe);
      roh.clear();
    }
    for (const gruppe of eigene) if (gruppe === 'ei' || !gegart.has(gruppe)) roh.add(gruppe);
    const ergebnis = { roh, gegart };
    fertig.set(abschnitt.id, ergebnis);
    return ergebnis;
  };
  return Object.fromEntries(abschnitte.map((abschnitt) => [abschnitt.id, [...stand(abschnitt).roh]]));
}

/**
 * Steckt im Ergebnis eines Abschnitts etwas Rohes, das auch im Kühlschrank nicht lange hält? Nur für den Planer:
 * Vorgekochtes darf länger vorher fertig sein.
 * @returns {Object<string, boolean>} je id
 */
export function rohIstDrin(abschnitte) {
  return Object.fromEntries(Object.entries(roheGruppen(abschnitte)).map(([id, gruppen]) => [id, gruppen.length > 0]));
}
