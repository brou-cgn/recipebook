import React, { useId, useState } from 'react';
import Button from './Button';
import ArrowVerticalIcon from './icons/ArrowVerticalIcon';
import ChevronRightIcon from './icons/ChevronRightIcon';
import { GRUNDZUTATEN } from '../utils/vorrat';
import { useTexte } from '../contexts/SpracheContext';
import vorratTexte from '../i18n/texte/vorrat';
import './VorratFach.css';

/**
 * Abschnitt „Habe ich immer da“ unten in der Einkaufsliste (Vorhaben docs/vorhaben/vorrat.md): eingeklappt mit
 * Anzahl und Namen, aufgeklappt mit allen Zeilen, die deshalb nicht auf der Liste stehen. Ein Tipp holt eine
 * Zeile für dieses Mal zurück.
 *
 * @param {Object} props
 * @param {'laedt'|'fehler'|'bereit'} props.status - Stand des Vorrats (hooks/useVorrat.js)
 * @param {{ id: number, text: string, ingredientIDs: string[] }[]} props.zeilen - Zeilen, die im Vorrat sind
 * @param {boolean} props.leererVorrat - es ist nichts ausgewählt (statt: nichts davon auf dieser Liste)
 * @param {(zeile: Object) => void} props.onHole
 * @param {() => void} props.onAuswahlAendern
 */
function VorratFach({ status, zeilen, leererVorrat, onHole, onAuswahlAendern }) {
  const t = useTexte(vorratTexte);
  const [offen, setOffen] = useState(false);
  const inhaltId = useId();
  const kopfRef = React.useRef(null);

  if (status !== 'bereit') {
    return (
      <div className="vorrat-fach">
        <div className="vorrat-fach-kopf">
          <span className="vorrat-fach-titelblock">
            <span className="vorrat-fach-titel">{t('habeIch')}</span>
            <span className={`vorrat-fach-vorschau${status === 'fehler' ? ' vorrat-fach-vorschau--umbruch' : ''}`}>
              {status === 'fehler' ? t('ladefehler') : t('laedt')}
            </span>
          </span>
        </div>
      </div>
    );
  }

  const ids = new Set(zeilen.flatMap((zeile) => zeile.ingredientIDs));
  const namen = GRUNDZUTATEN.filter((id) => ids.has(id)).map((id) => t(`zutat_${id}`));
  const weitere = zeilen
    .filter((zeile) => !zeile.ingredientIDs.some((id) => GRUNDZUTATEN.includes(id)))
    .map((zeile) => zeile.text);
  const vorschau = [...namen, ...weitere].join(', ') || t(leererVorrat ? 'nichtsAusgewaehlt' : 'nichtsDavon');

  return (
    // data-leer: Die Einführung der Einkaufsliste hat für den leeren Vorrat einen eigenen Satz (einfuehrung/einkaufsliste.js)
    <div className="vorrat-fach" data-leer={leererVorrat ? '' : undefined}>
      <button
        ref={kopfRef}
        type="button"
        className="vorrat-fach-kopf vorrat-fach-kopf--klappbar"
        aria-expanded={offen}
        aria-controls={inhaltId}
        onClick={() => setOffen((vorher) => !vorher)}
      >
        <span className="vorrat-fach-titelblock">
          <span className="vorrat-fach-titel">{t('habeIchAnzahl', { anzahl: zeilen.length })}</span>
          {!offen && <span className="vorrat-fach-vorschau">{vorschau}</span>}
        </span>
        <span className="vorrat-fach-pfeil" aria-hidden="true"><ChevronRightIcon size={20} /></span>
      </button>
      {offen && (
        <div id={inhaltId}>
          <div className="vorrat-fach-hinweis">
            <span className="vorrat-fach-hinweis-text">{zeilen.length > 0 ? t('hinweis') : vorschau}</span>
            <Button variant="ghost" className="vorrat-fach-aendern" onClick={onAuswahlAendern}>
              {t('auswahlAendern')}
            </Button>
          </div>
          {zeilen.length > 0 && (
            <ul className="vorrat-fach-zeilen">
              {zeilen.map((zeile) => (
                <li key={zeile.id}>
                  <button
                    type="button"
                    className="vorrat-chip vorrat-chip--holen"
                    aria-label={t('aufDieListe', { name: zeile.text })}
                    onClick={() => {
                      // Der angetippte Chip verschwindet; ohne Ziel verlöre die Tastatur ihren Platz
                      kopfRef.current?.focus({ preventScroll: true });
                      onHole(zeile);
                    }}
                  >
                    {zeile.text}
                    <ArrowVerticalIcon up size={14} strokeWidth={2.4} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

export default VorratFach;
