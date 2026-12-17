import React, { useEffect, useRef, useState } from 'react';
import './ModalOverlay.css';
import './WebImportModal.css';
import Button from './Button';
import RowIconButton from './RowIconButton';
import CloseThinIcon from './icons/CloseThinIcon';
import { analysiereWeinUrl } from '../utils/weinAnalyseService';
import { httpUrlAusEingabe } from '../utils/importUrl';
import { useTexte } from '../contexts/SpracheContext';
import getraenkeTexte from '../i18n/texte/getraenke';
import allgemeinTexte from '../i18n/texte/allgemein';

/**
 * Wein oder Sekt über einen Weblink bestimmen (Getränkeverwaltung). Aufbau wie der Rezept-Webimport
 * (WebImportModal.js): Adressfeld, Abbrechen links, „Analysieren“ rechts. Anders als dort läuft die Analyse
 * nicht im Hintergrund: Sie dauert wenige Sekunden, und das Ergebnis gehört in das offene Formular.
 * Ein erkannter Wein geht an onErgebnis; das Formular übernimmt ihn (uebernimmWeinAnalyse in
 * src/utils/weinAngaben.js), die Person prüft und speichert selbst. Ohne erkannten Wein und bei Fehlern
 * bleibt das Fenster offen, damit ein anderer Link probiert werden kann.
 */
function WeinAnalyseModal({ initialUrl = '', onCancel, onErgebnis }) {
  const t = useTexte(getraenkeTexte);
  const tAllgemein = useTexte(allgemeinTexte);
  const [url, setUrl] = useState(initialUrl);
  const [fehler, setFehler] = useState('');
  const [laeuft, setLaeuft] = useState(false);
  // Nach dem Schließen kommt eine späte Antwort nicht mehr ins Formular. Beim Einhängen wieder auf true setzen:
  // StrictMode hängt im Dev-Modus einmal aus und wieder ein, sonst bliebe es false und jedes Ergebnis fiele weg.
  const offenRef = useRef(true);
  useEffect(() => {
    offenRef.current = true;
    return () => { offenRef.current = false; };
  }, []);

  const starten = async () => {
    if (laeuft) return;
    if (!url.trim()) {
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

  return (
    <div className="modal-overlay">
      <div className="web-import-modal" role="dialog" aria-modal="true" aria-labelledby="weinAnalyseTitel">
        <div className="web-import-modal-header">
          <h2 id="weinAnalyseTitel">{t('weinAnalyseTitel')}</h2>
          <RowIconButton label={tAllgemein('schliessen')} onClick={onCancel}>
            <CloseThinIcon />
          </RowIconButton>
        </div>

        <div className="web-import-modal-content">
          <div className="url-input-section">
            <p className="web-import-instructions">{t('weinAnalyseAnleitung')}</p>

            <div className="url-input-container">
              <label htmlFor="weinAnalyseUrl">{t('weblink')}</label>
              <input
                type="url"
                inputMode="url"
                id="weinAnalyseUrl"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder={t('weinAnalyseBeispiel')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    starten();
                  }
                }}
                autoComplete="off"
                disabled={laeuft}
                autoFocus
              />
            </div>

            <div className="url-input-hint" role="status">
              <p>{laeuft ? t('weinAnalyseLaeuft') : t('weinAnalyseTippPruefen')}</p>
            </div>
          </div>

          {fehler && (
            <div className="web-import-error" role="alert">
              {fehler}
            </div>
          )}
        </div>

        <div className="web-import-modal-actions">
          <Button onClick={onCancel}>
            {tAllgemein('abbrechen')}
          </Button>
          <Button variant="primary" onClick={starten} loading={laeuft}>
            {t('weinAnalyseStarten')}
          </Button>
        </div>
      </div>
    </div>
  );
}

export default WeinAnalyseModal;
