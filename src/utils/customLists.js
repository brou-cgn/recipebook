/**
 * Listen der Einstellungen (Küchentypen, Speisekategorien, Einheiten, Umrechnungen) und kurze
 * Lesefunktionen für die Komponenten.
 *
 * Zugleich Sammelstelle für bestehende Importe. Neues gehört in das Modul seiner Sache:
 * settingsDefaults.js (Vorgaben, Schema), settingsFirestore.js (getSetting, saveSettings),
 * buttonIconDefaults.js und buttonIconsFirestore.js (Icons), ingredientTermsFirestore.js (Begriffe der
 * Zutatenerkennung), devicePreferences.js (nur dieses Gerät). Bewusst nicht dabei, weil nur die
 * Verwaltung sie braucht und sie sonst im Start-Bundle lägen: aiRecipePromptFirestore.js und
 * buttonIconGroupsFirestore.js.
 */
import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { aboFehler } from './aboFehler';
import { DEFAULT_UNITS, LISTEN_FELDER, normalizePackageUnits } from './settingsDefaults';
import { getSetting, getSettings, saveSettings, updateSettingsCache } from './settingsFirestore';
import { buildCuisineIconsMap } from './buttonIconDefaults';
import { getButtonIcons } from './buttonIconsFirestore';
import { getStandardIngredientTerms } from './ingredientTermsFirestore';

export * from './settingsDefaults';
export * from './settingsFirestore';
export * from './buttonIconDefaults';
export * from './buttonIconsFirestore';
export * from './ingredientTermsFirestore';
export * from './devicePreferences';

const auswahl = (werte, felder) => Object.fromEntries(felder.filter((feld) => werte?.[feld] !== undefined).map((feld) => [feld, werte[feld]]));

/**
 * Alle Listen aus „Listen & Kategorien“, dazu die Icons der Küchentypen (cuisineIcons, abgeleitet).
 * @param {{frisch?: boolean}} [optionen] - wie bei getSettings
 * @returns {Promise<Object>}
 */
export async function getCustomLists(optionen) {
  const [settings, buttonIcons] = await Promise.all([getSettings(optionen), getButtonIcons()]);
  return {
    ...auswahl(settings, LISTEN_FELDER),
    packageUnits: normalizePackageUnits(settings.packageUnits),
    cuisineIcons: buildCuisineIconsMap(settings.cuisineTypes, buttonIcons),
  };
}

/**
 * Speichert die übergebenen Listen; Felder, die keine Liste sind (cuisineIcons), bleiben außen vor.
 * @param {Object} lists - Felder aus LISTEN_FELDER
 * @returns {Promise<void>}
 */
export const saveCustomLists = (lists) => saveSettings(auswahl(lists, LISTEN_FELDER));

/**
 * Alle Einheiten für die Zutatenerkennung: Vorgaben, Standard-Einheiten und die der Umrechnungstabelle.
 * @returns {Promise<string[]>}
 */
export async function getAvailableUnits() {
  const [conversionTable, { standardUnits }] = await Promise.all([getSetting('conversionTable'), getStandardIngredientTerms()]);
  const ausTabelle = conversionTable.map((eintrag) => eintrag.unit).filter((einheit) => einheit?.trim());
  return [...new Set([...DEFAULT_UNITS, ...standardUnits, ...ausTabelle])].filter(Boolean);
}

/**
 * Ergänzt fehlende Umrechnungen (Einheit und Zutat) in der Tabelle der Einstellungen, ohne Werte. Was es
 * schon gibt, Groß-/Kleinschreibung egal, bleibt stehen.
 * @param {Array<{unit: string, ingredient: string}>} missingEntries
 * @param {Object[]} currentTable - bekannter Stand der Tabelle; spart das Nachlesen, wenn nichts fehlt
 * @returns {Promise<void>}
 */
export async function addMissingConversionEntries(missingEntries, currentTable = []) {
  const gleich = (a, b) => Boolean(a && b) && a.toLowerCase() === b.toLowerCase();
  const fehltIn = (tabelle) => ({ unit, ingredient }) =>
    !tabelle.some((eintrag) => gleich(eintrag.unit, unit) && gleich(eintrag.ingredient, ingredient));
  const kandidaten = (missingEntries || []).filter(fehltIn(currentTable));
  if (kandidaten.length === 0) return;
  try {
    // Frisch gelesen, nicht aus dem Cache: Andere können inzwischen Umrechnungen ergänzt haben
    const snapshot = await getDoc(doc(db, 'settings', 'app'));
    const gespeichert = (snapshot.exists() && snapshot.data().conversionTable) || [];
    const neu = kandidaten.filter(fehltIn(gespeichert)).map(({ unit, ingredient }) => ({
      id: `${ingredient.toLowerCase().replace(/\s+/g, '-')}-${unit.toLowerCase()}`,
      ingredient,
      unit,
      grams: '',
      milliliters: '',
    }));
    if (neu.length > 0) await saveSettings({ conversionTable: [...gespeichert, ...neu] });
  } catch (error) {
    console.error('Error adding missing conversion entries:', error);
  }
}

/**
 * Übersetzungen der Auswahllisten (Vorhaben Mehrsprachigkeit, PR 5; Aufbau in src/i18n/listenwerte.js).
 * Bewusst nicht Teil der Listen: Sonst schriebe „Einstellungen speichern“ einen beim Öffnen geladenen,
 * älteren Stand zurück.
 * @returns {Promise<Object|null>}
 */
export const getListenUebersetzungen = () => getSetting('listenUebersetzungen');

/**
 * @param {Object} uebersetzungen - vollständiges Feld listenUebersetzungen
 * @returns {Promise<void>}
 */
export const saveListenUebersetzungen = (uebersetzungen) => saveSettings({ listenUebersetzungen: uebersetzungen || {} });

/**
 * Hört auf die Übersetzungen der Auswahllisten, solange Einstellungen › Listen & Kategorien offen
 * ist: Neue Listenwerte übersetzt die Function uebersetzeListenwerteAutomatisch nach dem Speichern
 * der Listen (Mehrsprachigkeit PR 6t), ihre Übersetzungen erscheinen so ohne Neuladen. Hält auch
 * den Einstellungs-Cache aktuell.
 * @param {(uebersetzungen: Object|null) => void} callback
 * @returns {() => void} Abmelden
 */
export function subscribeListenUebersetzungen(callback) {
  return onSnapshot(
    doc(db, 'settings', 'app'),
    (snapshot) => {
      const listenUebersetzungen = (snapshot.exists() && snapshot.data().listenUebersetzungen) || null;
      updateSettingsCache({ listenUebersetzungen });
      callback(listenUebersetzungen);
    },
    aboFehler('settings', (error) => console.warn('Übersetzungen der Listen konnten nicht abonniert werden:', error))
  );
}

/** Mehrere Einstellungen als ein Objekt, mit den Feldnamen aus APP_VORGABEN. */
const gruppe = (felder) => async () => auswahl(await getSettings(), felder);

/** Sortierung und Kennzeichnung der Rezepte („Im Trend“, „Neu“, Bewertung). */
export const getSortSettings = gruppe(['trendingDays', 'trendingMinViews', 'newRecipeDays', 'ratingMinVotes']);

/** Wie lange eine Entscheidung im Kochatelier gilt, in Tagen; null: dauerhaft. */
export const getStatusValiditySettings = gruppe(['statusValidityDaysKandidat', 'statusValidityDaysGeparkt', 'statusValidityDaysArchiv']);

/** Ab welchen Anteilen (Prozent) eine Liste ein Rezept gemeinsam als Kandidat oder Archiv führt. */
export const getGroupStatusThresholds = gruppe([
  'groupThresholdKandidatMinKandidat', 'groupThresholdKandidatMaxArchiv', 'groupThresholdArchivMinArchiv', 'groupThresholdArchivMaxKandidat',
]);

/** Namen und Beschreibungen der Listen, die „Inspirationssammlung anlegen“ erstellt. */
export const getInspirationListSettings = gruppe([
  'inspirationListName', 'inspirationListDescription', 'inspirationTargetListName', 'inspirationTargetListDescription',
]);

/**
 * Ab diesem Kandidaten-Score endet der Swipe-Stapel im Kochatelier; so viele gemeinsame Kandidaten werden höchstens
 * gezeigt. Infinity, wenn das Feld in den Einstellungen leer ist: keine Grenze.
 */
export const getMaxKandidatenSchwelle = async () => (await getSetting('maxKandidatenSchwelle')) ?? Infinity;

/** Texte der Startseite, wenn es keine Kandidaten bzw. Alltagsklassiker gibt. */
export const getStartseitenKandidatenLeertext = () => getSetting('startseitenKandidatenLeertext');
export const getAlltagsklassikerLeertext = () => getSetting('alltagsklassikerLeertext');
