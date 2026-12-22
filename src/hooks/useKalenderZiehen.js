import { useCallback, useEffect, useRef, useState } from 'react';

/** Mit Finger oder Stift erst nach kurzem Halten, sonst ließe sich der Kalender nicht mehr wischen */
export const HALTEN_MS = 230;
const FINGER_ZITTERT_PX = 9;
const MAUS_AB_PX = 4;
/** So nah am oberen oder unteren Rand blättert der Kalender mit */
const RAND_PX = 74;
const RASTER_MINUTEN = 5;
/** So nah am alten Platz rastet der Schritt dort wieder ein */
const FANG_PX = 5;
const GUMMI_PX = 60;

const klemme = (wert, von, bis) => Math.min(bis, Math.max(von, wert));
/** Über die Grenze hinaus wird es zäh, statt hart anzuhalten */
const gummi = (weit) => (weit * GUMMI_PX * 0.55) / (GUMMI_PX + 0.55 * Math.abs(weit));

/**
 * Schritte im Kalender ziehen (AblaufKalender.js): mit der Maus sofort, mit dem Finger nach kurzem Halten. Der Block hängt
 * 1:1 am Finger. Währenddessen ändert sich nur `transform` am Element selbst, ohne React; beim Loslassen steht dort wieder,
 * was React kennt, und der Kalender zeigt den Block an der neuen Stelle.
 *
 * @param {object} parameter
 * @param {React.RefObject} parameter.rolleRef - Bereich, der scrollt, mit der Fläche der Blöcke darin
 * @param {React.RefObject} parameter.uhrRef - Schild mit der Uhrzeit neben dem gezogenen Block
 * @param {function(number): number} parameter.oben - Uhrzeit in Pixel unter dem Anfang der Fläche
 * @param {function(number): number} parameter.minuteAn - Pixel in Uhrzeit
 * @param {{von: number, bis: number}} parameter.zeitraum - Minuten, die der Kalender zeigt
 * @param {number} parameter.kopfHoehe - was oben im Bereich klebt
 * @param {function(number): string} parameter.zeit - Uhrzeit für das Schild
 * @param {function(object): boolean} parameter.darfZiehen - fragt beim Anheben; sagt dem Nutzer selbst, warum es nicht geht
 * @param {function(object): Promise<?{ab: number, bis: number}>} parameter.frageSpielraum
 * @param {function(object, {von: number, person: number}): void} parameter.onAblegen
 * @param {function(object): void} parameter.onTippen
 * @returns {{gezogen: ?{id: string, spanne: ?object}, druecke: function, warZiehen: function(): boolean}}
 */
export default function useKalenderZiehen(parameter) {
  const { rolleRef, uhrRef } = parameter;
  const [gezogen, setGezogen] = useState(null);
  const werteRef = useRef(parameter);
  const druckRef = useRef(null); // Finger oder Maustaste ist unten, gezogen wird noch nicht
  const zugRef = useRef(null);
  const warZiehenRef = useRef(false);
  useEffect(() => { werteRef.current = parameter; });

  const male = useCallback(() => {
    const zug = zugRef.current;
    if (!zug) return;
    const { oben: stelle, minuteAn, zeitraum, kopfHoehe, zeit } = werteRef.current;
    const { el, eintrag, spanne, spaltenbreite } = zug;
    const rolle = rolleRef.current;
    // Blättert am Rand mit, aber erst, wenn der Finger dorthin zieht und nicht schon dort angefangen hat
    const rahmen = rolle.getBoundingClientRect();
    const oben = rahmen.top + kopfHoehe;
    const nachOben = Math.min(RAND_PX, zug.y0 - oben - 10) - Math.max(0, zug.y - oben);
    const nachUnten = Math.min(RAND_PX, rahmen.bottom - zug.y0 - 10) - Math.max(0, rahmen.bottom - zug.y);
    if (nachOben > 0) rolle.scrollTop -= Math.ceil(nachOben / 5);
    else if (nachUnten > 0) rolle.scrollTop += Math.ceil(nachUnten / 5);

    const vorlauf = eintrag.von - eintrag.ab; // Vorheizen steht im Block vor dem Beginn
    const ab = Math.max(zeitraum.von + vorlauf, spanne?.ab ?? -Infinity);
    const bis = Math.min(zeitraum.bis - (eintrag.bis - eintrag.von), spanne?.bis ?? Infinity);
    const ort = (minuten) => stelle(minuten - vorlauf);
    let y = zug.oben + zug.y - zug.y0 + rolle.scrollTop - zug.scroll;
    if (y < ort(ab)) y = ort(ab) + gummi(y - ort(ab));
    else if (y > ort(bis)) y = ort(bis) + gummi(y - ort(bis));
    const genau = minuteAn(y) + vorlauf;
    const raster = bis - ab < 2 * RASTER_MINUTEN ? 1 : RASTER_MINUTEN;
    zug.von = Math.abs(y - ort(eintrag.von)) < FANG_PX ? eintrag.von : klemme(Math.round(genau / raster) * raster, Math.ceil(ab), Math.floor(bis));

    let x = zug.links;
    if (spaltenbreite > 0) {
      x = klemme(zug.links + zug.x - zug.x0, 0, spaltenbreite);
      zug.person = x > spaltenbreite / 2 ? 1 : 0;
    }
    el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    const text = zeit(zug.von);
    if (zug.zeitImBlock) zug.zeitImBlock.textContent = text;
    if (uhrRef.current) {
      uhrRef.current.textContent = text;
      uhrRef.current.style.transform = `translateY(${y + stelle(eintrag.von) - stelle(eintrag.ab) - 1}px)`;
    }
    zug.bild = requestAnimationFrame(male);
  }, [rolleRef, uhrRef]);

  const hebe = useCallback((druck) => {
    druckRef.current = null;
    const { eintrag, el, person, pointerId, wechselbar, luecke } = druck;
    const { oben, darfZiehen, frageSpielraum } = werteRef.current;
    warZiehenRef.current = true;
    if (!darfZiehen(eintrag)) return;
    const spaltenbreite = el.offsetWidth + luecke;
    const zeitImBlock = el.querySelector('[data-zeit]');
    const zug = {
      ...druck,
      transform: el.style.transform,
      zeitImBlock,
      zeitText: zeitImBlock?.textContent,
      oben: oben(eintrag.ab),
      links: person * spaltenbreite,
      spaltenbreite: wechselbar ? spaltenbreite : 0,
      scroll: rolleRef.current.scrollTop,
      von: eintrag.von,
      spanne: null,
      bewegt: false,
    };
    zugRef.current = zug;
    try {
      el.setPointerCapture(pointerId);
    } catch { /* der Finger ist schon wieder weg */ }
    navigator.vibrate?.(12);
    setGezogen({ id: eintrag.id, spanne: null });
    zug.bild = requestAnimationFrame(male);
    frageSpielraum(eintrag).then((spanne) => {
      if (zugRef.current !== zug || !spanne) return;
      zug.spanne = spanne;
      setGezogen({ id: eintrag.id, spanne });
    });
  }, [male, rolleRef]);

  const lege = useCallback((abbrechen) => {
    clearTimeout(druckRef.current?.warte);
    druckRef.current = null;
    const zug = zugRef.current;
    if (!zug) return;
    zugRef.current = null;
    cancelAnimationFrame(zug.bild);
    zug.el.style.transform = zug.transform;
    if (zug.zeitImBlock) zug.zeitImBlock.textContent = zug.zeitText;
    setGezogen(null);
    if (abbrechen) return;
    const { onAblegen, onTippen } = werteRef.current;
    if (!zug.bewegt) onTippen(zug.eintrag);
    else if (zug.von !== zug.eintrag.von || zug.person !== zug.start) onAblegen(zug.eintrag, { von: zug.von, person: zug.person });
  }, []);

  useEffect(() => {
    const bewege = (event) => {
      const zug = zugRef.current;
      if (zug) {
        if (event.pointerId !== zug.pointerId) return;
        zug.y = event.clientY;
        zug.x = event.clientX;
        zug.bewegt ||= Math.hypot(zug.x - zug.x0, zug.y - zug.y0) > MAUS_AB_PX;
        return;
      }
      const druck = druckRef.current;
      if (!druck || event.pointerId !== druck.pointerId) return;
      const weit = Math.hypot(event.clientX - druck.x0, event.clientY - druck.y0);
      if (druck.maus && weit > MAUS_AB_PX) {
        hebe(druck);
        bewege(event);
      } else if (!druck.maus && weit > FINGER_ZITTERT_PX) lege(true);
    };
    // Ein zweiter Finger oder der Handballen legt nichts ab
    const meiner = ({ pointerId }) => pointerId === (zugRef.current ?? druckRef.current)?.pointerId;
    const losgelassen = (event) => { if (meiner(event)) lege(false); };
    const abgebrochen = (event) => { if (meiner(event)) lege(true); };
    // Escape bricht nur das Ziehen ab und schließt nicht die Ansicht
    const beiTaste = (event) => {
      if (event.key !== 'Escape' || !zugRef.current) return;
      event.stopPropagation();
      lege(true);
    };
    // Ohne preventDefault schöbe der Finger auch die Seite; React hört touchmove nur passiv
    const halteSeite = (event) => { if (zugRef.current && event.cancelable) event.preventDefault(); };
    const rolle = rolleRef.current;
    window.addEventListener('pointermove', bewege);
    window.addEventListener('pointerup', losgelassen);
    window.addEventListener('pointercancel', abgebrochen);
    window.addEventListener('keydown', beiTaste, true);
    rolle?.addEventListener('touchmove', halteSeite, { passive: false });
    return () => {
      window.removeEventListener('pointermove', bewege);
      window.removeEventListener('pointerup', losgelassen);
      window.removeEventListener('pointercancel', abgebrochen);
      window.removeEventListener('keydown', beiTaste, true);
      rolle?.removeEventListener('touchmove', halteSeite);
      clearTimeout(druckRef.current?.warte);
      cancelAnimationFrame(zugRef.current?.bild);
      zugRef.current = null;
    };
  }, [rolleRef, hebe, lege]);

  /**
   * Für onPointerDown an der Fläche.
   * @param {PointerEvent} event
   * @param {?{eintrag: object, el: HTMLElement, person: number, wechselbar: boolean, luecke: number}} block - null: ins Freie;
   *   `person`: Spalte, in der er steht; `wechselbar`: darf in die andere; `luecke`: Pixel zwischen zwei Spalten
   */
  const druecke = useCallback((event, block) => {
    const laufend = zugRef.current ?? druckRef.current;
    if (laufend) {
      if (!event.isPrimary || event.pointerType !== laufend.zeiger) return; // noch ein Finger, oder die Hand neben dem Stift
      lege(true); // Ein neuer erster Finger: Der alte ist weg, auch wenn der Browser es nicht gemeldet hat
    }
    warZiehenRef.current = false;
    if (!block || event.button > 0) return;
    const druck = {
      ...block, start: block.person, pointerId: event.pointerId, zeiger: event.pointerType, maus: event.pointerType === 'mouse',
      x0: event.clientX, y0: event.clientY, x: event.clientX, y: event.clientY,
    };
    if (!druck.maus) druck.warte = setTimeout(() => hebe(druck), HALTEN_MS);
    druckRef.current = druck;
  }, [hebe, lege]);

  /** War der letzte Druck ein Ziehen (oder der Versuch)? Dann zählt der Klick danach nicht. */
  const warZiehen = useCallback(() => warZiehenRef.current, []);

  return { gezogen, druecke, warZiehen };
}
