/**
 * Was der Planer an einem Ablaufprofil anders liest, als es gespeichert ist (Tracker docs/vorhaben/abendplaner.md, Paket 6).
 * „Ablauf prüfen“ zeigt weiter, was gespeichert ist.
 *
 * Ein Gerät einrichten („Grill einrichten“: Rost reinigen, ölen, Zonen einstellen) ist Handarbeit, aber nicht am Essen: Es
 * dauert für 16 Portionen so lange wie für 4 und lässt sich erledigen, lange bevor das Gerät heiß sein muss. Heiß wird es
 * erst, wo ein Abschnitt darauf gart, das Vorheizen plant der Planer selbst.
 */

const GRILL = '(?:(?:gas|kugel|(?:holz)?kohlen?|elektro|kontakt|keramik|tisch)-?)?grill(?:rost)?';
const GERAET = `(?:${GRILL}|rost|smoker|(?:back|pizza|holz|stein)?ofen)(?: für (?:[a-zäöüß/-]+ )+hitze)?`;
const EINRICHTEN = '(?:einrichten|vorbereiten|aufbauen|reinigen|säubern|putzen|(?:ein)?ölen|(?:ein)?fetten)';
const UND = '(?:,| und| &)';
/** Der ganze Kurztext nennt nur das Gerät: nicht „Grillgemüse vorbereiten“, nicht „Grill einrichten und Lachs salzen“. */
const NUR_GERAET = new RegExp(`^${GERAET}(?:${UND} ${GERAET})? ${EINRICHTEN}(?:${UND} (?:${GERAET} )?${EINRICHTEN})*$`, 'i');

/**
 * `nurGeraet` heißt für den Planer: Der Abschnitt wächst nicht mit den Portionen (minutenFuerPortionen), gehört ans Ende der
 * Vorarbeit (`geraetVorherMinuten`) und kommt nicht mit, wenn jemand das Gericht für den Vortag auswählt (kommtMitAufVortag).
 * @param {Array<object>} abschnitte - eines Ablaufprofils
 * @returns {Array<object>} dieselben Abschnitte; wer nur ein Gerät einrichtet, belegt es nicht und gilt als Vorarbeit
 */
export function fuerPlanung(abschnitte) {
  return abschnitte.map((abschnitt) => {
    const { haende, kurz, geraet, stufe, nach = [], rezepte = [], empfindlich = [] } = abschnitt;
    if (!haende || !NUR_GERAET.test(kurz?.de?.trim() ?? '')) return abschnitt;
    // Braucht kein anderer Abschnitt das Gerät, steckt in diesem mehr als das Einrichten.
    if (geraet !== 'keins' && !abschnitte.some((anderer) => anderer !== abschnitt && anderer.geraet === geraet)) return abschnitt;
    // Wartet Essen darauf, bleibt die Stufe: Sonst stünde es stundenlang, ohne dass der Plan „kalt stellen“ sagt.
    const ohneEssen = nach.length + rezepte.length + empfindlich.length === 0;
    return { ...abschnitt, nurGeraet: true, geraet: 'keins', grad: null, heizart: null, ...(stufe && ohneEssen ? { stufe: 'haltbar' } : {}) };
  });
}
