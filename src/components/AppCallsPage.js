import { useState } from 'react';
import './Settings.css';
import { UnterseiteKopf } from './Unterseite';
import './AppCallsPage.css';
import BleibenderReiter from './BleibenderReiter';
import { AppAufrufeTab, RezeptAufrufeTab } from './kuechenbetrieb/AufrufeTab';
import FehlendeIdsTab from './kuechenbetrieb/FehlendeIdsTab';
import InspirationslistenTab from './kuechenbetrieb/InspirationslistenTab';
import KulinariktypenTab from './kuechenbetrieb/KulinariktypenTab';
import NaehrwertTab from './kuechenbetrieb/NaehrwertTab';
import OhneLinkTab from './kuechenbetrieb/OhneLinkTab';
import StandardbegriffeTab from './kuechenbetrieb/StandardbegriffeTab';
import NutzungTabelle from './NutzungTabelle';
import useStandardbegriffe from '../hooks/useStandardbegriffe';
import { istModeration, KUECHENBETRIEB_TABS } from '../utils/kuechenbetriebTabs';

// In der Reihenfolge der Knöpfe. `ausKueche`: Diese Reiter öffnet auch der Knopf in der Küche (Recht kuecheFab), dann ohne
// die übrigen. `begriffe`: braucht die Standardbegriffe für die Zuordnung der Zutaten.
const REITER = [
  { id: KUECHENBETRIEB_TABS.APP, titel: 'App-Aufrufe', Inhalt: AppAufrufeTab },
  { id: KUECHENBETRIEB_TABS.RECIPE, titel: 'Rezeptaufrufe', Inhalt: RezeptAufrufeTab },
  // Die Nutzungszähler lesen nur Admins und Moderatoren (firestore.rules nutzungTage), auch nicht andere Rollen mit appCalls
  { id: KUECHENBETRIEB_TABS.NUTZUNG, titel: 'Nutzung', Inhalt: NutzungTabelle, darf: istModeration },
  { id: KUECHENBETRIEB_TABS.NOLINK, titel: 'Rezepte ohne Link', Inhalt: OhneLinkTab },
  { id: KUECHENBETRIEB_TABS.NAEHRWERT, titel: 'Nährwertberechnungen', Inhalt: NaehrwertTab, ausKueche: true, begriffe: true },
  { id: KUECHENBETRIEB_TABS.MISSING_INGREDIENT_IDS, titel: 'Fehlende Zutaten-IDs', Inhalt: FehlendeIdsTab, ausKueche: true, begriffe: true },
  { id: KUECHENBETRIEB_TABS.KULINARIKTYPEN, titel: 'Kulinariktypen', Inhalt: KulinariktypenTab, ausKueche: true },
  { id: KUECHENBETRIEB_TABS.STANDARDEINHEITEN, titel: 'Standardeinheiten/-adjektive', Inhalt: StandardbegriffeTab, begriffe: true },
  { id: KUECHENBETRIEB_TABS.KOCHATELIER, titel: 'Kochateliereinstellungen', Inhalt: InspirationslistenTab },
];

function sichtbareReiter(currentUser, visibleTabs) {
  const ausKueche = currentUser?.kuecheFab && Array.isArray(visibleTabs)
    ? REITER.filter((reiter) => reiter.ausKueche && visibleTabs.includes(reiter.id))
    : [];
  if (ausKueche.length > 0) return ausKueche;
  if (!currentUser?.appCalls) return [];
  return REITER.filter(({ darf }) => !darf || darf(currentUser));
}

/**
 * Küchenbetrieb: Protokolle und Pflege der Rezepte, je Reiter eine Komponente in ./kuechenbetrieb. Ein Reiter lädt seine
 * Daten beim ersten Öffnen und bleibt danach erhalten.
 *
 * @param {string} [props.activeTab] - offener Reiter; ohne `onActiveTabChange` nur der am Anfang
 * @param {string[]|null} [props.visibleTabs] - Reiter, auf die der Knopf in der Küche die Seite beschränkt
 */
export default function AppCallsPage({
  onBack, currentUser, recipes = [], onUpdateRecipe, onSelectRecipe, activeTab, onActiveTabChange, visibleTabs, allUsers = [],
}) {
  const [eigener, setEigener] = useState(activeTab ?? KUECHENBETRIEB_TABS.APP);
  const gewaehlt = onActiveTabChange ? activeTab : eigener;
  const waehle = onActiveTabChange ?? setEigener;
  const sichtbar = sichtbareReiter(currentUser, visibleTabs);
  const aktiv = sichtbar.find(({ id }) => id === gewaehlt) || sichtbar[0];
  const standardbegriffe = useStandardbegriffe(currentUser?.id, Boolean(aktiv?.begriffe));

  return (
    <div className="app-calls-container">
      <UnterseiteKopf onZurueck={onBack}>
        <h2>Küchenbetrieb</h2>
      </UnterseiteKopf>
      {sichtbar.length > 0 && (
        <div className="app-calls-tabs">
          {sichtbar.map(({ id, titel }) => (
            <button key={id} type="button" className={`app-calls-tab${id === aktiv.id ? ' active' : ''}`} onClick={() => waehle(id)}>
              {titel}
            </button>
          ))}
        </div>
      )}
      <div className="app-calls-content">
        {sichtbar.length === 0 && <p className="app-calls-info-text">Sie haben keine Berechtigung, diese Seite aufzurufen.</p>}
        {sichtbar.map(({ id, Inhalt }) => (
          <BleibenderReiter key={id} aktiv={id === aktiv.id}>
            <Inhalt
              currentUser={currentUser}
              allUsers={allUsers}
              recipes={recipes}
              onUpdateRecipe={onUpdateRecipe}
              onSelectRecipe={onSelectRecipe}
              standardbegriffe={standardbegriffe}
            />
          </BleibenderReiter>
        ))}
      </div>
    </div>
  );
}
