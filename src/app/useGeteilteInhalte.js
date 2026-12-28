import { useEffect, useState } from 'react';

const SCHLUESSEL = 'pendingSharedData';

/** Führt `arbeite` in dem Speicher aus, in den der Service-Worker geteilte Inhalte legt (saveToIndexedDB in service-worker.js); null, wenn es ihn nicht gibt */
function imSpeicher(modus, arbeite) {
  return new Promise((fertig) => {
    const oeffnen = indexedDB.open('recipebook-settings', 1);
    oeffnen.onerror = () => fertig(null);
    oeffnen.onsuccess = () => {
      const db = oeffnen.result;
      const ende = (ergebnis) => {
        db.close();
        fertig(ergebnis);
      };
      if (!db.objectStoreNames.contains('settings')) {
        ende(null);
        return;
      }
      const vorgang = db.transaction(['settings'], modus);
      const anfrage = arbeite(vorgang.objectStore('settings'));
      vorgang.oncomplete = () => ende(anfrage.result ?? null);
      vorgang.onerror = () => ende(null);
    };
  });
}

/**
 * Was jemand aus einer anderen App an diese geteilt hat (Web Share Target): Bilder, Titel, Text und Adresse.
 *
 * @param {boolean} vorhanden - die App wurde darüber geöffnet (useStartlinks)
 * @returns {{geteilt: {images: Array, title: string, text: string, url: string}|null, verwirf: function(): void}}
 */
export default function useGeteilteInhalte(vorhanden) {
  const [geteilt, setGeteilt] = useState(null);

  useEffect(() => {
    if (!vorhanden) return;
    imSpeicher('readonly', (speicher) => speicher.get(SCHLUESSEL)).then((daten) => {
      const { images, title = '', text = '', url = '' } = daten || {};
      const bilder = Array.isArray(images) ? images : [];
      if (bilder.length > 0 || title || text || url) setGeteilt({ images: bilder, title, text, url });
    });
  }, [vorhanden]);

  const verwirf = () => {
    setGeteilt(null);
    imSpeicher('readwrite', (speicher) => speicher.delete(SCHLUESSEL));
  };

  return { geteilt, verwirf };
}
