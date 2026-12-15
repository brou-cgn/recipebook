import { useLayoutEffect } from 'react';

/**
 * Eigener Scrollbalken für die Schrittkarte im Kochmodus (Rückmeldung 15.12.2026). Den nativen Balken zeichnet
 * iOS an den Rand des Scrollbereichs, und der liegt um den Innenabstand der Karte eingerückt; seine Farbe wählt
 * das System, im hellen Modus war er auf der weißen Karte nicht zu sehen. Spur und Daumen liegen deshalb als
 * eigene Elemente in der Karte (CSS: .step-card-scrollbar), der Hook richtet sie am Scrollbereich aus.
 *
 * Höhe und Lage stehen direkt am DOM statt im State: Sie ändern sich bei jedem Scroll-Ereignis, als State
 * rendert sonst die ganze Rezeptansicht mit. Gemessen wird beim Scrollen, wenn sich der Scrollbereich oder
 * sein Inhalt in der Größe ändert (Drehen, Schriftstufe, Portionen) und wenn Inhalt dazukommt oder wegfällt
 * (Timer-Knopf).
 */

// Abstand der Spur zur Ober- und Unterkante des Scrollbereichs: Oben liegt die runde Kartenecke (bis 20 px),
// die den Balken am rechten Rand sonst anschneidet.
export const SPUR_RAND_OBEN = 10;
export const SPUR_RAND_UNTEN = 6;
// Kürzester Daumen, damit er auch bei sehr langem Text greifbar sichtbar bleibt
export const DAUMEN_MIN = 28;

export function updateScrollIndicator(scroller, track, thumb) {
  const { scrollTop, scrollHeight, clientHeight, offsetTop } = scroller;
  const ueberstand = scrollHeight - clientHeight;
  const spur = clientHeight - SPUR_RAND_OBEN - SPUR_RAND_UNTEN;
  // Passt der Text, gibt es keinen Balken (1 px Rundungsspielraum wie in useStepCardFit)
  if (ueberstand <= 1 || spur <= DAUMEN_MIN) {
    track.hidden = true;
    return;
  }
  track.hidden = false;
  track.style.top = `${offsetTop + SPUR_RAND_OBEN}px`;
  track.style.height = `${spur}px`;
  const daumen = Math.max(DAUMEN_MIN, Math.round((spur * clientHeight) / scrollHeight));
  // iOS federt über die Enden hinaus (scrollTop kleiner 0 oder größer als der Überstand)
  const anteil = Math.min(1, Math.max(0, scrollTop / ueberstand));
  thumb.style.height = `${daumen}px`;
  thumb.style.transform = `translateY(${Math.round((spur - daumen) * anteil)}px)`;
}

export default function useScrollIndicator(scrollRef, trackRef, thumbRef) {
  useLayoutEffect(() => {
    const scroller = scrollRef.current;
    const track = trackRef.current;
    const thumb = thumbRef.current;
    if (!scroller || !track || !thumb) return undefined;

    const update = () => updateScrollIndicator(scroller, track, thumb);
    update();
    scroller.addEventListener('scroll', update, { passive: true });

    // Spur und Daumen liegen außerhalb des beobachteten Bereichs: Ihr Umsetzen löst keine neue Messung aus
    let resize = null;
    let mutation = null;
    if (typeof ResizeObserver === 'function') {
      resize = new ResizeObserver(update);
      const beobachte = () => {
        resize.disconnect();
        resize.observe(scroller);
        Array.from(scroller.children).forEach((kind) => resize.observe(kind));
      };
      beobachte();
      if (typeof MutationObserver === 'function') {
        mutation = new MutationObserver(() => {
          beobachte();
          update();
        });
        mutation.observe(scroller, { childList: true });
      }
    }

    return () => {
      scroller.removeEventListener('scroll', update);
      if (resize) resize.disconnect();
      if (mutation) mutation.disconnect();
    };
  }, [scrollRef, trackRef, thumbRef]);
}
