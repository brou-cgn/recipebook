import { useEffect, useRef, useState } from 'react';
import usePrefersReducedMotion from '../../hooks/usePrefersReducedMotion';

const SCHWELLE = 50;           // px, ab hier zählt das Ziehen als Swipe
const SCHNELL = 0.3;           // px/ms, ab hier zählt auch ein kurzer Wisch …
const SCHNELL_MINDESTENS = 20; // … wenn er so viele px weit ging
const RICHTUNG_AB = 5;         // px, davor ist es ein Tipp

const RUHE = { phase: 'ruhe', x: 0, y: 0 };

/** Wohin die Karte nach dem Loslassen fliegt; null: Sie kehrt zurück */
function richtungVon(dx, dy, dauer) {
  const [weitX, weitY] = [Math.abs(dx), Math.abs(dy)];
  const schnell = dauer > 0 && Math.hypot(dx, dy) / dauer >= SCHNELL;
  const reicht = (weit) => weit >= SCHWELLE || (schnell && weit > SCHNELL_MINDESTENS);
  if (weitX >= weitY) return reicht(weitX) ? (dx > 0 ? 'rechts' : 'links') : null;
  return dy < 0 && reicht(weitY) ? 'hoch' : null;
}

/** Welches Zeichen beim Ziehen auf der Karte steht und wie deutlich */
function zeichenVon({ phase, x, y }) {
  if (phase !== 'zieht') return null;
  const waagerecht = Math.abs(x) >= Math.abs(y);
  const weit = waagerecht ? Math.abs(x) : -y;
  if (weit <= 20) return null;
  return { richtung: waagerecht ? (x > 0 ? 'rechts' : 'links') : 'hoch', deckkraft: Math.min(weit / SCHWELLE, 1) };
}

/**
 * Die oberste Karte des Stapels ziehen: nach links, rechts oder oben fliegt sie weg, sonst kehrt sie zurück.
 *
 * Solange sie sich bewegt, bleibt der Stapel, wie er beim Anfassen war: Kommen inzwischen neue Daten, tauschen die Karten
 * nicht den Platz, und gewischt ist immer die, die man sieht.
 *
 * @param {Array<object>} karten - die oberste zuerst
 * @param {function(object, 'links'|'rechts'|'hoch')} onGewischt - wenn die Karte weggeflogen ist
 */
export default function useWischkarte(karten, onGewischt) {
  const [bewegung, setBewegung] = useState(RUHE);
  const [geradeGewischt, setGeradeGewischt] = useState(false);
  const ruhig = usePrefersReducedMotion();
  const geste = useRef(null);
  const geradeGezogen = useRef(false);

  // Die Karten dahinter rücken nach einem Swipe ohne Übergang auf, sonst schrumpften sie kurz auf ihren alten Platz
  useEffect(() => {
    if (!geradeGewischt) return undefined;
    const bild = requestAnimationFrame(() => setGeradeGewischt(false));
    return () => cancelAnimationFrame(bild);
  }, [geradeGewischt]);

  const beende = ({ richtung, karten: gehalten }) => {
    if (richtung) {
      onGewischt(gehalten[0], richtung);
      setGeradeGewischt(true);
    }
    setBewegung(RUHE);
  };

  const lasseLos = (richtung, dx, dy) => {
    const zu = {
      links: { x: window.innerWidth * -1.5, y: dy },
      rechts: { x: window.innerWidth * 1.5, y: dy },
      hoch: { x: dx, y: window.innerHeight * -1.5 },
    }[richtung];
    const naechste = { karten: geste.current.karten, richtung, phase: richtung ? 'fliegt' : 'zurueck', ...(zu || { x: 0, y: 0 }) };
    geste.current = null;
    // Die Maus schickt nach dem Loslassen noch einen Klick: Der soll das Rezept nicht öffnen
    geradeGezogen.current = true;
    setTimeout(() => { geradeGezogen.current = false; }, 0);
    // Ohne Übergang (Bewegung reduzieren, Karte schon am Platz) käme kein transitionend
    if (ruhig || (!richtung && !dx && !dy)) beende(naechste);
    else setBewegung(naechste);
  };

  return {
    ...bewegung,
    karten: bewegung.karten ?? karten,
    ruhig,
    zeichen: zeichenVon(bewegung),
    // Karten dahinter: wie weit sie beim Ziehen schon aufrücken (0 bis 1) und ob sie sich danach mit Übergang bewegen
    fortschritt: Math.min(Math.hypot(bewegung.x, bewegung.y) / SCHWELLE, 1),
    rueckenNach: !ruhig && !geradeGewischt && (bewegung.phase === 'ruhe' || bewegung.phase === 'zurueck'),
    istTipp: () => bewegung.phase === 'ruhe' && !geradeGezogen.current,
    ereignisse: {
      onPointerDown: (e) => {
        if (bewegung.phase === 'fliegt') return;
        geste.current = { x: e.clientX, y: e.clientY, seit: Date.now(), zieht: false, karten };
      },
      onPointerMove: (e) => {
        const g = geste.current;
        if (!g) return;
        const [x, y] = [e.clientX - g.x, e.clientY - g.y];
        if (!g.zieht) {
          if (Math.hypot(x, y) < RICHTUNG_AB) return;
          g.zieht = true;
          e.currentTarget.setPointerCapture(e.pointerId);
        }
        setBewegung({ phase: 'zieht', x, y, karten: g.karten });
      },
      onPointerUp: (e) => {
        const g = geste.current;
        if (!g?.zieht) { geste.current = null; return; }
        const [dx, dy] = [e.clientX - g.x, e.clientY - g.y];
        lasseLos(richtungVon(dx, dy, Date.now() - g.seit), dx, dy);
      },
      onPointerCancel: () => {
        if (geste.current?.zieht) lasseLos(null, bewegung.x, bewegung.y);
        else geste.current = null;
      },
      onTransitionEnd: (e) => {
        // Nur der Karte selbst: Übergänge in ihrem Inhalt kommen hier auch an
        const fertig = e.target === e.currentTarget && e.propertyName === 'transform';
        if (fertig && (bewegung.phase === 'fliegt' || bewegung.phase === 'zurueck')) beende(bewegung);
      },
    },
  };
}
