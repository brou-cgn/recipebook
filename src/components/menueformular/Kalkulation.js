import React, { useState } from 'react';
import { useTexte } from '../../contexts/SpracheContext';
import { useEventName } from '../../hooks/useMenueEventText';
import allgemeinTexte from '../../i18n/texte/allgemein';
import festtafelTexte from '../../i18n/texte/festtafel';
import { zeigeHinweis } from '../../utils/hinweis';
import Button from '../Button';

/**
 * Die Mengenkalkulation für Getränke: das verknüpfte Event, oder die Wege zu einem.
 *
 * @param {object} props
 * @param {boolean} props.verknuepft
 * @param {object} props.event - aus useVerknuepftesEvent
 * @param {function(): void} props.onWaehle - ein vorhandenes Event
 * @param {function(string[]): void} props.onNeu - ein neues, mit diesen Getränken
 */
export default function Kalkulation({ verknuepft, event: { event, laedt, loese, bereiteVor }, onWaehle, onNeu }) {
  const t = useTexte(festtafelTexte);
  const tAllgemein = useTexte(allgemeinTexte);
  const eventName = useEventName();
  const [bereitetVor, setBereitetVor] = useState(false);
  const erstelle = async () => {
    setBereitetVor(true);
    try {
      onNeu(await bereiteVor());
    } catch (err) {
      console.error('[MenuForm] Neue Kalkulation nicht vorbereitet:', err);
      zeigeHinweis(tAllgemein('fehlerAllgemein'), { art: 'fehler' });
    } finally {
      setBereitetVor(false);
    }
  };

  return (
    <div className="form-group">
      <label>{t('mengenkalkulation')}</label>
      {verknuepft ? (
        <div className="menu-event-linked">
          <p className="menu-event-linked-name">{laedt ? t('laedtKurz') : (event && eventName(event)) || t('eventFehlt')}</p>
          <div className="menu-drinks-link-actions">
            <Button onClick={onWaehle}>{t('kalkulationAendern')}</Button>
            <Button onClick={loese}>{t('kalkulationEntfernen')}</Button>
          </div>
        </div>
      ) : (
        <div className="menu-drinks-link-actions">
          <Button onClick={onWaehle}>{t('kalkulationVerknuepfen')}</Button>
          <Button onClick={erstelle} loading={bereitetVor}>{t(bereitetVor ? 'wirdVorbereitet' : 'kalkulationErstellen')}</Button>
        </div>
      )}
    </div>
  );
}
