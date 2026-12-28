/**
 * Gepflegte Icons der Knöpfe. Hochgeladen liegt jedes unter seinem Schlüssel in `buttonIcons`
 * ({ value, updatedAt }), bis zu 800 Pixel breit. Die App liest sie klein und auf einmal aus
 * settings/icons ({ icons, stand }); dieses Paket baut der Server nach jeder Änderung neu
 * (functions/shared/iconPaket.js, Tech-Check P64). Standards und Auflösung (hell/dunkel) stehen in
 * buttonIconDefaults.js, die Gruppen der Verwaltung unter „Bilder & Icons“ in buttonIconGroupsFirestore.js.
 *
 * Das Gerät merkt sich das Paket (iconSpeicher.js). Es gilt, solange settings/app denselben Stand nennt
 * (iconsStand); die App liest es also nur nach einer Änderung neu. Komponenten holen sich die Icons mit
 * hooks/useButtonIcons.js.
 */
import { collection, doc, getDoc, getDocs, limit, query, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { cuisineTypeIconKey, DEFAULT_BUTTON_ICONS } from './buttonIconDefaults';
import { gemerkteIcons, merkeIcons, setzeIcons, vergissIcons } from './iconSpeicher';
import { getSetting } from './settingsFirestore';

const SAMMLUNG = 'buttonIcons';
// Weit über dem Bestand: rund 190 feste Schlüssel, dazu zwei je Küchentyp
const MAX_ICONS = 1000;

// Ob die gemerkten Icons in dieser Sitzung schon mit settings/app abgeglichen sind
let abgeglichen = false;
let ladevorgang = null;

async function ladeOriginale() {
  const snapshot = await getDocs(query(collection(db, SAMMLUNG), limit(MAX_ICONS)));
  const icons = {};
  snapshot.forEach((eintrag) => {
    icons[eintrag.id] = eintrag.data().value;
  });
  return icons;
}

async function gleicheAb() {
  const bekannt = gemerkteIcons();
  if (bekannt?.stand && bekannt.stand >= ((await getSetting('iconsStand')) ?? 0)) return;
  const paket = await getDoc(doc(db, 'settings', 'icons'));
  // Ohne Paket (der Server hat noch keins gebaut) tun es die Originale
  if (paket.exists()) merkeIcons(paket.data().icons, paket.data().stand);
  else merkeIcons(await ladeOriginale(), null);
}

async function ladeIcons() {
  try {
    await gleicheAb();
    abgeglichen = true;
  } catch (error) {
    console.error('Error loading button icons:', error);
  }
  return gemerkteIcons()?.icons ?? { ...DEFAULT_BUTTON_ICONS };
}

/**
 * Alle Icons in Anzeigegröße, nicht gepflegte mit ihrem Standard. Lässt sich Firestore nicht lesen, die
 * zuletzt gemerkten, sonst die Standards.
 * @returns {Promise<Object<string, string>>}
 */
export async function getButtonIcons() {
  if (abgeglichen) return gemerkteIcons().icons;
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
  const vorher = gemerkteIcons()?.gepflegt[iconKey];
  // Ohne geladene Icons (Lesen gescheitert) bleibt der Cache leer, sonst gälten die übrigen als nicht gepflegt
  const imCache = (wert, merke) => {
    const gemerkt = gemerkteIcons();
    if (gemerkt) merke(mitIcon(gemerkt.gepflegt, iconKey, wert), gemerkt.stand);
  };
  imCache(iconValue, setzeIcons);
  try {
    await setDoc(doc(db, SAMMLUNG, iconKey), { value: iconValue, updatedAt: serverTimestamp() });
    imCache(iconValue, merkeIcons);
  } catch (error) {
    imCache(vorher, merkeIcons);
    console.error(`Error saving button icon '${iconKey}':`, error);
    throw error;
  }
}

/** Schlüssel der Icons eines Küchentyps, hell und dunkel. */
const kuechentypSchluessel = (name) => ['', 'Dark'].map((endung) => `${cuisineTypeIconKey(name)}${endung}`);

/**
 * Zieht umbenannte und gelöschte Küchentypen in den gemerkten Icons nach. In der Sammlung hat es der Server schon getan
 * (listenAenderungen.js); sein neues Paket liest die App erst beim nächsten Start.
 * @param {Array<{von: string, nach: string|null}>} aenderungen
 */
export function verlegeKuechentypIcons(aenderungen) {
  const gemerkt = gemerkteIcons();
  if (!gemerkt) return;
  const icons = { ...gemerkt.gepflegt };
  aenderungen.forEach(({ von }) => kuechentypSchluessel(von).forEach((key) => delete icons[key]));
  // Aus dem alten Stand lesen: Zwei Typen können ihre Namen getauscht haben
  aenderungen.filter(({ nach }) => nach !== null).forEach(({ von, nach }) => {
    const ziele = kuechentypSchluessel(nach);
    kuechentypSchluessel(von).forEach((key, i) => {
      if (gemerkt.gepflegt[key]) icons[ziele[i]] = gemerkt.gepflegt[key];
    });
  });
  merkeIcons(icons, gemerkt.stand);
}

/** @internal Nur für Tests: Verwirft den Cache der Icons, im Speicher und im localStorage. */
export function clearButtonIconsCache() {
  abgeglichen = false;
  ladevorgang = null;
  vergissIcons();
}
