import { schrittText } from '../utils/ablauf/planTexte';

/**
 * Ein Schritt mit Uhrzeit, Dauer und Hinweisen; Aussehen in MenueAblauf.css.
 * @param {object} props
 * @param {object} props.schritt - baueSchritte
 * @param {object} props.werkzeug - siehe planTexte.js
 * @param {{an: boolean, onSchalte: ?function(boolean, HTMLElement): void}|null} [props.haken] - zum Abhaken, antippen lässt sich
 *   die ganze Zeile; ohne `onSchalte` nur zum Ansehen
 */
export default function AblaufSchritt({ schritt, werkzeug, haken = null }) {
  const { titel, dauer, details, hinweise } = schrittText(schritt, werkzeug);
  const Zeile = haken ? 'label' : 'div';
  return (
    <li className={`ablauf-schritt ablauf-schritt--${schritt.art}${haken?.an ? ' ablauf-schritt--erledigt' : ''}`}>
      <Zeile className="ablauf-schritt-zeile">
        {haken && (
          <input type="checkbox" checked={haken.an} disabled={!haken.onSchalte} onChange={({ target }) => haken.onSchalte(target.checked, target)} />
        )}
        <span className="ablauf-schritt-zeit">{werkzeug.zeit(schritt.von)}</span>
        <span className="ablauf-schritt-text">
          <span className="ablauf-schritt-titel">
            <span className="ablauf-schritt-name">{titel}</span>
            {dauer && <span className="ablauf-schritt-dauer">{dauer}</span>}
          </span>
          {details.length > 0 && <span className="ablauf-schritt-details">{details.join(' · ')}</span>}
          {hinweise.map((hinweis) => <span key={hinweis} className="ablauf-schritt-hinweis">{hinweis}</span>)}
        </span>
      </Zeile>
    </li>
  );
}
