import { schrittText } from '../utils/ablauf/planTexte';

/**
 * Ein Schritt mit Uhrzeit, Dauer und Hinweisen; Aussehen in MenueAblauf.css.
 * @param {object} props
 * @param {object} props.schritt - baueSchritte
 * @param {object} props.werkzeug - siehe planTexte.js
 * @param {{an: boolean, onSchalte: ?function(boolean, HTMLElement): void}|null} [props.haken] - zum Abhaken, antippen lässt sich
 *   die ganze Zeile; ohne `onSchalte` nur zum Ansehen
 * @param {number} [props.um] - statt des Beginns, etwa das Ende von etwas, das schon läuft
 * @param {object} [props.text] - statt schrittText, etwa nebenbeiText
 * @param {boolean} [props.faellig] - genau jetzt zu tun
 */
export default function AblaufSchritt({ schritt, werkzeug, haken = null, um = schritt.von, text = schrittText(schritt, werkzeug), faellig = false }) {
  const { titel, dauer, details, hinweise } = text;
  const Zeile = haken ? 'label' : 'div';
  return (
    <li className={`ablauf-schritt ablauf-schritt--${schritt.art}${haken?.an ? ' ablauf-schritt--erledigt' : ''}${faellig ? ' ablauf-schritt--faellig' : ''}`}>
      <Zeile className="ablauf-schritt-zeile">
        {haken && (
          <input type="checkbox" checked={haken.an} disabled={!haken.onSchalte} onChange={({ target }) => haken.onSchalte(target.checked, target)} />
        )}
        <span className="ablauf-schritt-zeit">{werkzeug.zeit(um)}</span>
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
