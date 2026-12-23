/**
 * Haken in der Ansicht „Als Nächstes“ (Abendplaner, Tracker docs/vorhaben/abendplaner.md). Was erledigt ist, steht am Menü
 * neben dem Plan, nicht in ihm:
 *
 *   menus/{id}.ablaufHaken   { Kennung des Schritts (baueSchritte in planAnsicht.js): { am, fuer } }
 *     am     Zeitpunkt des Tippens in Millisekunden
 *     fuer   Datum des Menüs, für das abgehakt wurde. Bekommt das Menü ein neues Datum, ist wieder alles offen
 *
 * So überlebt ein Haken jedes neue Berechnen und jede Änderung im Kalender (beide ersetzen den ganzen Plan), und zwei Geräte
 * überschreiben sich nicht. Den Plan ändert ein Haken nicht: Was der Planer für getan hält, steht allein in vortag.js.
 */
const datumVon = (menuDate) => (menuDate || '').slice(0, 10);

/**
 * @param {object|undefined} ablaufHaken - `menus/{id}.ablaufHaken`
 * @param {string} menuDate
 * @returns {Set<string>} Kennungen der Schritte, die für dieses Datum abgehakt sind
 */
export const liesHaken = (ablaufHaken, menuDate) => new Set(Object.entries(ablaufHaken || {})
  .filter(([, haken]) => haken?.fuer === datumVon(menuDate))
  .map(([kennung]) => kennung));

/** Was für einen neuen Haken gespeichert wird (saveMenuAblaufHaken in src/utils/menuFirestore.js) */
export const neuerHaken = (menuDate, jetzt = new Date()) => ({ am: jetzt.getTime(), fuer: datumVon(menuDate) });
