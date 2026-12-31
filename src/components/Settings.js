import React, { useEffect, useState } from 'react';
import './Settings.css';
import AllgemeinTab from './einstellungen/AllgemeinTab';
import KiTab from './einstellungen/KiTab';
import KochatelierTab from './einstellungen/KochatelierTab';
import KochschuleTab from './einstellungen/KochschuleTab';
import ListenTab from './einstellungen/ListenTab';
import BleibenderReiter from './BleibenderReiter';
import Button from './Button';
import ButtonIconsAdminTab from './ButtonIconsAdminTab';
import DiscoverTopicsTab from './DiscoverTopicsTab';
import DrinkWeightsTab from './DrinkWeightsTab';
import NutritionReferenceTab from './NutritionReferenceTab';
import PrintFormatsSettings from './print/PrintFormatsSettings';
import SeasonMatrixTab from './SeasonMatrixTab';
import UserManagement from './UserManagement';
import useEinstellungen from '../hooks/useEinstellungen';
import useListenAenderungen from '../hooks/useListenAenderungen';
import { applyFaviconSettings } from '../utils/faviconUtils';
import { zeigeHinweis } from '../utils/hinweis';
import { invalidateUnitsCache } from '../utils/ingredientUtils';
import { getOnboardingTestmodeActive, saveOnboardingTestmodeActive } from '../utils/onboardingSettings';
import { getEinfuehrungTexte, saveEinfuehrungTexte } from '../utils/einfuehrungSaetze';
import { canManageDrinkWeights, canManageSeasonMatrix, isCurrentUserAdmin, ROLES } from '../utils/userManagement';

const nurAdmins = (currentUser, isAdmin) => isAdmin;
const KEINE_TEXTE = {};

// In der Reihenfolge der Seitenleiste. `breit`: Tabellen nutzen die ganze Breite.
const REITER = [
  { id: 'general', titel: 'Allgemein', darf: nurAdmins },
  { id: 'lists', titel: 'Listen & Kategorien', darf: () => true },
  { id: 'druck', titel: 'Drucklayout', darf: nurAdmins },
  { id: 'tagesmenu', titel: 'Kochatelier', darf: nurAdmins },
  { id: 'entdeckt', titel: 'Für dich entdeckt', darf: nurAdmins, breit: true },
  { id: 'users', titel: 'Benutzerverwaltung', darf: nurAdmins, breit: true },
  { id: 'buttonIconsV2', titel: 'Bilder & Icons', darf: nurAdmins, breit: true },
  { id: 'ai', titel: 'KI-Einstellungen', darf: nurAdmins },
  { id: 'faq', titel: 'Kochschule', darf: nurAdmins },
  { id: 'saisonmatrix', titel: 'Saisonmatrix', darf: canManageSeasonMatrix, breit: true },
  { id: 'naehrwerte', titel: 'Nährwerte', darf: canManageSeasonMatrix, breit: true },
  { id: 'getraenkegewichte', titel: 'Getränkegewichtung', darf: canManageDrinkWeights, breit: true },
];

function Seitenleiste({ reiter, aktiv, onWaehle }) {
  const [offen, setOffen] = useState(true);
  return (
    <aside className={`settings-sidebar settings-sidebar--${offen ? 'open' : 'collapsed'}`}>
      <button className="sidebar-toggle" onClick={() => setOffen(!offen)} title={offen ? 'Menü einklappen' : 'Menü ausklappen'}>
        {offen ? '‹' : '›'}
      </button>
      {offen && (
        <nav className="settings-nav">
          {reiter.map(({ id, titel }) => (
            <button key={id} className={`tab-button ${aktiv === id ? 'active' : ''}`} onClick={() => onWaehle(id)}>
              {titel}
            </button>
          ))}
        </nav>
      )}
    </aside>
  );
}

/**
 * Einstellungen (Admins und Moderatoren): Seitenleiste und Reiter. Die Reiter „Allgemein“, „Kochatelier“ und „Listen &
 * Kategorien“ ändern `werte`; „Einstellungen speichern“ schreibt immer alles, was in einem von ihnen offen ist. Alle
 * anderen Reiter laden und speichern für sich.
 */
function Settings({ onBack, currentUser, aendereNutzer, allUsers = [], allRecipes = [] }) {
  const isAdmin = isCurrentUserAdmin();
  const [aktiv, setAktiv] = useState(currentUser?.role === ROLES.MODERATOR ? 'lists' : 'general');
  const { werte, setWerte, setze, speichere, setzeListenZurueck } = useEinstellungen(isAdmin);
  const aenderungen = useListenAenderungen();
  const [speichert, setSpeichert] = useState(false);
  const [onboardingTestmodeActive, setOnboardingTestmodeActive] = useState(false);
  const [onboardingTestmodeGespeichert, setOnboardingTestmodeGespeichert] = useState(false);
  // Eigene Sätze der Einführungen (einstellungen/EinfuehrungTexte.js), daneben der Stand, der gespeichert ist
  const [einfuehrungTexte, setEinfuehrungTexte] = useState(KEINE_TEXTE);
  const [einfuehrungTexteGespeichert, setEinfuehrungTexteGespeichert] = useState(KEINE_TEXTE);
  const mitSeitenleiste = isAdmin || currentUser?.role === ROLES.MODERATOR;
  const breit = REITER.find(({ id }) => id === aktiv).breit;

  useEffect(() => {
    getOnboardingTestmodeActive().then((an) => {
      setOnboardingTestmodeActive(an);
      setOnboardingTestmodeGespeichert(an);
    });
    getEinfuehrungTexte().then((texte) => {
      setEinfuehrungTexte(texte);
      setEinfuehrungTexteGespeichert(texte);
    });
  }, []);

  const handleSave = async () => {
    setSpeichert(true);
    try {
      await aenderungen.uebertrageAlle();
      const geaendert = await speichere();
      if (geaendert.conversionTable) invalidateUnitsCache();
      if (onboardingTestmodeActive !== onboardingTestmodeGespeichert) {
        await saveOnboardingTestmodeActive(onboardingTestmodeActive);
        setOnboardingTestmodeGespeichert(onboardingTestmodeActive);
      }
      if (einfuehrungTexte !== einfuehrungTexteGespeichert) {
        await saveEinfuehrungTexte(einfuehrungTexte, einfuehrungTexteGespeichert);
        setEinfuehrungTexteGespeichert(einfuehrungTexte);
      }
      await applyFaviconSettings();
      zeigeHinweis('Einstellungen gespeichert.', { art: 'fertig' });
    } catch (error) {
      console.error('Fehler beim Speichern der Einstellungen:', error);
      zeigeHinweis('Fehler beim Speichern der Einstellungen. Bitte versuche es erneut.', { art: 'fehler' });
    }
    setSpeichert(false);
  };

  const handleReset = async () => {
    try {
      await setzeListenZurueck();
      invalidateUnitsCache();
      aenderungen.vergissAlle();
      zeigeHinweis('Listen auf die Standardwerte zurückgesetzt.', { art: 'fertig' });
    } catch (error) {
      console.error('Fehler beim Zurücksetzen der Listen:', error);
      zeigeHinweis('Fehler beim Zurücksetzen der Listen. Bitte versuche es erneut.', { art: 'fehler' });
    }
  };

  return (
    <div className="settings-container">
      <div className="settings-header">
        <Button onClick={onBack}>
          ← Zurück
        </Button>
        <h2>Einstellungen</h2>
      </div>

      <div className="settings-body">
        {mitSeitenleiste && (
          <Seitenleiste reiter={REITER.filter(({ darf }) => darf(currentUser, isAdmin))} aktiv={aktiv} onWaehle={setAktiv} />
        )}
        {/* Was während des Speicherns noch geändert würde, ginge nicht mehr mit */}
        <div className={`settings-main${breit ? ' settings-main--full' : ''}`} inert={speichert}>
          <div className={`settings-content${breit ? ' settings-content--full' : ''}`}>
            {/* Vor den übrigen Reitern: Settings.css gestaltet deren letzten Abschnitt anders (:last-of-type) */}
            <BleibenderReiter aktiv={aktiv === 'lists'}>
              <ListenTab
                werte={werte}
                setWerte={setWerte}
                aenderungen={aenderungen}
                rolle={currentUser?.role}
                isAdmin={isAdmin}
                onZuruecksetzen={handleReset}
                onSave={handleSave}
                speichert={speichert}
              />
            </BleibenderReiter>
            <BleibenderReiter aktiv={aktiv === 'ai'}>
              <KiTab currentUser={currentUser} allUsers={allUsers} allRecipes={allRecipes} />
            </BleibenderReiter>
            <BleibenderReiter aktiv={aktiv === 'faq'}>
              <KochschuleTab />
            </BleibenderReiter>
            {aktiv === 'general' && (
              <AllgemeinTab
                werte={werte}
                setze={setze}
                allRecipes={allRecipes}
                onboardingTestmodeActive={onboardingTestmodeActive}
                onOnboardingTestmodeChange={setOnboardingTestmodeActive}
                einfuehrungTexte={einfuehrungTexte}
                onEinfuehrungTexteChange={setEinfuehrungTexte}
                currentUser={currentUser}
                aendereNutzer={aendereNutzer}
                onSave={handleSave}
                speichert={speichert}
              />
            )}
            {aktiv === 'druck' && (
              <>
                <div className="settings-tab-header">
                  <h2>Drucklayout</h2>
                </div>
                <PrintFormatsSettings allRecipes={allRecipes} allUsers={allUsers} />
              </>
            )}
            {aktiv === 'tagesmenu' && <KochatelierTab werte={werte} setze={setze} onSave={handleSave} speichert={speichert} />}
            {aktiv === 'entdeckt' && <DiscoverTopicsTab currentUser={currentUser} allRecipes={allRecipes} />}
            {aktiv === 'users' && <UserManagement onBack={() => setAktiv('general')} currentUser={currentUser} allUsers={allUsers} />}
            {aktiv === 'buttonIconsV2' && <ButtonIconsAdminTab />}
            {aktiv === 'saisonmatrix' && <SeasonMatrixTab currentUser={currentUser} />}
            {aktiv === 'naehrwerte' && <NutritionReferenceTab currentUser={currentUser} />}
            {aktiv === 'getraenkegewichte' && <DrinkWeightsTab currentUser={currentUser} />}
          </div>
        </div>
      </div>
    </div>
  );
}

export default Settings;
