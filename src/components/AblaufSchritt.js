import AblaufMiseListe from './AblaufMiseListe';
import RowIconButton from './RowIconButton';
import TopfIcon from './icons/TopfIcon';
import { schrittText } from '../utils/ablauf/planTexte';

/**
 * Ein Schritt mit Uhrzeit, Dauer und Hinweisen; unter der Mise en Place lässt sich aufklappen, was bereitstehen muss. Aussehen in
 * MenueAblauf.css.
 * @param {object} props
 * @param {object} props.schritt - baueSchritte
 * @param {object} props.werkzeug - siehe planTexte.js
 * @param {{an: boolean, onSchalte: ?function(boolean, HTMLElement): void}|null} [props.haken] - zum Abhaken, antippen lässt sich
 *   die ganze Zeile; ohne `onSchalte` nur zum Ansehen
 * @param {number} [props.um] - statt seiner eigenen Uhrzeit, etwa das Ende von etwas, das schon läuft
 * @param {object} [props.text] - statt schrittText, etwa nebenbeiText
 * @param {boolean} [props.faellig] - genau jetzt zu tun
 * @param {function(object, HTMLElement): void} [props.onKochmodus] - rechts steht dann ein Topf, der das Rezept im Kochmodus öffnet; nicht
 *   an eigenen Ereignissen und an Rezepten, die man nicht lesen darf
 * @param {React.ReactNode} [props.zusatz] - unter der Zeile, etwa um die Dauer zu ändern
 */
export default function AblaufSchritt({ schritt, werkzeug, haken = null, um = schritt.um, text = schrittText(schritt, werkzeug), faellig = false, onKochmodus = null, zusatz = null }) {
  const { titel, dauer, details, hinweise } = text;
  const mitTopf = Boolean(onKochmodus && werkzeug.titelVon(schritt.gericht));
  // Wo es Töpfe gibt, steht die Dauer rechts darüber, in schmalen Spalten vor den Details. Welche der beiden man sieht, sagt das CSS
  const dauerBeimTopf = onKochmodus && dauer;
  const Zeile = haken ? 'label' : 'div';
  return (
    <li
      className={`ablauf-schritt ablauf-schritt--${schritt.art}${haken?.an ? ' ablauf-schritt--erledigt' : ''}${faellig ? ' ablauf-schritt--faellig' : ''}`}
      data-kennung={schritt.kennung}
    >
      <Zeile className="ablauf-schritt-zeile">
        {haken && (
          <input type="checkbox" checked={haken.an} disabled={!haken.onSchalte} onChange={({ target }) => haken.onSchalte(target.checked, target)} />
        )}
        <span className="ablauf-schritt-zeit">{werkzeug.zeit(um)}</span>
        <span className="ablauf-schritt-text">
          {dauerBeimTopf && <span className="ablauf-schritt-dauer ablauf-schritt-dauer--rechts">{dauer}</span>}
          {mitTopf && <span className="ablauf-schritt-topf-platz" />}
          <span className="ablauf-schritt-titel">
            <span className="ablauf-schritt-name">{titel}</span>
            {dauer && !dauerBeimTopf && <span className="ablauf-schritt-dauer">{dauer}</span>}
          </span>
          {(details.length > 0 || dauerBeimTopf) && (
            <span className="ablauf-schritt-details">
              {dauerBeimTopf && <span className="ablauf-schritt-dauer--unten">{dauer}{details.length > 0 && ' · '}</span>}
              {details.join(' · ')}
            </span>
          )}
          {hinweise.map((hinweis) => <span key={hinweis} className="ablauf-schritt-hinweis">{hinweis}</span>)}
        </span>
      </Zeile>
      {/* Neben dem Label, nicht darin: Ein Tipp auf den Topf hakt nichts ab */}
      {mitTopf && (
        <RowIconButton className="ablauf-schritt-topf" label={werkzeug.t('kochmodusWas', { schritt: titel })} onClick={({ currentTarget }) => onKochmodus(schritt, currentTarget)}>
          <TopfIcon />
        </RowIconButton>
      )}
      {zusatz && <div className="ablauf-schritt-zusatz">{zusatz}</div>}
      {schritt.ereignis && <AblaufMiseListe klappbar ereignis={schritt.ereignis} werkzeug={werkzeug} />}
    </li>
  );
}
