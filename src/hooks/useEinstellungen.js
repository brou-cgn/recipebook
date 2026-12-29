import { useCallback, useEffect, useRef, useState } from 'react';
import { getSettings, getSettingsImages, saveSettings } from '../utils/settingsFirestore';
import { APP_VORGABEN, LISTEN_FELDER, mitVorgaben, normalizePackageUnits } from '../utils/settingsDefaults';
import { sloganUebersetzungenZumSpeichern } from '../i18n/slogan';
import { deleteAppLogoFromStorage, uploadAppLogoToStorage } from '../utils/storageUtils';

// Solange nichts geladen ist, bleiben Listen und Titel leer; Zahlen und Namen zeigen ihre Vorgabe
const VOR_DEM_LADEN = {
  ...mitVorgaben({}),
  ...Object.fromEntries(LISTEN_FELDER.map((feld) => [feld, []])),
  headerSlogan: '',
  faviconText: '',
};

const listenVorgaben = () => Object.fromEntries(LISTEN_FELDER.map((feld) => [feld, APP_VORGABEN[feld]]));

const gleich = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);

/**
 * Das App-Logo liegt auch in Storage: Vorschauen geteilter Links brauchen eine öffentliche Adresse.
 * Scheitert das, gilt das Logo trotzdem als gespeichert; ohne Adresse versucht es das nächste Speichern erneut.
 * @returns {Promise<string|null>} die Adresse, null ohne Logo
 */
async function logoAdresse(logo) {
  if (!logo) {
    await deleteAppLogoFromStorage();
    return null;
  }
  try {
    return await uploadAppLogoToStorage(logo);
  } catch (error) {
    console.warn('Could not upload app logo to Storage:', error);
    return null;
  }
}

/**
 * Werte der Einstellungsseite: laden, ändern, speichern (Tech-Check A2).
 *
 * `werte` enthält alle Felder aus settings/app und settings/images unter ihrem Namen in Firestore, eine
 * neue Einstellung braucht hier also nichts. Geschrieben wird nur, was sich seit dem Laden geändert hat:
 * Moderatoren dürfen bloß die Listen ändern, ein mitgeschriebenes fremdes Feld ließe ihr ganzes Speichern
 * an firestore.rules scheitern.
 *
 * @param {boolean} isAdmin - nur Admins dürfen das Logo in Storage ablegen
 */
export default function useEinstellungen(isAdmin) {
  const [werte, setWerte] = useState(VOR_DEM_LADEN);
  const gespeichert = useRef(null);

  useEffect(() => {
    let aktiv = true;
    // Eine geänderte Liste geht ganz zurück; was andere inzwischen ergänzt haben, muss also schon darin stehen
    Promise.all([getSettings({ frisch: true }), getSettingsImages()]).then(([settings, bilder]) => {
      if (!aktiv) return;
      gespeichert.current = { ...settings, ...bilder, packageUnits: normalizePackageUnits(settings.packageUnits) };
      setWerte(gespeichert.current);
    });
    return () => { aktiv = false; };
  }, []);

  const setze = useCallback((feld, wert) => setWerte((bisher) => ({ ...bisher, [feld]: wert })), []);

  /** @returns {Promise<Object>} die geschriebenen Felder */
  const speichere = async () => {
    if (!gespeichert.current) return {};
    const neu = { ...werte };
    if (!gleich(neu.sloganUebersetzungen, gespeichert.current.sloganUebersetzungen)) {
      neu.sloganUebersetzungen = sloganUebersetzungenZumSpeichern(neu.sloganUebersetzungen || {});
    }
    const logoGeaendert = !gleich(neu.appLogoImage, gespeichert.current.appLogoImage);
    if (logoGeaendert || (isAdmin && neu.appLogoImage && !neu.appLogoImageUrl)) {
      neu.appLogoImageUrl = await logoAdresse(neu.appLogoImage);
      setze('appLogoImageUrl', neu.appLogoImageUrl);
    }
    const geaendert = Object.fromEntries(
      Object.entries(neu).filter(([feld, wert]) => !gleich(wert, gespeichert.current[feld]))
    );
    await saveSettings(geaendert);
    gespeichert.current = { ...gespeichert.current, ...geaendert };
    return geaendert;
  };

  /** Setzt alle Listen auf ihre Vorgabe zurück und speichert das sofort. */
  const setzeListenZurueck = async () => {
    const vorgaben = listenVorgaben();
    await saveSettings(vorgaben);
    gespeichert.current = { ...gespeichert.current, ...vorgaben };
    setWerte((bisher) => ({ ...bisher, ...vorgaben }));
  };

  return { werte, setWerte, setze, speichere, setzeListenZurueck };
}
