import { useCallback, useEffect, useState } from 'react';
import { loginUser, logoutUser, onAuthStateChange, getRolePermissions, ROLE_PERMISSIONS_DEFAULT } from '../utils/userManagement';
import { vergissEingaben } from '../utils/eingabenSpeicher';
import { clearSessionSnapshot } from '../utils/sessionRestore';

// Rechte einer Rolle (rolePermissions/{rolle}), die ohne Eintrag nicht gelten
const RECHTE = [
  'settingsAccess', 'fotoscan', 'webimport', 'appCalls', 'appCallsMenu', 'recipeImport', 'deleteRating', 'sortCarousel', 'tagesmenuTestmode',
  'themeToggle', 'startseite', 'kuecheFab', 'onboardingTestmode', 'addTutorial', 'editTutorial', 'fuerDichEntdeckt', 'follow', 'eventplanung',
  'versionDictation', 'parallelKochen', 'weinprofilEinblick', 'sprachwahl',
];

/** Nutzer samt den Rechten seiner Rolle, jedes als eigenes Feld */
function mitRechten(user, rechteJeRolle = {}) {
  const rechte = rechteJeRolle[user.role] || {};
  return {
    ...user,
    ...Object.fromEntries(RECHTE.map((recht) => [recht, rechte[recht] ?? false])),
    printRecipe: rechte.printRecipe ?? true,
    recipeIndex: rechte.recipeIndex ?? ROLE_PERMISSIONS_DEFAULT[user.role]?.recipeIndex ?? false,
  };
}

/**
 * Wer angemeldet ist, samt den Rechten seiner Rolle.
 *
 * `currentUser` bleibt nach der Anmeldung dasselbe Objekt, bis sich am Profil etwas ändert (`aendereNutzer`): Die Rechte lädt sie deshalb
 * nur einmal, bevor sie den Nutzer meldet.
 *
 * @returns {{currentUser: object|null, aendereNutzer: function(object): void, laedt: boolean, selbstAngemeldet: boolean,
 *   mussPasswortAendern: boolean, passwortGeaendert: function(): void, anmelden: function(string, string): Promise<object>,
 *   abmelden: function(): Promise<void>}} `laedt`, bis feststeht, ob jemand angemeldet ist. `selbstAngemeldet`: Seit dem Laden der Seite
 *   war niemand angemeldet, die Anmeldung ist also neu und nicht aus der letzten Sitzung übernommen
 */
export default function useAnmeldung() {
  const [currentUser, setCurrentUser] = useState(null);
  const [laedt, setLaedt] = useState(true);
  const [selbstAngemeldet, setSelbstAngemeldet] = useState(false);
  const [mussPasswortAendern, setMussPasswortAendern] = useState(false);

  useEffect(() => {
    // Zählt mit jeder Meldung hoch: Rechte, die noch unterwegs sind, gelten nicht mehr, wenn sich inzwischen jemand abgemeldet hat
    let meldung = 0;
    const abbestellen = onAuthStateChange(async (user) => {
      meldung += 1;
      const diese = meldung;
      if (!user) {
        setCurrentUser(null);
        setSelbstAngemeldet(true);
        setLaedt(false);
        return;
      }
      const angemeldet = mitRechten(user, await getRolePermissions());
      if (diese !== meldung) return;
      setCurrentUser(angemeldet);
      if (angemeldet.requiresPasswordChange) setMussPasswortAendern(true);
      setLaedt(false);
    });
    return () => {
      meldung += 1;
      abbestellen();
    };
  }, []);

  /** Übernimmt geänderte Felder des eigenen Profils; gespeichert sind sie da schon */
  const aendereNutzer = useCallback((felder) => setCurrentUser((bisher) => bisher && { ...bisher, ...felder }), []);

  // Anmelden und Abmelden ändern `currentUser` nicht selbst, das meldet onAuthStateChange
  const anmelden = async (email, passwort) => {
    const ergebnis = await loginUser(email, passwort);
    if (ergebnis.success && ergebnis.requiresPasswordChange) setMussPasswortAendern(true);
    return ergebnis;
  };

  const abmelden = async () => {
    // Danach gibt es nichts mehr, wohin die App zurückkehren soll: Die nächste Person an diesem Gerät landete sonst im Rezept der vorigen
    clearSessionSnapshot();
    vergissEingaben({ auchFremde: true });
    await logoutUser();
    setMussPasswortAendern(false);
  };

  return {
    currentUser, aendereNutzer, laedt, selbstAngemeldet, mussPasswortAendern,
    passwortGeaendert: () => setMussPasswortAendern(false),
    anmelden, abmelden,
  };
}
