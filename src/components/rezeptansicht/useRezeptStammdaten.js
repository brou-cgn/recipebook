import { useEffect, useState } from 'react';
import { getCustomLists } from '../../utils/customLists';
import { DEFAULT_PRINT_FORMATS } from '../../utils/print/printFormats';
import { getPrintFormats } from '../../utils/printFormatsFirestore';

/**
 * Was die Rezeptansicht aus den Einstellungen braucht. Die Druckformate liegen schon vor dem Tipp auf „Drucken“ bereit: Safari öffnet das
 * Druckfenster nur, solange der Tipp noch gilt.
 */
export default function useRezeptStammdaten() {
  const [stammdaten, setStammdaten] = useState({
    einheiten: [], kulinarikSymbole: {}, umrechnung: [], druckformate: DEFAULT_PRINT_FORMATS,
  });

  useEffect(() => {
    let aktiv = true;
    const merke = (felder) => { if (aktiv) setStammdaten((bisher) => ({ ...bisher, ...felder })); };
    const lade = async () => {
      const listen = await getCustomLists();
      merke({ einheiten: listen.portionUnits || [], kulinarikSymbole: listen.cuisineIcons || {}, umrechnung: listen.conversionTable || [] });
      const druckformate = await getPrintFormats();
      if (druckformate?.length > 0) merke({ druckformate });
    };
    lade().catch(() => {});
    return () => { aktiv = false; };
  }, []);

  return stammdaten;
}
