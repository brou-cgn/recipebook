import { schrittText } from '../utils/ablauf/planTexte';

/** Ein Schritt mit Uhrzeit, Dauer und Hinweisen; Aussehen in MenueAblauf.css. `werkzeug`: siehe planTexte.js. */
export default function AblaufSchritt({ schritt, werkzeug }) {
  const { titel, dauer, details, hinweise } = schrittText(schritt, werkzeug);
  return (
    <li className={`ablauf-schritt ablauf-schritt--${schritt.art}`}>
      <span className="ablauf-schritt-zeit">{werkzeug.zeit(schritt.von)}</span>
      <div className="ablauf-schritt-text">
        <p className="ablauf-schritt-titel">
          <span className="ablauf-schritt-name">{titel}</span>
          {dauer && <span className="ablauf-schritt-dauer">{dauer}</span>}
        </p>
        {details.length > 0 && <p className="ablauf-schritt-details">{details.join(' · ')}</p>}
        {hinweise.map((hinweis) => <p key={hinweis} className="ablauf-schritt-hinweis">{hinweis}</p>)}
      </div>
    </li>
  );
}
