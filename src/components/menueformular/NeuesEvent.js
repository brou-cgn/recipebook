import React, { Activity, useState } from 'react';
import DrinkManagementPage from '../DrinkManagementPage';
import EventForm from '../EventForm';

/**
 * Legt ein Event für die Mengenkalkulation an. Von dort geht es auch in die Getränkeverwaltung; was im Event schon eingetragen ist, bleibt
 * währenddessen stehen.
 *
 * @param {object} props - was hier nicht steht (Rezepte, Getränke, Nutzer), geht an beide Seiten
 * @param {object} props.anfang - was vom Menü schon feststeht
 * @param {Array<object>} props.guestProfiles
 * @param {boolean} [props.customDrinksLoaded]
 * @param {function(string): void} props.onGespeichert
 * @param {function(): void} props.onAbbrechen
 */
export default function NeuesEvent({ anfang, guestProfiles, customDrinksLoaded, onGespeichert, onAbbrechen, ...daten }) {
  const [getraenke, setGetraenke] = useState(false);
  return (
    <>
      <Activity mode={getraenke ? 'hidden' : 'visible'}>
        <EventForm
          {...daten}
          guestProfiles={guestProfiles}
          initialEvent={anfang}
          onSaved={onGespeichert}
          onCancel={onAbbrechen}
          onManageDrinks={() => setGetraenke(true)}
        />
      </Activity>
      {getraenke && <DrinkManagementPage {...daten} customDrinksLoaded={customDrinksLoaded} onBack={() => setGetraenke(false)} />}
    </>
  );
}
