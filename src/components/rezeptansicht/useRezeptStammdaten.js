import { useEffect, useState } from 'react';
import { getCustomLists } from '../../utils/customLists';
import { DEFAULT_PRINT_FORMATS } from '../../utils/print/printFormats';
import { getPrintFormats } from '../../utils/printFormatsFirestore';
import { ladeKategorieBilder } from '../../utils/rezeptBilder';

/**
 * Was die Rezeptansicht aus den Einstellungen braucht. Die Druckformate liegen schon vor dem Tipp auf „Drucken“ bereit: Safari öffnet das
 * Druckfenster nur, solange der Tipp noch gilt.
 *
 * `bilderGeprueft` heißt: Die Kategoriebilder sind da, oder der Versuch ist gescheitert. Vorher bleiben die Knöpfe auf dem Rezeptbild
 * unsichtbar, sonst wechselten sie vor den Augen ihr Symbol (über einem Kategoriebild gilt ein anderes als über einem Foto).
 *
 * @param {boolean} [isSharedView] - Ohne Anmeldung kommen die Kategoriebilder mit den Rezepten (rezeptBilder.js)
 */
export default function useRezeptStammdaten(isSharedView) {
  const [stammdaten, setStammdaten] = useState({
    einheiten: [], kulinarikSymbole: {}, umrechnung: [], druckformate: DEFAULT_PRINT_FORMATS, bilderGeprueft: false,
  });

  useEffect(() => {
    let aktiv = true;
    const merke = (felder) => { if (aktiv) setStammdaten((bisher) => ({ ...bisher, ...felder })); };
    const ladeEinstellungen = async () => {
      const listen = await getCustomLists();
      merke({ einheiten: listen.portionUnits || [], kulinarikSymbole: listen.cuisineIcons || {}, umrechnung: listen.conversionTable || [] });
      const druckformate = await getPrintFormats();
      if (druckformate?.length > 0) merke({ druckformate });
    };
    const ladeBilder = async () => {
      if (!isSharedView) await ladeKategorieBilder();
      merke({ bilderGeprueft: true });
    };
    ladeEinstellungen().catch(() => {});
    ladeBilder();
    return () => { aktiv = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return stammdaten;
}
