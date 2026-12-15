import React, { useRef } from 'react';
import useScrollIndicator from '../hooks/useScrollIndicator';

/**
 * Scrollbereich einer Schrittkarte im Kochmodus: Timer-Knopf und Text scrollen hier, Zähler und
 * Timer-Fortschrittsbalken stehen außerhalb fest in der Karte (Rückmeldung 14.12.2026).
 *
 * Daneben der eigene Scrollbalken (Rückmeldung 15.12.2026): Er liegt als Geschwister des Scrollbereichs direkt
 * in der Karte und steht so am rechten Kartenrand statt um den Innenabstand eingerückt; seine Farbe kommt aus
 * einem Token und ist hell wie dunkel zu sehen. Der native Balken ist in RecipeDetail.css ausgeblendet. Nur
 * Anzeige, kein Griff: Gescrollt wird mit Finger, Mausrad oder Trackpad im Text.
 */
export default function StepCardScroll({ children }) {
  const scrollRef = useRef(null);
  const trackRef = useRef(null);
  const thumbRef = useRef(null);
  useScrollIndicator(scrollRef, trackRef, thumbRef);

  return (
    <>
      <div className="step-card-scroll" ref={scrollRef}>
        {children}
      </div>
      <div className="step-card-scrollbar" ref={trackRef} aria-hidden="true">
        <div className="step-card-scrollbar-thumb" ref={thumbRef} />
      </div>
    </>
  );
}
