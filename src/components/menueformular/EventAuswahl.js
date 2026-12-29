import React, { useState } from 'react';
import { useSprache, useTexte } from '../../contexts/SpracheContext';
import { useEventName } from '../../hooks/useMenueEventText';
import allgemeinTexte from '../../i18n/texte/allgemein';
import festtafelTexte from '../../i18n/texte/festtafel';
import { eventDatum } from '../../utils/eventAnzeige';
import { sameIds } from '../../utils/guestLinkSync';
import GuestLinkConflictDialog from '../GuestLinkConflictDialog';
import CloseThinIcon from '../icons/CloseThinIcon';
import RowIconButton from '../RowIconButton';
import '../EventsPage.css';

/**
 * Wählt das Event, mit dem das Menü verknüpft wird. Haben beide schon Gäste und nicht dieselben, fragt die App, welche gelten.
 *
 * @param {object} props
 * @param {Array<object>} props.events
 * @param {string[]} props.gaeste - Gäste des Menüs
 * @param {function(object, 'event'|'menu'|'all'): void} props.onWaehle - das Event und wessen Gäste gelten
 * @param {function(): void} props.onSchliessen
 */
export default function EventAuswahl({ events, gaeste, onWaehle, onSchliessen }) {
  const t = useTexte(festtafelTexte);
  const tAllgemein = useTexte(allgemeinTexte);
  const { sprache } = useSprache();
  const eventName = useEventName();
  const [strittig, setStrittig] = useState(null);
  const waehle = (event) => {
    const imEvent = event.selectedGuestIds ?? [];
    if (imEvent.length > 0 && gaeste.length > 0 && !sameIds(imEvent, gaeste)) setStrittig(event);
    else onWaehle(event, gaeste.length > 0 && imEvent.length === 0 ? 'menu' : 'event');
  };

  return (
    <div className="events-page-container">
      <div className="events-page-header">
        <h2>{t('kalkulationVerknuepfen')}</h2>
        <RowIconButton label={tAllgemein('abbrechen')} onClick={onSchliessen}><CloseThinIcon /></RowIconButton>
      </div>
      {events.length === 0 ? (
        <div className="events-empty-state"><p>{t('keineEvents')}</p></div>
      ) : (
        <div className="events-list">
          {events.map((event) => (
            <button key={event.id} type="button" className="events-card event-auswahl" onClick={() => waehle(event)}>
              <span className="event-auswahl-name">{eventName(event)}</span>
              <span className="events-card-meta">{eventDatum(event.date, sprache)}</span>
            </button>
          ))}
        </div>
      )}
      {strittig && (
        <GuestLinkConflictDialog
          eventGuestCount={strittig.selectedGuestIds.length}
          menuGuestCount={gaeste.length}
          onChoose={(wahl) => onWaehle(strittig, wahl)}
          onCancel={() => setStrittig(null)}
        />
      )}
    </div>
  );
}
