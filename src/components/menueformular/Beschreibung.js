import React from 'react';
import { useTexte } from '../../contexts/SpracheContext';
import festtafelTexte from '../../i18n/texte/festtafel';
import { fuzzyFilter } from '../../utils/fuzzySearch';
import { getGuestDisplayName } from '../../utils/guestPreferences';
import DeleteRowButton from '../DeleteRowButton';
import Suche, { MAX_TREFFER } from './Suche';

/**
 * Beschreibung des Menüs, darüber die Gäste, für die es ist.
 *
 * @param {object} props
 * @param {object} props.werte
 * @param {function(string, *): void} props.setze
 * @param {Array<object>} props.guests
 * @param {function(string): void} props.onNimmAuf
 * @param {function(string, string): void} props.onEntferne - id und Name
 */
export default function Beschreibung({ werte: { description, descriptionGuestIds }, setze, guests, onNimmAuf, onEntferne }) {
  const t = useTexte(festtafelTexte);
  const nameVon = (guest) => getGuestDisplayName(guest) || t('unbenannterGast');
  const finde = (text) => fuzzyFilter(guests.filter(({ id }) => !descriptionGuestIds.includes(id)), text, nameVon)
    .slice(0, MAX_TREFFER)
    .map((guest) => ({ key: guest.id, name: nameVon(guest) }));

  return (
    <div className="form-group">
      <label htmlFor="menuDescription">{t('beschreibung')}</label>
      <div className="menu-description-field">
        {descriptionGuestIds.length > 0 && (
          <div className="menu-description-guest-pills">
            {descriptionGuestIds.map((id) => {
              const name = nameVon(guests.find((guest) => guest.id === id));
              return (
                <span key={id} className="menu-description-guest-pill delete-row-hover-target">
                  {name}
                  <DeleteRowButton itemName={name} onClick={() => onEntferne(id, name)} />
                </span>
              );
            })}
          </div>
        )}
        <Suche
          className="menu-description-guest-search"
          feldKlasse="menu-description-guest-search-input"
          platzhalter={t('gaesteSuchen')}
          leer={t('keineGaeste')}
          finde={finde}
          onWaehle={({ key }) => onNimmAuf(key)}
        />
        <textarea
          id="menuDescription"
          className="menu-description-textarea"
          value={description}
          onChange={(e) => setze('description', e.target.value)}
          placeholder={t('beschreibungPlatzhalter')}
          rows="3"
        />
      </div>
    </div>
  );
}
