import React, { useEffect, useRef, useState } from 'react';
import { useTexte } from '../../contexts/SpracheContext';
import useButtonIcons from '../../hooks/useButtonIcons';
import allgemeinTexte from '../../i18n/texte/allgemein';
import kochmodusTexte from '../../i18n/texte/kochmodus';
import { getEffectiveIcon } from '../../utils/customLists';
import { defaultIcon } from '../../utils/defaultButtonIcons';
import { isBase64Image } from '../../utils/imageUtils';
import KnopfSymbol from '../icons/KnopfSymbol';

/**
 * Symbole von Kochmodus und Schließen: über einem Kategoriebild die eigens gepflegten, über einem hellen Foto deren helle Fassung, auch im
 * Dunkelmodus der App, sonst und ohne Bild die normalen.
 */
function useSymbole(bild) {
  const { icons, icon } = useButtonIcons();
  const helles = (key) => getEffectiveIcon(icons, key, false);
  const schliessen = icon('closeButton') || '×';
  if (bild?.kategoriebild) {
    return { kochmodus: icon('cookingModeDefaultImg'), schliessen: icon('closeButtonDefaultImg') || schliessen };
  }
  if (bild?.imageBrightness?.isBright) {
    return {
      kochmodus: helles('cookingModeDefaultImg') || helles('cookingMode') || defaultIcon('steam'),
      schliessen: helles('closeButtonDefaultImg') || helles('closeButton') || '×',
    };
  }
  return { kochmodus: icon('cookingMode'), schliessen };
}

/** Auf dem gezeigten Bild; ohne Bild eine Zeile, in der die Knöpfe an derselben Stelle stehen */
function Knoepfe({ bild, onKochmodus, onSchliessen }) {
  const tKoch = useTexte(kochmodusTexte);
  const tAllgemein = useTexte(allgemeinTexte);
  const symbole = useSymbole(bild);
  return (
    <div className={`image-overlay-actions${bild ? '' : ' image-overlay-actions--ohne-bild'}`}>
      <div
        className="overlay-cooking-mode-static"
        onClick={onKochmodus}
        role="button"
        tabIndex="0"
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onKochmodus()}
        onContextMenu={(e) => e.preventDefault()}
        aria-label={tKoch('kochmodusAktivieren')}
        data-einfuehrung="rezept-kochmodus"
      >
        {isBase64Image(symbole.kochmodus)
          ? <img src={symbole.kochmodus} alt={tKoch('kochmodus')} className="overlay-cooking-mode-icon-img" />
          : <span>{symbole.kochmodus}</span>}
      </div>
      {onSchliessen && (
        <button type="button" className="overlay-back-button" onClick={onSchliessen} title={tAllgemein('zurueck')}>
          <KnopfSymbol icon={symbole.schliessen} alt={tAllgemein('schliessen')} className="close-button-icon-img" />
        </button>
      )}
    </div>
  );
}

/**
 * Bilder des Rezepts zum Durchblättern, darauf die Knöpfe für Kochmodus und Schließen. Die Knöpfe sind immer da, auch wenn das Rezept kein
 * Bild hat oder sein Kategoriebild noch lädt (Tech-Check P75): Auf dem Handy führt sonst kein sichtbarer Weg zurück. Beginnt beim
 * Standardbild: für jedes Rezept neu einsetzen (`key`), dann auch nach dem Kochmodus.
 *
 * @param {object} props
 * @param {object[]} props.bilder - aus rezeptBilderGeordnet
 * @param {string} props.titel
 * @param {function(): void} [props.onKochmodus] - fehlt, wo es keinen Kochmodus gibt (Rechner mit Maus); dann stehen hier keine Knöpfe
 * @param {function(): void} [props.onSchliessen] - fehlt, wo „Schließen“ in der Kopfleiste steht
 */
export default function Rezeptbilder({ bilder, titel, onKochmodus, onSchliessen }) {
  const tAllgemein = useTexte(allgemeinTexte);
  const [gewaehlt, setGewaehlt] = useState(0);
  const spurRef = useRef(null);
  const wischpause = useRef(null);
  useEffect(() => () => clearTimeout(wischpause.current), []);

  const mehrere = bilder.length > 1;
  const index = Math.min(gewaehlt, bilder.length - 1);

  const zeigeBild = (naechstes) => {
    spurRef.current.scrollTo({ left: naechstes * spurRef.current.offsetWidth, behavior: 'smooth' });
    setGewaehlt(naechstes);
  };
  const beimWischen = () => {
    clearTimeout(wischpause.current);
    wischpause.current = setTimeout(() => {
      const spur = spurRef.current;
      const vorn = spur ? Math.round(spur.scrollLeft / spur.offsetWidth) : -1;
      if (vorn >= 0 && vorn < bilder.length) setGewaehlt(vorn);
    }, 30);
  };

  const knoepfe = onKochmodus ? <Knoepfe bild={bilder[index]} onKochmodus={onKochmodus} onSchliessen={onSchliessen} /> : null;
  if (bilder.length === 0) return knoepfe;

  return (
    <div className="recipe-detail-image recipe-section--images">
      <div className="carousel-track" data-image-count={bilder.length} ref={spurRef} onScroll={mehrere ? beimWischen : undefined}>
        {bilder.map((bild, i) => (
          <div key={i} className="carousel-slide">
            <img src={bild.url} alt={titel} />
          </div>
        ))}
      </div>
      {mehrere && (
        <>
          <button
            type="button"
            className="carousel-arrow carousel-arrow--prev"
            onClick={() => zeigeBild((index - 1 + bilder.length) % bilder.length)}
            aria-label={tAllgemein('vorherigesBild')}
          >
            ‹
          </button>
          <button
            type="button"
            className="carousel-arrow carousel-arrow--next"
            onClick={() => zeigeBild((index + 1) % bilder.length)}
            aria-label={tAllgemein('naechstesBild')}
          >
            ›
          </button>
          <div className="carousel-dots">
            {bilder.map((_, i) => (
              <button
                key={i}
                type="button"
                className={`carousel-dot${i === index ? ' carousel-dot--active' : ''}`}
                onClick={() => zeigeBild(i)}
                aria-label={tAllgemein('bildNummer', { nummer: i + 1 })}
              />
            ))}
          </div>
        </>
      )}
      {knoepfe}
    </div>
  );
}
