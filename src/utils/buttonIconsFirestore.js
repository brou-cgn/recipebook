/**
 * Gepflegte Icons der Knöpfe: Sammlung `buttonIcons`, ein Dokument je Schlüssel ({ value, updatedAt }).
 * Standards und Auflösung (hell/dunkel) stehen in buttonIconDefaults.js, die Gruppen der Verwaltung
 * unter „Bilder & Icons“ in buttonIconGroupsFirestore.js.
 *
 * Nach dem ersten Lesen liegen die Icons im Speicher und eine Stunde lang im localStorage.
 */
import { collection, deleteDoc, doc, getDocs, limit, query, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { cuisineTypeIconKey, DEFAULT_BUTTON_ICONS } from './buttonIconDefaults';

const SAMMLUNG = 'buttonIcons';
const CACHE_KEY = 'buttonIconsCache';
const CACHE_ZEITSTEMPEL_KEY = 'buttonIconsCacheTimestamp';
const CACHE_DAUER_MS = 60 * 60 * 1000;
// Weit über dem Bestand: rund 190 feste Schlüssel, dazu zwei je Küchentyp
const MAX_ICONS = 1000;

let iconsCache = null;

function leseLocalStorage() {
  try {
    const gespeichert = localStorage.getItem(CACHE_KEY);
    const zeitstempel = localStorage.getItem(CACHE_ZEITSTEMPEL_KEY);
    if (!gespeichert || !zeitstempel) return null;
    const alter = Date.now() - Number(zeitstempel);
    if (!Number.isFinite(alter) || alter > CACHE_DAUER_MS) return null;
    const icons = JSON.parse(gespeichert);
    return icons && typeof icons === 'object' ? { ...DEFAULT_BUTTON_ICONS, ...icons } : null;
  } catch {
    return null;
  }
}

function merkeIcons(icons) {
  iconsCache = icons;
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(icons));
    localStorage.setItem(CACHE_ZEITSTEMPEL_KEY, String(Date.now()));
  } catch {
    // Ohne localStorage (privater Modus, voller Speicher) bleibt der Cache im Speicher
  }
}

/**
 * Alle Icons, nicht gepflegte mit ihrem Standard. Lässt sich Firestore nicht lesen, die Standards.
 * @returns {Promise<Object<string, string>>}
 */
export async function getButtonIcons() {
  if (iconsCache) return iconsCache;
  iconsCache = leseLocalStorage();
  if (iconsCache) return iconsCache;
  try {
    const snapshot = await getDocs(query(collection(db, SAMMLUNG), limit(MAX_ICONS)));
    const icons = { ...DEFAULT_BUTTON_ICONS };
    snapshot.forEach((eintrag) => {
      icons[eintrag.id] = eintrag.data().value;
    });
    merkeIcons(icons);
    return icons;
  } catch (error) {
    console.error('Error loading button icons:', error);
    return { ...DEFAULT_BUTTON_ICONS };
  }
}

/**
 * Speichert ein Icon. Der Cache zeigt es sofort (wer die Einstellungen schließt, sieht es ohne
 * Wartezeit) und nimmt es zurück, wenn das Speichern scheitert.
 * @param {string} iconKey - z. B. 'cookingMode' oder 'cookingModeDark'
 * @param {string} iconValue - Bild als data:-URI oder kurzer Text, leer: kein eigenes Icon
 * @returns {Promise<void>}
 */
export async function saveButtonIcon(iconKey, iconValue) {
  await getButtonIcons();
  const vorher = iconsCache?.[iconKey];
  // Ohne geladene Icons (Lesen gescheitert) bleibt der Cache leer, sonst gälten die übrigen als nicht gepflegt
  const imCache = (wert) => iconsCache && { ...iconsCache, [iconKey]: wert };
  iconsCache = imCache(iconValue);
  try {
    await setDoc(doc(db, SAMMLUNG, iconKey), { value: iconValue, updatedAt: serverTimestamp() });
    if (iconsCache) merkeIcons(imCache(iconValue));
  } catch (error) {
    if (iconsCache) merkeIcons(imCache(vorher));
    console.error(`Error saving button icon '${iconKey}':`, error);
    throw error;
  }
}

/** Löscht Icons aus der Sammlung und dem Cache. */
async function loescheIcons(iconKeys) {
  await Promise.all(iconKeys.map((key) => deleteDoc(doc(db, SAMMLUNG, key))));
  if (iconsCache) merkeIcons(Object.fromEntries(Object.entries(iconsCache).filter(([key]) => !iconKeys.includes(key))));
}

/** Die beiden Schlüssel (hell, dunkel) eines Küchentyps, unter denen ein Icon gepflegt ist. */
async function gepflegteIconsVon(cuisineName) {
  const icons = await getButtonIcons();
  const schluessel = cuisineTypeIconKey(cuisineName);
  return ['', 'Dark'].filter((endung) => icons[`${schluessel}${endung}`]).map((endung) => ({
    endung, key: `${schluessel}${endung}`, value: icons[`${schluessel}${endung}`],
  }));
}

/**
 * Nimmt die Icons eines umbenannten Küchentyps unter dem neuen Namen mit („Listen & Kategorien“).
 * @param {string} oldName
 * @param {string} newName
 * @returns {Promise<void>}
 */
export async function renameCuisineTypeIcon(oldName, newName) {
  if (!oldName || !newName || oldName === newName) return;
  try {
    const gepflegt = await gepflegteIconsVon(oldName);
    for (const { endung, value } of gepflegt) {
      await saveButtonIcon(`${cuisineTypeIconKey(newName)}${endung}`, value);
    }
    if (gepflegt.length > 0) await loescheIcons(gepflegt.map(({ key }) => key));
  } catch (error) {
    console.error('Error renaming cuisine type icons:', error);
  }
}

/**
 * Löscht die Icons eines gelöschten Küchentyps („Listen & Kategorien“).
 * @param {string} cuisineName
 * @returns {Promise<void>}
 */
export async function deleteCuisineTypeIcon(cuisineName) {
  if (!cuisineName) return;
  try {
    const gepflegt = await gepflegteIconsVon(cuisineName);
    if (gepflegt.length > 0) await loescheIcons(gepflegt.map(({ key }) => key));
  } catch (error) {
    console.error('Error deleting cuisine type icons:', error);
  }
}

/** Sprechblasen-Icons der Zeitleiste „Küche“: Rezepte, Menüs, Kochereignisse; ohne Icon null. */
export const getTimelineBubbleIcon = async () => (await getButtonIcons()).timelineBubbleIcon || null;
export const getTimelineMenuBubbleIcon = async () => (await getButtonIcons()).timelineMenuBubbleIcon || null;
export const getTimelineCookEventBubbleIcon = async () => (await getButtonIcons()).timelineCookEventBubbleIcon || null;

/** Verwirft den Cache der Icons, im Speicher und im localStorage. */
export function clearButtonIconsCache() {
  iconsCache = null;
  try {
    localStorage.removeItem(CACHE_KEY);
    localStorage.removeItem(CACHE_ZEITSTEMPEL_KEY);
  } catch {
    // Ohne localStorage gibt es dort nichts zu verwerfen
  }
}
