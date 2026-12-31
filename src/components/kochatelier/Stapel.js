import React, { useState } from 'react';
import KnopfSymbol from '../icons/KnopfSymbol';
import StarIcon from '../icons/StarIcon';
import { rezeptBilderGeordnet } from '../../utils/rezeptBilder';
import useWischkarte from './useWischkarte';
import Stapelkarte from './Stapelkarte';

const SICHTBAR = 3; // so viele Karten liegen zu sehen übereinander

const STIMMEN = { rechts: 'geparkt', links: 'archiv', hoch: 'kandidat' };
// Klasse und Symbol des Zeichens, das beim Ziehen auf der Karte erscheint
const ZEICHEN = {
  rechts: { klasse: 'right', symbol: 'swipeRight' },
  links: { klasse: 'left', symbol: 'swipeLeft' },
  hoch: { klasse: 'up', symbol: 'swipeUp', ersatz: <StarIcon /> },
};

const UEBERGANG = { fliegt: 'transform 0.4s ease-in, opacity 0.4s ease-in', zurueck: 'transform 0.3s ease' };

const stilOben = ({ phase, x, y, ruhig }) => ({
  transform: `translate(${x}px, ${y}px) rotate(${x * 0.08}deg)`,
  transition: (!ruhig && UEBERGANG[phase]) || 'none',
  opacity: phase === 'fliegt' ? 0 : 1,
  zIndex: 10,
});

/** Karten dahinter liegen kleiner und etwas tiefer und rücken auf, während die oberste gezogen wird */
function stilDahinter(tiefe, { fortschritt, rueckenNach }) {
  const klein = tiefe === 1 ? 0.95 : 0.9;
  return {
    transform: `scale(${klein + (1 - klein) * fortschritt}) translateY(${tiefe * 10 * (1 - fortschritt)}px)`,
    transition: rueckenNach ? 'transform 0.3s ease' : 'none',
    zIndex: 10 - tiefe,
  };
}

/**
 * Der Stapel im Kochatelier: Über die oberste Karte stimmt man mit einem Wisch ab, ein Tipp öffnet das Rezept.
 *
 * @param {Array<object>} props.karten - Rezepte in der Reihenfolge des Stapels
 * @param {boolean} props.nurNochEine - der Grenzwert ist erreicht: Dahinter ist nichts mehr zu sehen
 * @param {function(object, string)} props.onStimme - Rezept und 'kandidat', 'geparkt' oder 'archiv'
 * @param {object} props.anzeige - siehe Tagesmenu.js
 * @param {Array<object>} props.recipes - alle Rezepte
 */
export default function Stapel({ karten, nurNochEine, onStimme, anzeige, recipes }) {
  // Wie oft hier schon abgestimmt wurde: Daran liest die Einführung der Seite ab, dass eine Karte gewischt ist (einfuehrung/atelier.js)
  const [gestimmt, setGestimmt] = useState(0);
  const wisch = useWischkarte(karten, (recipe, richtung) => {
    setGestimmt((bisher) => bisher + 1);
    onStimme(recipe, STIMMEN[richtung]);
  });
  const zeichen = wisch.zeichen && ZEICHEN[wisch.zeichen.richtung];

  return (
    <div className="tagesmenu-stack" data-einfuehrung="stapel" data-gestimmt={gestimmt}>
      {/* Der Platz der obersten Karte bis über die untere Leiste: Die Karte bewegt sich beim Wischen, der Rahmen der Einführung nicht */}
      <div className="tagesmenu-card-platz" data-einfuehrung="stapel-karte" aria-hidden="true" />
      {/* Von hinten nach vorn, damit die oberste Karte auch im Dokument zuletzt kommt */}
      {wisch.karten.slice(0, nurNochEine ? 1 : SICHTBAR).map((recipe, tiefe) => {
        const oben = tiefe === 0;
        return (
          <div
            key={recipe.id}
            className={`tagesmenu-card${oben ? ' tagesmenu-card-top' : ''}`}
            style={oben ? stilOben(wisch) : stilDahinter(tiefe, wisch)}
            {...(oben && wisch.ereignisse)}
            onClick={oben ? () => { if (wisch.istTipp()) anzeige.oeffne(recipe); } : undefined}
          >
            {oben && zeichen && (
              <div className={`tagesmenu-swipe-badge tagesmenu-swipe-badge--${zeichen.klasse}`} style={{ opacity: wisch.zeichen.deckkraft }}>
                <KnopfSymbol icon={anzeige.icon(zeichen.symbol) || zeichen.ersatz} className="tagesmenu-swipe-badge-img" />
              </div>
            )}
            <Stapelkarte
              recipe={recipe}
              recipes={recipes}
              bild={rezeptBilderGeordnet(recipe, anzeige.kategorieBilder)[0]?.url}
              anzeige={anzeige}
            />
          </div>
        );
      }).reverse()}
    </div>
  );
}
