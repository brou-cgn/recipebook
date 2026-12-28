import { useEffect, useState } from 'react';
import { getDarkModePreference } from '../utils/customLists';

/**
 * Ob die App gerade dunkel ist. Folgt dem Umschalten in den Einstellungen und, bei „Automatisch“, dem Gerät
 * (Ereignis darkModeChange aus utils/devicePreferences.js).
 * @returns {boolean}
 */
export default function useDarkMode() {
  const [isDarkMode, setIsDarkMode] = useState(getDarkModePreference);
  useEffect(() => {
    const beiWechsel = (ereignis) => setIsDarkMode(ereignis.detail.isDark);
    window.addEventListener('darkModeChange', beiWechsel);
    return () => window.removeEventListener('darkModeChange', beiWechsel);
  }, []);
  return isDarkMode;
}
