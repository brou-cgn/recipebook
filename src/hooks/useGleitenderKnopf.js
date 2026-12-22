import { useLayoutEffect, useRef } from 'react';
import { bewegungReduziert } from '../components/bottomNavMorph';

/**
 * Gleitender Knopf einer Segment-Auswahl (AuswahlGruppe mit `gleitend`): Beim Wechsel streckt sich der Knopf
 * waagerecht in Laufrichtung, ist kurz vor dem Ende wieder in seiner Form und gleitet das letzte Stück so ans Ziel.
 *
 * Die Ruhelage steht allein im CSS (AuswahlGruppe.css). Hier entsteht nur der Weg dorthin: Ohne Web Animations,
 * bei „Bewegung reduzieren“ oder nach einem Abbruch steht der Knopf deshalb sofort richtig.
 */

export const DAUER_MS = 380;
// Ab diesem Anteil der Zeit hat der Knopf wieder seine Form; bis zum Ziel fehlen dann noch rund 5 % des Wegs.
export const FORM_ZURUECK = 0.8;
// Größte Streckung als Anteil der Segmentbreite. Bei zwei Segmenten Weg nicht mehr, sonst sähen zwei gewählt aus.
export const STRECKUNG = 0.4;
const SCHRITTE = 30;

// Weg der Mitte: läuft weich an, bremst länger als sie beschleunigt, schwingt nicht über
const wegAnteil = (t) => 1 - (1 - t) ** 2.5 * (1 + 2.5 * t);
const streckAnteil = (t) => (t >= FORM_ZURUECK ? 0 : Math.sin((Math.PI * t) / FORM_ZURUECK) ** 2);
// Lage in der Spur, auf Bruchteile genau (offsetLeft rundet, der Knopf ruckte dann am Ziel)
const lageVon = (segment) => {
  const rect = segment.getBoundingClientRect();
  return { left: rect.left - segment.parentElement.getBoundingClientRect().left, width: rect.width };
};
const px = (wert) => `${Math.round(wert * 100) / 100}px`;

/**
 * Stützstellen des Wegs von einer Lage zur anderen. Beide Kanten laufen nur vorwärts und nie über das Ziel oder den
 * Anfang hinaus, der Knopf bleibt also immer in der Spur. Höhe und Ecken ändern sich nicht.
 * @param {{left: number, width: number}} von
 * @param {{left: number, width: number}} nach
 */
export function knopfWeg(von, nach) {
  const wegLinks = Math.abs(nach.left - von.left);
  const wegRechts = Math.abs(nach.left + nach.width - von.left - von.width);
  const streckung = STRECKUNG * Math.min(wegLinks, wegRechts, nach.width);
  return Array.from({ length: SCHRITTE + 1 }, (_, i) => {
    const t = i / SCHRITTE;
    const weg = wegAnteil(t);
    const mehr = streckung * streckAnteil(t);
    return {
      offset: t,
      left: px(von.left + (nach.left - von.left) * weg - mehr / 2),
      width: px(von.width + (nach.width - von.width) * weg + mehr),
    };
  });
}

/**
 * @param {number} index - gewähltes Segment, -1 ohne Auswahl
 * @param {{current: HTMLElement[]}} segmente - die Segmente in ihrer Reihenfolge
 * @returns {{current: HTMLElement|null}} Ref für den Knopf
 */
export default function useGleitenderKnopf(index, segmente) {
  const knopfRef = useRef(null);
  const vorherRef = useRef(index);
  const laufRef = useRef(null);

  useLayoutEffect(() => {
    const vorher = segmente.current[vorherRef.current];
    const ziel = segmente.current[index];
    const gewechselt = vorherRef.current !== index;
    vorherRef.current = index;
    const knopf = knopfRef.current;
    if (!gewechselt || !knopf || !vorher || !ziel) return;

    // Noch unterwegs: von der gerade sichtbaren Lage aus weiter statt vom letzten Ziel
    const lauf = laufRef.current;
    let von = lageVon(vorher);
    if (lauf?.playState === 'running') {
      const stil = window.getComputedStyle(knopf);
      von = { left: parseFloat(stil.left), width: parseFloat(stil.width) };
    }
    lauf?.cancel();
    laufRef.current = null;
    if (typeof knopf.animate !== 'function' || bewegungReduziert()) return;
    laufRef.current = knopf.animate(
      knopfWeg(von, lageVon(ziel)),
      { duration: DAUER_MS, easing: 'linear' },
    );
  }, [index, segmente]);

  return knopfRef;
}
