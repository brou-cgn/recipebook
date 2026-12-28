import React, { useMemo } from 'react';
import BottomNavigation from '../components/BottomNavigation';
import { useTexte } from '../contexts/SpracheContext';
import bereicheTexte from '../i18n/texte/bereiche';

const REITER = [
  { key: 'home', textKey: 'kueche', view: 'startseite' },
  { key: 'recipes', textKey: 'kochbuch', view: 'recipes' },
  { key: 'menus', textKey: 'festtafel', view: 'menus' },
  { key: 'atelier', textKey: 'atelier', view: 'tagesmenu' },
  { key: 'chef', textKey: 'chefkoch', view: 'kueche' },
];
// Zu welchem Reiter ein Bereich gehört; alle anderen zum Kochbuch
const REITER_VON = {
  startseite: 'home',
  menus: 'menus',
  tagesmenu: 'atelier',
  atelierCategorySelection: 'atelier',
  groups: 'atelier',
  kueche: 'chef',
  appCalls: 'chef',
  meineKuechenstars: 'chef',
  eventplanung: 'chef',
};

/**
 * Untere Leiste mit den fünf Bereichen der App.
 * @param {object} props
 * @param {string} props.currentView
 * @param {boolean} props.sichtbar - false: Sie ist nach unten hinausgeschoben, etwa in den Events
 * @param {function(string): void} props.onWechsel - bekommt den Bereich
 * @param {function(): boolean} props.onAtelier - vor dem Atelier; true, wenn sich davor etwas anderes geöffnet hat
 * @param {number} props.wartendeImporte - Zähler am Kochbuch
 * @param {number} props.anfragen - Zähler am Chefkoch
 */
export default function UntereLeiste({ currentView, sichtbar, onWechsel, onAtelier, wartendeImporte, anfragen }) {
  const t = useTexte(bereicheTexte);
  const tabs = useMemo(() => REITER.map((reiter) => ({ ...reiter, label: t(reiter.textKey) })), [t]);
  const badgeCounts = useMemo(() => ({ recipes: wartendeImporte, chef: anfragen }), [wartendeImporte, anfragen]);
  const aktiv = REITER_VON[currentView] || 'recipes';

  const waehle = ({ key, view }) => {
    if (key === 'atelier' && onAtelier()) return;
    if (key === aktiv) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    onWechsel(view);
    window.scrollTo(0, 0);
  };

  return <BottomNavigation tabs={tabs} activeKey={aktiv} isVisible={sichtbar} onSelect={waehle} badgeCounts={badgeCounts} />;
}
