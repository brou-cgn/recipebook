import React, { useEffect, useRef, useState } from 'react';
import KiEingabeOverlay from './KiEingabeOverlay';
import { analysiereWeinUrl } from '../utils/weinAnalyseService';
import { httpUrlAusEingabe } from '../utils/importUrl';
import { useTexte } from '../contexts/SpracheContext';
import getraenkeTexte from '../i18n/texte/getraenke';

// Wie im Rezeptformular (RecipeForm, hasFormFab): bis zu dieser Breite übernimmt der runde Button „Weiter“.
const TABLET_BREAKPOINT = 768;
const hatFormularFab = () => window.innerWidth <= TABLET_BREAKPOINT;

// Ein Link hat keine Zeilenumbrüche; eingefügte Umbrüche (z. B. aus geteiltem Text) werden zu Leerzeichen.
const ohneUmbrueche = (wert) => wert.replace(/[\r\n]+/g, ' ');

/**
 * Wein oder Sekt über einen Weblink bestimmen (Getränkeverwaltung). Aufbau und Bedienung wie „Rezept mit KI
 * bearbeiten“ (RecipeVersionDescribe im Rezeptformular): Formular unscharf dahinter, Link in der Pille am unteren
 * Rand, der runde Button der Seite ist „Weiter“ (continueRef): ohne Link zurück zum Formular, mit Link analysieren.
 * Ohne runden Button (Desktop) steht „Analysieren“ in der Pille.
 * Ein erkannter Wein geht an onErgebnis; das Formular übernimmt ihn (uebernimmWeinAnalyse in
 * src/utils/weinAngaben.js), die Person prüft und speichert selbst. Ohne erkannten Wein und bei Fehlern
 * bleibt die Eingabe offen, damit ein anderer Link probiert werden kann.
 *
 * @param {Object} props
 * @param {string} [props.initialUrl] - der gespeicherte Weblink des Getränks
 * @param {Function} props.onCancel
 * @param {(analyse: Object) => void} props.onErgebnis
 * @param {{current: ?Function}} [props.continueRef] - bekommt die Weiter-Aktion für den runden Button
 * @param {(hatText: boolean) => void} [props.onHasTextChange] - meldet, ob ein Link eingetragen ist
 * @param {() => boolean} [props.hasFab]
 */
function WeinAnalyseEingabe({ initialUrl = '', onCancel, onErgebnis, continueRef, onHasTextChange, hasFab = hatFormularFab }) {
  const t = useTexte(getraenkeTexte);
  const [url, setUrl] = useState(() => ohneUmbrueche(initialUrl));
  const [fehler, setFehler] = useState('');
  const [laeuft, setLaeuft] = useState(false);
  // Nach dem Schließen kommt eine späte Antwort nicht mehr ins Formular. Beim Einhängen wieder auf true setzen:
  // StrictMode hängt im Dev-Modus einmal aus und wieder ein, sonst bliebe es false und jedes Ergebnis fiele weg.
  const offenRef = useRef(true);
  useEffect(() => {
    offenRef.current = true;
    return () => { offenRef.current = false; };
  }, []);

  const hatText = url.trim().length > 0;
  useEffect(() => {
    onHasTextChange?.(hatText);
    return () => onHasTextChange?.(false);
  }, [hatText]); // eslint-disable-line react-hooks/exhaustive-deps

  const starten = async () => {
    if (laeuft) return;
    if (!hatText) {
      setFehler(t('weinAnalyseFehlerLeer'));
      return;
    }
    const adresse = httpUrlAusEingabe(url);
    if (!adresse) {
      setFehler(t('weinAnalyseFehlerUngueltig'));
      return;
    }
    setFehler('');
    setLaeuft(true);
    try {
      const analyse = await analysiereWeinUrl(adresse);
      if (!offenRef.current) return;
      if (!analyse?.erkannt) {
        setFehler(t('weinAnalyseNichtErkannt'));
        setLaeuft(false);
        return;
      }
      onErgebnis({ ...analyse, url: analyse.url || adresse });
    } catch (error) {
      if (!offenRef.current) return;
      setFehler(t(`analyseFehler_${error?.grund || 'allgemein'}`));
      setLaeuft(false);
    }
  };

  // Runder Button: ohne Link zurück zum Formular, mit Link analysieren (wie im Rezeptformular).
  const weiter = () => {
    if (laeuft) return;
    if (hatText) starten();
    else onCancel();
  };

  useEffect(() => {
    if (!continueRef) return undefined;
    continueRef.current = weiter;
    return () => { continueRef.current = null; };
  });

  return (
    <KiEingabeOverlay
      dialogLabel={t('weinAnalyseTitel')}
      feldLabel={t('weblink')}
      platzhalter={t('weinAnalysePlatzhalter')}
      text={url}
      onTextChange={(wert) => {
        setUrl(ohneUmbrueche(wert));
        if (fehler) setFehler('');
      }}
      hinweis={fehler || (laeuft ? t('weinAnalyseLaeuft') : '')}
      hinweisIstFehler={Boolean(fehler)}
      beschaeftigt={laeuft}
      hasFab={hasFab}
      imFormular
      weiterLabel={t('weinAnalyseStarten')}
      onWeiter={starten}
      onSubmit={starten}
      onCancel={onCancel}
      enterSendet
      feldAttribute={{
        inputMode: 'url',
        enterKeyHint: 'go',
        autoCapitalize: 'none',
        autoCorrect: 'off',
        autoComplete: 'off',
        spellCheck: false,
      }}
    />
  );
}

export default WeinAnalyseEingabe;
