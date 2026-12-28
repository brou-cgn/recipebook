import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_BUTTON_ICONS, getButtonIcons, getEffectiveIcon } from '../utils/customLists';
import { defaultButtonIcon } from '../utils/defaultButtonIcons';
import { gemerkteIcons } from '../utils/iconSpeicher';
import useDarkMode from './useDarkMode';

/**
 * Icons der Knöpfe aus „Bilder & Icons“. Der erste Render nimmt, was dieses Gerät schon kennt, und wartet
 * nicht auf Firestore: Sonst zeigt jede Ansicht beim Öffnen kurz die Standard-Symbole (Tech-Check P13).
 * Danach gelten die abgeglichenen Icons.
 *
 * @returns {{
 *   icons: Object<string, string>,
 *   icon: (key: string) => string,
 *   isDarkMode: boolean,
 *   geladen: boolean,
 * }} `icon(key)` liefert das Icon passend zu Hell- und Dunkelmodus, für ein geleertes das Standard-Symbol;
 *   `geladen` ist false, solange nur die Standards bekannt sind (erster Start auf diesem Gerät)
 */
export default function useButtonIcons() {
  const isDarkMode = useDarkMode();
  const [icons, setIcons] = useState(() => gemerkteIcons()?.icons ?? { ...DEFAULT_BUTTON_ICONS });
  const [geladen, setGeladen] = useState(() => gemerkteIcons() !== null);

  useEffect(() => {
    let aktiv = true;
    const lade = async () => {
      try {
        const geladene = await getButtonIcons();
        if (aktiv) setIcons(geladene);
      } catch (error) {
        console.error('Error loading button icons:', error);
      }
      if (aktiv) setGeladen(true);
    };
    lade();
    return () => {
      aktiv = false;
    };
  }, []);

  const icon = useCallback(
    (key) => getEffectiveIcon(icons, key, isDarkMode) || defaultButtonIcon(key, isDarkMode),
    [icons, isDarkMode]
  );
  return { icons, icon, isDarkMode, geladen };
}
