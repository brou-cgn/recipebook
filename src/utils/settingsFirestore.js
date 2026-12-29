/**
 * Einstellungen der App in Firestore: settings/app (Listen, Texte, Zahlen) und settings/images
 * (Favicon und App-Logo).
 *
 * Eine neue Einstellung braucht keine eigenen Funktionen (Tech-Check A2): Vorgabe in APP_VORGABEN
 * (settingsDefaults.js) eintragen, lesen mit getSetting('feld') oder getSettings(), schreiben mit
 * saveSettings({ feld: wert }).
 *
 * settings/app liegt nach dem ersten Lesen im Speicher und eine Stunde lang im localStorage. Andere
 * Geräte sehen eine Änderung deshalb erst, wenn ihr Cache abgelaufen ist (gewollt, Tech-Check K4); auf
 * diesem Gerät führt jedes Schreiben beide Caches nach (Tech-Check A15). settings/images liegt daneben,
 * ohne Ablauf: Es gilt, solange settings/app denselben bilderStand nennt (Tech-Check P80).
 *
 * Wer Listen bearbeitet, schreibt sie ganz zurück und liest sie deshalb vorher mit `frisch` (Tech-Check A23).
 */
import { arrayUnion, doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { APP_VORGABEN, BILD_FELDER, mitVorgaben } from './settingsDefaults';

const CACHE_KEY = 'appSettingsCache';
const CACHE_ZEITSTEMPEL_KEY = 'appSettingsCacheTimestamp';
const CACHE_DAUER_MS = 60 * 60 * 1000;
const BILDER_CACHE_KEY = 'appBilderCache';

let appCache = null;
let bilderCache = null;

const appDokument = () => doc(db, 'settings', 'app');
const bilderDokument = () => doc(db, 'settings', 'images');
const istBild = (feld) => BILD_FELDER.includes(feld);

function leseLocalStorage() {
  try {
    const gespeichert = localStorage.getItem(CACHE_KEY);
    const zeitstempel = localStorage.getItem(CACHE_ZEITSTEMPEL_KEY);
    if (!gespeichert || !zeitstempel) return null;
    const alter = Date.now() - Number(zeitstempel);
    if (!Number.isFinite(alter) || alter > CACHE_DAUER_MS) return null;
    const einstellungen = JSON.parse(gespeichert);
    return einstellungen && typeof einstellungen === 'object' ? einstellungen : null;
  } catch {
    return null;
  }
}

function merkeEinstellungen(einstellungen) {
  appCache = einstellungen;
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(einstellungen));
    localStorage.setItem(CACHE_ZEITSTEMPEL_KEY, String(Date.now()));
  } catch {
    // Ohne localStorage (privater Modus, voller Speicher) bleibt der Cache im Speicher
  }
}

const nurBilder = (daten) => Object.fromEntries(BILD_FELDER.map((feld) => [feld, daten?.[feld] || null]));

function leseBilder() {
  try {
    return JSON.parse(localStorage.getItem(BILDER_CACHE_KEY));
  } catch {
    return null;
  }
}

function merkeBilder(bilder, stand) {
  try {
    localStorage.setItem(BILDER_CACHE_KEY, JSON.stringify({ bilder, stand }));
  } catch {
    // Ohne localStorage lädt sie der nächste Start neu
  }
}

/**
 * Alle Felder von settings/app, fehlende mit ihrer Vorgabe. Lässt sich Firestore nicht lesen, kommt der
 * gemerkte Stand zurück, sonst die Vorgaben, ohne dass sie im Cache landen. Bilder liefert getSettingsImages.
 * @param {{frisch?: boolean}} [optionen] - `frisch` liest an den Caches vorbei und führt sie nach. Solange die
 *   App offen ist, altert der Stand im Speicher sonst tagelang.
 * @returns {Promise<Object>}
 */
export async function getSettings({ frisch = false } = {}) {
  const ausLocalStorage = appCache ? null : leseLocalStorage();
  if (ausLocalStorage) appCache = mitVorgaben(ausLocalStorage);
  if (appCache && !frisch) return appCache;
  try {
    const snapshot = await getDoc(appDokument());
    if (!snapshot.exists()) {
      // Neue Installation: Das Dokument muss es geben, damit saveSettings (updateDoc) darauf schreiben kann
      await setDoc(appDokument(), Object.fromEntries(Object.entries(APP_VORGABEN).filter(([, vorgabe]) => vorgabe !== null)));
    }
    merkeEinstellungen(mitVorgaben(snapshot.exists() ? snapshot.data() : {}));
    return appCache;
  } catch (error) {
    console.error('Error getting settings:', error);
    return appCache || mitVorgaben({});
  }
}

/**
 * Die Bilder der Einstellungen (settings/images), nicht gepflegte als null. Jeder Start braucht sie, und
 * zusammen sind sie über 100 kB groß; geladen werden sie deshalb nur, wenn sich ihr Stand geändert hat.
 * @returns {Promise<{faviconImage: string|null, appLogoImage: string|null, appLogoImageUrl: string|null}>}
 */
export async function getSettingsImages() {
  if (bilderCache) return bilderCache;
  const { bilderStand } = await getSettings();
  const gemerkt = leseBilder();
  if (gemerkt?.bilder && gemerkt.stand === bilderStand) {
    bilderCache = gemerkt.bilder;
    return bilderCache;
  }
  try {
    const snapshot = await getDoc(bilderDokument());
    bilderCache = nurBilder(snapshot.exists() ? snapshot.data() : {});
    // Ohne Netz antwortet Firestore aus seinem eigenen Speicher, womöglich mit den Bildern davor
    if (!snapshot.metadata?.fromCache) merkeBilder(bilderCache, bilderStand);
    return bilderCache;
  } catch (error) {
    console.error('Error getting settings images:', error);
    return gemerkt?.bilder || nurBilder({});
  }
}

/**
 * Eine einzelne Einstellung, bei einem Bild aus settings/images.
 * @param {string} feld - Feld aus APP_VORGABEN oder BILD_FELDER
 * @returns {Promise<*>}
 */
export async function getSetting(feld) {
  return (istBild(feld) ? await getSettingsImages() : await getSettings())[feld];
}

/**
 * Speichert Einstellungen, Bilder in settings/images, alles andere in settings/app, und führt den
 * Cache nach. Felder mit undefined bleiben unberührt. Wer was ändern darf, steht in firestore.rules;
 * deshalb nur übergeben, was sich geändert hat.
 * @param {Object} felder - Feldname → Wert
 * @returns {Promise<void>}
 */
export async function saveSettings(felder) {
  const app = {};
  const bilder = {};
  for (const [feld, wert] of Object.entries(felder)) {
    if (wert === undefined) continue;
    if (istBild(feld)) bilder[feld] = wert || null;
    else if (feld in APP_VORGABEN) app[feld] = wert;
    else throw new Error(`Unbekannte Einstellung „${feld}“: erst in APP_VORGABEN (settingsDefaults.js) eintragen`);
  }
  if (Object.keys(bilder).length > 0) {
    await setDoc(bilderDokument(), bilder, { merge: true });
    if (bilderCache) bilderCache = { ...bilderCache, ...bilder };
    // Erst die Bilder, dann ihr Stand: Wer ihn sieht, lädt sicher die neuen, auch dieses Gerät beim nächsten Start
    app.bilderStand = Date.now();
  }
  if (Object.keys(app).length > 0) {
    await updateDoc(appDokument(), app);
    updateSettingsCache(app);
  }
}

/**
 * Hängt einen Wert an eine Liste von settings/app an, ohne die Liste selbst zu schreiben: Dieses Gerät kennt sie nur so, wie sie vor bis zu
 * einer Stunde war, und was andere seitdem ergänzt haben, ginge verloren.
 * @param {string} feld - eine Liste, die in Firestore steht, z. B. cuisineTypes. Gölte noch die Vorgabe, bliebe von ihr nur `wert`.
 * @param {string} wert
 */
export async function ergaenzeListe(feld, wert) {
  await updateDoc(appDokument(), { [feld]: arrayUnion(wert) });
  if (appCache) updateSettingsCache({ [feld]: [...new Set([...appCache[feld], wert])] });
}

/**
 * Trägt Felder von settings/app, die gerade gelesen oder geschrieben wurden, in den Cache ein
 * (Speicher und localStorage), damit der Rest der App sie ohne neuen Lesezugriff sieht, auch nach
 * einem Neuladen. Ohne geladene Einstellungen geschieht nichts.
 * @param {Object} felder
 */
export function updateSettingsCache(felder) {
  if (appCache) merkeEinstellungen({ ...appCache, ...felder });
}

/** @internal Nur für Tests: Verwirft den Cache; der nächste Lesezugriff geht an Firestore. */
export function clearSettingsCache() {
  appCache = null;
  bilderCache = null;
  try {
    localStorage.removeItem(CACHE_KEY);
    localStorage.removeItem(CACHE_ZEITSTEMPEL_KEY);
    localStorage.removeItem(BILDER_CACHE_KEY);
  } catch {
    // Ohne localStorage gibt es dort nichts zu verwerfen
  }
}
