import React, { useState } from 'react';
import { useTexte } from '../../contexts/SpracheContext';
import usePflichtfelder from '../../hooks/usePflichtfelder';
import allgemeinTexte from '../../i18n/texte/allgemein';
import festtafelTexte from '../../i18n/texte/festtafel';
import { abschnittAnzeige, getSavedSections, saveSectionNames } from '../../utils/menuSections';
import Button from '../Button';

/**
 * Neuer Abschnitt: einer der bekannten Namen oder ein eigener. Den merkt sich das Gerät fürs nächste Mal.
 *
 * @param {object} props
 * @param {Array<object>} props.sections - ein Name kommt nur einmal vor
 * @param {function(string): void} props.onNeu
 */
export default function NeuerAbschnitt({ sections, onNeu }) {
  const t = useTexte(festtafelTexte);
  const tAllgemein = useTexte(allgemeinTexte);
  const [bekannte] = useState(getSavedSections);
  const [text, setText] = useState('');
  const name = text.trim();
  // Auch der übersetzte Name ist vergeben
  const vergeben = sections.flatMap((abschnitt) => [abschnitt.name, abschnittAnzeige(abschnitt.name, t)]).map((wort) => wort.toLowerCase());
  const gibtEs = (gesucht) => vergeben.includes(gesucht.toLowerCase());
  const { pruefe, feldProps, feldFehler } = usePflichtfelder({ newSectionName: !name || gibtEs(name) });
  const fuegeHinzu = () => {
    if (!pruefe()) return;
    saveSectionNames([name]);
    onNeu(name);
  };

  return (
    <div className="new-section-input">
      <div className="section-quick-select">
        <label>{t('vordefinierteAbschnitte')}</label>
        <div className="quick-select-buttons">
          {bekannte.map((bekannter) => (
            <Button key={bekannter} onClick={() => onNeu(bekannter)} disabled={gibtEs(bekannter)}>{abschnittAnzeige(bekannter, t)}</Button>
          ))}
        </div>
      </div>
      <div className="custom-section-input">
        <label>{t('eigenerName')}</label>
        <div className="input-with-button">
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t('abschnittBeispiel')}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              e.preventDefault(); // sonst speichert Enter das Menü
              fuegeHinzu();
            }}
            {...feldProps('newSectionName')}
          />
          <Button onClick={fuegeHinzu}>{tAllgemein('hinzufuegen')}</Button>
        </div>
        {feldFehler('newSectionName', t(name ? 'abschnittDoppelt' : 'abschnittsnameFehlt'))}
      </div>
    </div>
  );
}
