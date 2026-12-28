import { useMemo } from 'react';
import AblaufMiseZeile from './AblaufMiseZeile';
import Button from './Button';
import { anzahlBereit, istMise } from '../utils/ablauf/miseListe';
import { ohneZitat, zeilenKennung } from '../utils/ablauf/miseZeilen';
import { useTexte } from '../contexts/SpracheContext';
import allgemeinTexte from '../i18n/texte/allgemein';
import miseTexte from '../i18n/texte/ablaufMise';
import './AblaufMiseListe.css';

/**
 * Was bei der Mise en Place bereitstehen muss, je Gericht: was schon vorbereitet ist und welche Zutaten noch gebraucht werden
 * (src/utils/ablauf/miseListe.js). Jede Zeile lässt sich abhaken, und wer das Rezept ändern darf, kann sie umbenennen und entfernen
 * (miseZeilen.js). Steht nirgends, wo die Aufgabe eine andere ist oder der Plan die Angaben dafür nicht hat.
 * @param {object} props
 * @param {object|null} props.ereignis - die Aufgabe aus `ablauf.ereignisse`
 * @param {object} props.werkzeug - siehe planTexte.js, dazu `bereitZurMise(id)` und `mise`: { erledigt, setze, benenneUm, entferne, holeZurueck }
 *   aus useMiseZeilen, darfHaken, darfAendern(recipeId), swipeIcon
 * @param {boolean} [props.klappbar] - zugeklappt, wo daneben anderes wichtiger ist
 * @param {function(string, React.ReactNode): React.ReactNode} [props.rahmen] - setzt Überschrift und Liste zusammen, statt sie nur
 *   untereinander zu stellen
 */
export default function AblaufMiseListe({ ereignis, werkzeug, klappbar = false, rahmen = null }) {
  const t = useTexte(miseTexte);
  const tAllgemein = useTexte(allgemeinTexte);
  const { bereitZurMise, titelVon, kurz, ergebnis, mise } = werkzeug;
  const id = ereignis && istMise(ereignis) ? ereignis.id : null;
  const alle = useMemo(() => (id === null ? null : bereitZurMise(id)), [id, bereitZurMise]);
  // Hat jemand alles entfernt, steht das Gericht nur noch für den da, der es zurückholen kann
  const liste = alle?.filter(({ gericht, teile, zutaten, offen, unlesbar }) => unlesbar || teile.length + zutaten.length + offen.length > 0 || mise.darfAendern(gericht));
  if (!liste || liste.length === 0) return null;

  const kennungVon = (gericht, { schluessel }) => zeilenKennung(id, gericht, schluessel);
  const anzahl = anzahlBereit(liste);
  const fertig = liste.reduce((summe, { gericht, teile, zutaten, offen }) => summe + [...teile, ...zutaten, ...offen].filter((x) => mise.erledigt.has(kennungVon(gericht, x))).length, 0);
  const vonSelbst = (gericht, { abschnitt, text, rest }) => {
    if (abschnitt) return ergebnis(abschnitt, gericht) ?? t('ergebnisVon', { schritt: kurz(abschnitt) });
    return rest ? t('rest', { zutat: text }) : text;
  };
  const zeilen = (gericht, reihen) => reihen.length > 0 && (
    <ul className="ablauf-mise-liste">
      {reihen.map((reihe) => {
        const { schluessel, eigen, abschnitt, kuehl } = reihe;
        const sonst = vonSelbst(gericht, reihe);
        const name = eigen ?? sonst;
        const kennung = kennungVon(gericht, reihe);
        return (
          <AblaufMiseZeile
            key={schluessel}
            name={name}
            vonSelbst={sonst}
            stand={abschnitt ? t(kuehl ? 'vorbereitetKuehl' : 'vorbereitet') : null}
            haken={mise.darfHaken || fertig > 0 ? { an: mise.erledigt.has(kennung), onSchalte: mise.darfHaken ? (an) => mise.setze(kennung, an) : null } : null}
            onBenenne={mise.darfAendern(gericht) ? (text) => mise.benenneUm(gericht, reihe, text, sonst) : null}
            onEntferne={() => mise.entferne(gericht, reihe, tAllgemein('entfernt', { name: ohneZitat(name) }))}
            swipeIcon={mise.swipeIcon}
          />
        );
      })}
    </ul>
  );

  const inhalt = (
    <div className="ablauf-mise">
      {liste.map(({ gericht, teile, zutaten, offen, geloescht, unlesbar }) => (
        <div key={gericht} className="ablauf-mise-gericht">
          <p className="ablauf-mise-titel">{titelVon(gericht) ?? t('ohneTitel')}</p>
          {zeilen(gericht, [...teile, ...zutaten])}
          {offen.length > 0 && <p className="ablauf-mise-text">{t('offen')}</p>}
          {zeilen(gericht, offen)}
          {unlesbar && <p className="ablauf-mise-text">{t('unlesbar')}</p>}
          {geloescht.length > 0 && mise.darfAendern(gericht) && (
            <Button variant="ghost" className="ablauf-mise-zurueck" onClick={() => mise.holeZurueck(gericht, geloescht)}>{t('zurueckholen', { anzahl: geloescht.length })}</Button>
          )}
        </div>
      ))}
      {liste.some(({ teile, zutaten }) => teile.length > 0 && zutaten.length > 0) && <p className="ablauf-mise-text">{t('herkunft')}</p>}
      {liste.some(({ gericht }) => mise.darfAendern(gericht)) && <p className="ablauf-mise-text">{t('gemerkt')}</p>}
    </div>
  );
  if (klappbar) {
    return (
      <details className="ablauf-mise-klapp">
        <summary>{fertig > 0 ? t('bereitFertig', { fertig, anzahl }) : t('bereitAnzahl', { anzahl })}</summary>
        {inhalt}
      </details>
    );
  }
  return rahmen ? rahmen(t('bereit'), inhalt) : inhalt;
}
