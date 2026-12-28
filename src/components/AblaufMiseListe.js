import { useMemo } from 'react';
import { anzahlBereit, istMise } from '../utils/ablauf/miseListe';
import { useTexte } from '../contexts/SpracheContext';
import miseTexte from '../i18n/texte/ablaufMise';
import './AblaufMiseListe.css';

/**
 * Was bei der Mise en Place bereitstehen muss, je Gericht: was schon vorbereitet ist und welche Zutaten noch gebraucht werden
 * (src/utils/ablauf/miseListe.js). Steht nirgends, wo die Aufgabe eine andere ist oder der Plan die Angaben dafür nicht hat.
 * @param {object} props
 * @param {object|null} props.ereignis - die Aufgabe aus `ablauf.ereignisse`
 * @param {object} props.werkzeug - siehe planTexte.js, dazu `bereitZurMise(id)`
 * @param {boolean} [props.klappbar] - zugeklappt, wo daneben anderes wichtiger ist
 * @param {function(string, React.ReactNode): React.ReactNode} [props.rahmen] - setzt Überschrift und Liste zusammen, statt sie nur
 *   untereinander zu stellen
 */
export default function AblaufMiseListe({ ereignis, werkzeug, klappbar = false, rahmen = null }) {
  const t = useTexte(miseTexte);
  const { bereitZurMise, titelVon, kurz, ergebnis } = werkzeug;
  const id = ereignis && istMise(ereignis) ? ereignis.id : null;
  const liste = useMemo(() => (id === null ? null : bereitZurMise(id)), [id, bereitZurMise]);
  if (!liste || liste.length === 0) return null;

  const inhalt = (
    <div className="ablauf-mise">
      {liste.map(({ gericht, teile, zutaten, offen, unlesbar }) => (
        <div key={gericht} className="ablauf-mise-gericht">
          <p className="ablauf-mise-titel">{titelVon(gericht) ?? t('ohneTitel')}</p>
          {teile.length + zutaten.length > 0 && (
            <ul className="ablauf-mise-liste">
              {teile.map(({ abschnitt, kuehl }) => (
                <li key={abschnitt.id} className="ablauf-mise-teil">
                  {ergebnis(abschnitt, gericht) ?? t('ergebnisVon', { schritt: kurz(abschnitt) })}
                  {' '}
                  <span className="ablauf-mise-stand">{t(kuehl ? 'vorbereitetKuehl' : 'vorbereitet')}</span>
                </li>
              ))}
              {zutaten.map(({ text, rest }, i) => <li key={`${i}|${text}`}>{rest ? t('rest', { zutat: text }) : text}</li>)}
            </ul>
          )}
          {offen.length > 0 && <p className="ablauf-mise-text">{t('offen', { liste: offen.join(', ') })}</p>}
          {unlesbar && <p className="ablauf-mise-text">{t('unlesbar')}</p>}
        </div>
      ))}
      {liste.some(({ teile, zutaten }) => teile.length > 0 && zutaten.length > 0) && <p className="ablauf-mise-text">{t('herkunft')}</p>}
    </div>
  );
  if (klappbar) {
    return (
      <details className="ablauf-mise-klapp">
        <summary>{t('bereitAnzahl', { anzahl: anzahlBereit(liste) })}</summary>
        {inhalt}
      </details>
    );
  }
  return rahmen ? rahmen(t('bereit'), inhalt) : inhalt;
}
