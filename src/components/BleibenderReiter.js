import { Activity, useState } from 'react';

/**
 * Inhalt eines Reiters: Er entsteht beim ersten Öffnen und bleibt danach erhalten. Angefangene Eingaben, laufende
 * Aufträge und geladene Daten stehen nach einem Blick in einen anderen Reiter noch da.
 *
 * Beim Verlassen räumen die Effekte darin auf, beim Zurückkommen laufen sie noch einmal (React Activity). Was nur einmal
 * geladen werden soll, merkt sich das in einem Ref.
 */
export default function BleibenderReiter({ aktiv, children }) {
  const [geoeffnet, setGeoeffnet] = useState(aktiv);
  if (aktiv && !geoeffnet) setGeoeffnet(true);
  return geoeffnet && (
    <Activity mode={aktiv ? 'visible' : 'hidden'}>
      <div>{children}</div>
    </Activity>
  );
}
