/**
 * Gepflegte Icons der Knöpfe. Hochgeladen liegt jedes unter seinem Schlüssel in `buttonIcons`
 * ({ value, updatedAt }), bis zu 800 Pixel breit. Die App liest sie klein und auf einmal aus
 * settings/icons ({ icons, stand }); dieses Paket baut der Server nach jeder Änderung neu
 * (functions/shared/iconPaket.js, Tech-Check P64). Standards und Auflösung (hell/dunkel) stehen in
 * buttonIconDefaults.js, die Gruppen der Verwaltung unter „Bilder & Icons“ in buttonIconGroupsFirestore.js.
 *
 * Nach dem ersten Lesen liegt das Paket im Speicher und im localStorage. Dort gilt es, solange
 * settings/app denselben Stand nennt (iconsStand); die App liest es also nur nach einer Änderung neu.
 */
import { collection, deleteDoc, doc, getDoc, getDocs, limit, query, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { cuisineTypeIconKey, DEFAULT_BUTTON_ICONS } from './buttonIconDefaults';
import { getSetting } from './settingsFirestore';

const SAMMLUNG = 'buttonIcons';
const CACHE_KEY = 'buttonIconsCache';
// Weit über dem Bestand: rund 190 feste Schlüssel, dazu zwei je Küchentyp
const MAX_ICONS = 1000;

// Gepflegte Icons und der Stand des Pakets; ohne Paket (Server hat noch keins gebaut) ist stand null
let gemerkt = null;
// Dieselben Icons, ergänzt um die Standards
let iconsCache = null;
let ladevorgang = null;

function leseLocalStorage() {
  try {
    const gespeichert = JSON.parse(localStorage.getItem(CACHE_KEY));
    // Frühere Fassungen speicherten die Icons ohne Hülle; das Paket ersetzt sie
    return gespeichert?.icons && gespeichert.stand ? gespeichert : null;
  } catch {
    return null;
  }
}

function leereLocalStorage() {
  try {
    localStorage.removeItem(CACHE_KEY);
  } catch {
    // Ohne localStorage gibt es dort nichts zu verwerfen
  }
}

function setzeCache(icons, stand) {
  gemerkt = { icons, stand };
  iconsCache = { ...DEFAULT_BUTTON_ICONS, ...icons };
}

function merkeIcons(icons, stand) {
  setzeCache(icons, stand);
  // Ohne Stand ließe sich beim nächsten Start nicht sagen, ob die Icons noch gelten
  if (!stand) return;
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(gemerkt));
  } catch {
    // Voller Speicher: Der alte Stand darf nicht liegen bleiben
    leereLocalStorage();
  }
}

async function ladeOriginale() {
  const snapshot = await getDocs(query(collection(db, SAMMLUNG), limit(MAX_ICONS)));
  const icons = {};
  snapshot.forEach((eintrag) => {
    icons[eintrag.id] = eintrag.data().value;
  });
  return icons;
}

async function ladeIcons() {
  const gespeichert = leseLocalStorage();
  try {
    if (gespeichert && gespeichert.stand >= ((await getSetting('iconsStand')) ?? 0)) {
      setzeCache(gespeichert.icons, gespeichert.stand);
      return iconsCache;
    }
    const paket = await getDoc(doc(db, 'settings', 'icons'));
    if (paket.exists()) merkeIcons(paket.data().icons, paket.data().stand);
    else merkeIcons(await ladeOriginale(), null);
    return iconsCache;
  } catch (error) {
    console.error('Error loading button icons:', error);
    return { ...DEFAULT_BUTTON_ICONS, ...gespeichert?.icons };
  }
}

/**
 * Alle Icons in Anzeigegröße, nicht gepflegte mit ihrem Standard. Lässt sich Firestore nicht lesen, die
 * zuletzt gemerkten, sonst die Standards.
 * @returns {Promise<Object<string, string>>}
 */
export async function getButtonIcons() {
  if (iconsCache) return iconsCache;
  ladevorgang ??= ladeIcons().finally(() => {
    ladevorgang = null;
  });
  return ladevorgang;
}

/**
 * Alle Icons, wie sie hochgeladen wurden, nicht gepflegte mit ihrem Standard. Nur für die Verwaltung:
 * Das sind über 200 Dokumente und mehrere MB.
 * @returns {Promise<Object<string, string>>}
 */
export async function getIconOriginale() {
  try {
    return { ...DEFAULT_BUTTON_ICONS, ...(await ladeOriginale()) };
  } catch (error) {
    console.error('Error loading button icons:', error);
    return { ...DEFAULT_BUTTON_ICONS };
  }
}

/** Dieselben Icons mit einem neuen Wert; undefined nimmt das Icon heraus. */
function mitIcon(icons, iconKey, wert) {
  const neu = { ...icons, [iconKey]: wert };
  if (wert === undefined) delete neu[iconKey];
  return neu;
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
  const vorher = gemerkt?.icons[iconKey];
  // Ohne geladene Icons (Lesen gescheitert) bleibt der Cache leer, sonst gälten die übrigen als nicht gepflegt
  const imCache = (wert, merke) => gemerkt && merke(mitIcon(gemerkt.icons, iconKey, wert), gemerkt.stand);
  imCache(iconValue, setzeCache);
  try {
    await setDoc(doc(db, SAMMLUNG, iconKey), { value: iconValue, updatedAt: serverTimestamp() });
    imCache(iconValue, merkeIcons);
  } catch (error) {
    imCache(vorher, merkeIcons);
    console.error(`Error saving button icon '${iconKey}':`, error);
    throw error;
  }
}

/** Löscht Icons aus der Sammlung und dem Cache. */
async function loescheIcons(iconKeys) {
  await Promise.all(iconKeys.map((key) => deleteDoc(doc(db, SAMMLUNG, key))));
  if (gemerkt) merkeIcons(iconKeys.reduce((icons, key) => mitIcon(icons, key, undefined), gemerkt.icons), gemerkt.stand);
}

/** Die Icons eines Küchentyps (hell, dunkel), soweit gepflegt, in Originalgröße. */
async function gepflegteIconsVon(cuisineName) {
  const icons = await Promise.all(['', 'Dark'].map(async (endung) => {
    const key = `${cuisineTypeIconKey(cuisineName)}${endung}`;
    const eintrag = await getDoc(doc(db, SAMMLUNG, key));
    return { endung, key, value: eintrag.exists() ? eintrag.data().value : '' };
  }));
  return icons.filter(({ value }) => value);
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
  gemerkt = null;
  iconsCache = null;
  ladevorgang = null;
  leereLocalStorage();
}
