import { db } from '../firebase';
import { deleteField, doc, getDoc, setDoc } from 'firebase/firestore';

const ONBOARDING_SETTINGS_REF = ['appSettings', 'onboarding'];

export function shouldShowOnboardingOverlay(currentUser, onboardingTestmodeActive) {
  return Boolean(onboardingTestmodeActive && currentUser?.onboardingTestmode);
}

export async function getOnboardingTestmodeActive() {
  try {
    const snapshot = await getDoc(doc(db, ...ONBOARDING_SETTINGS_REF));
    return snapshot.exists() ? snapshot.data()?.testmodeActive === true : false;
  } catch (error) {
    console.error('Error getting onboarding settings:', error);
    return false;
  }
}

export async function saveOnboardingTestmodeActive(value) {
  await setDoc(
    doc(db, ...ONBOARDING_SETTINGS_REF),
    { testmodeActive: Boolean(value) },
    { merge: true }
  );
}

const SPRACHEN = ['de', 'en', 'fr'];
/** So lang darf ein eigener Satz sein: In der Karte der Einführung sind das rund vier Zeilen */
export const EINFUEHRUNG_SATZ_MAX = 160;

/**
 * Nur, was jemand wirklich eingetragen hat: je Schritt die Sprachen mit Text. Ein leeres Feld heißt „Vorgabe der App“ und wird nicht
 * gespeichert.
 */
function nurEingetragenes(texte) {
  const sauber = {};
  Object.entries(texte && typeof texte === 'object' ? texte : {}).forEach(([schritt, saetze]) => {
    const gefuellt = SPRACHEN
      .map((sprache) => [sprache, typeof saetze?.[sprache] === 'string' ? saetze[sprache].trim().slice(0, EINFUEHRUNG_SATZ_MAX) : ''])
      .filter(([, satz]) => satz);
    if (gefuellt.length) sauber[schritt] = Object.fromEntries(gefuellt);
  });
  return sauber;
}

/**
 * Die Sätze der Einführungen, die in den Einstellungen anders eingerichtet sind als von der App vorgegeben
 * (components/einfuehrung/, Einstellungen › Allgemein): `{ [schritt]: { de, en, fr } }`, darin nur gefüllte Sprachen. Scheitert das
 * Laden, gelten die Vorgaben.
 */
export async function getEinfuehrungTexte() {
  try {
    const snapshot = await getDoc(doc(db, ...ONBOARDING_SETTINGS_REF));
    return nurEingetragenes(snapshot.exists() ? snapshot.data()?.einfuehrungTexte : null);
  } catch (error) {
    console.error('Error getting onboarding settings:', error);
    return {};
  }
}

/**
 * Speichert die eigenen Sätze. Geschrieben werden nur die Schritte, die sich gegenüber `vorher` geändert haben, wie bei den übrigen
 * Einstellungen: Ließ sich der gespeicherte Stand nicht laden, überschreibt ein Speichern so nicht alles, was dort steht. Der
 * Testmodus im selben Dokument bleibt, wie er ist.
 *
 * @param {object} texte - alle eigenen Sätze, wie getEinfuehrungTexte sie liefert, mit den Änderungen
 * @param {object} vorher - der Stand, von dem die Änderungen ausgingen
 */
export async function saveEinfuehrungTexte(texte, vorher) {
  const neu = nurEingetragenes(texte);
  const alt = nurEingetragenes(vorher);
  const geaendert = [...new Set([...Object.keys(neu), ...Object.keys(alt)])]
    .filter((schritt) => JSON.stringify(neu[schritt]) !== JSON.stringify(alt[schritt]));
  if (!geaendert.length) return;
  await setDoc(
    doc(db, ...ONBOARDING_SETTINGS_REF),
    // Ein Schritt ohne eigenen Satz verschwindet ganz; ein geänderter wird ersetzt, nicht ergänzt (eine geleerte Sprache bliebe sonst)
    { einfuehrungTexte: Object.fromEntries(geaendert.map((schritt) => [schritt, neu[schritt] ?? deleteField()])) },
    { mergeFields: geaendert.map((schritt) => `einfuehrungTexte.${schritt}`) }
  );
}
