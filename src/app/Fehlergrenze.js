import React from 'react';
import Button from '../components/Button';
import { useTexte } from '../contexts/SpracheContext';
import appMeldungenTexte from '../i18n/texte/appMeldungen';
import bereicheTexte from '../i18n/texte/bereiche';
import { melde } from '../utils/fehlerMeldung';
import { ladeSeiteNeu } from '../utils/seiteNeuLaden';
import './Fehlergrenze.css';

// Kommt ein Teil der App nicht an (kein Netz, oder ein Deploy hat ihn ersetzt), meldet Vite den Fehler erst hier und wirft ihn dann
const nichtGeladen = new WeakSet();
window.addEventListener('vite:preloadError', ({ payload }) => nichtGeladen.add(payload));

function Meldung({ ladefehler, onKochbuch }) {
  const t = useTexte(appMeldungenTexte);
  const tb = useTexte(bereicheTexte);
  return (
    <div className="fehlergrenze" role="alert">
      <h2>{t(ladefehler ? 'teilNichtGeladen' : 'ansichtKaputt')}</h2>
      <p>{t(ladefehler ? 'teilNichtGeladenText' : 'ansichtKaputtText')}</p>
      <div className="fehlergrenze__knoepfe">
        {onKochbuch && (
          <Button variant={ladefehler ? 'secondary' : 'primary'} onClick={onKochbuch}>
            {t('bereichOeffnen', { bereich: tb('kochbuch') })}
          </Button>
        )}
        {/* Nach einem Fehler in der Ansicht hilft Neuladen nicht: Es führte genau dorthin zurück (useWiederherstellung) */}
        {(ladefehler || !onKochbuch) && <Button variant="primary" onClick={ladeSeiteNeu}>{t('neuLaden')}</Button>}
      </div>
    </div>
  );
}

/**
 * Fängt ab, was beim Zeichnen schiefgeht, und zeigt stattdessen eine Meldung mit einem Weg heraus. Ohne sie nimmt React die ganze App
 * von der Seite, und sie bleibt weiß (Tech-Check P74). Was hier ankommt, meldet sie (Tech-Check M29).
 *
 * @param {object} props
 * @param {string} [props.ort] - wo man gerade ist (`nav.ort`): Geht es woanders weiter, verschwindet die Meldung
 * @param {function(): void} [props.onKochbuch] - führt ins Kochbuch; fehlt es, bleibt nur Neuladen
 * @param {React.ReactNode} props.children
 */
export default class Fehlergrenze extends React.Component {
  state = { fehler: false };

  static getDerivedStateFromError(fehler) {
    return { fehler: true, ladefehler: nichtGeladen.has(fehler) };
  }

  componentDidCatch(fehler) {
    melde('absturz', fehler);
  }

  componentDidUpdate({ ort }) {
    if (this.state.fehler && ort !== this.props.ort) this.setState({ fehler: false });
  }

  render() {
    if (!this.state.fehler) return this.props.children;
    return <Meldung ladefehler={this.state.ladefehler} onKochbuch={this.props.onKochbuch} />;
  }
}
