/**
 * Nummern der Zubereitungsschritte. Hat das Rezept mehr als eine Zwischenüberschrift, zählt jeder Abschnitt für sich:
 * 1.1, 1.2, 2.1 … Sonst läuft die Nummer über alle Schritte durch: 1, 2, 3.
 * Gilt für Rezeptansicht, Formular, Druck und die Verweise auf Rezeptschritte in „Ablauf prüfen“. Der Kochmodus zählt
 * weiter durch („Schritt 5 von 8“), dort ist die Zahl der Fortschritt.
 */

const istUeberschrift = (eintrag) => Boolean(eintrag) && typeof eintrag === 'object' && eintrag.type === 'heading';
// Eine leere Zwischenüberschrift (im Formular gerade angelegt) ist nicht zu sehen und wird nicht gespeichert
const hatText = (eintrag) => typeof eintrag.text === 'string' && eintrag.text.trim() !== '';

/**
 * Jede Zwischenüberschrift erhöht die erste Zahl um eins. Schritte vor der ersten Zwischenüberschrift sind Abschnitt 1.
 * @param {Array<string|{type?: string, text?: string}>} steps
 * @param {(eintrag: string|Object, index: number) => boolean} [ohneNummer] - Schritte, die nicht mitzählen (Signature-Satz)
 * @returns {Array<string|null>} je Eintrag „3“ bzw. „2.1“; null für Überschriften und Schritte ohne Nummer
 */
export function schrittNummern(steps, ohneNummer = () => false) {
  const liste = Array.isArray(steps) ? steps : [];
  const gegliedert = liste.filter((eintrag) => istUeberschrift(eintrag) && hatText(eintrag)).length > 1;
  let abschnitt = 0;
  let nr = 0;
  return liste.map((eintrag, index) => {
    if (istUeberschrift(eintrag)) {
      if (gegliedert && hatText(eintrag)) {
        abschnitt += 1;
        nr = 0;
      }
      return null;
    }
    if (ohneNummer(eintrag, index)) return null;
    if (abschnitt === 0) abschnitt = 1;
    nr += 1;
    return gegliedert ? `${abschnitt}.${nr}` : String(nr);
  });
}

/** Sind die Nummern gegliedert (1.1 statt 1)? Die Liste braucht dann mehr Platz links vom Text. */
export const istGegliedert = (nummern) => nummern.some((nummer) => nummer !== null && nummer.includes('.'));

/**
 * Attribute für das `<li>` eines Schritts in einer `<ol>`. Eine gegliederte Nummer kann `value` nicht, sie steht als Text im
 * Listenzeichen. Als `list-style-type`, nicht über `::marker { content }`: Das kennt Safari nicht.
 * @param {string|null} nummer - aus schrittNummern
 * @returns {{value?: number, style?: {listStyleType: string}}}
 */
export function schrittZeichen(nummer) {
  if (nummer === null) return {};
  return nummer.includes('.') ? { style: { listStyleType: `"${nummer}. "` } } : { value: Number(nummer) };
}
