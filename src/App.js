import React, { useCallback, useEffect, useState } from 'react';
import './App.css';
import './components/UndoSnackbar.css';
import SplashScreen from './components/SplashScreen';
import { NutritionReferenceProvider } from './contexts/NutritionReferenceContext';
import { RecipeImportQueueProvider } from './contexts/RecipeImportQueueContext';
import { useSprache, useSpracheFuerNutzer } from './contexts/SpracheContext';
import { applyDarkModePreference, applyTileSizePreference, getListenUebersetzungen } from './utils/customLists';
import { merkeAnsicht } from './utils/fehlerMeldung';
import { isRecoveryNavigation } from './utils/navigationType';
import AnmeldeSeite from './app/AnmeldeSeite';
import GeteilteSeite from './app/GeteilteSeite';
import Hauptapp from './app/Hauptapp';
import useAnmeldung from './app/useAnmeldung';
import useGeteilteSeite from './app/useGeteilteSeite';
import useStartlinks from './app/useStartlinks';

const STARTBILD_AUSBLENDEN_MS = 380; // so lange dauert der Übergang an .splash-screen (SplashScreen.css)

/**
 * Entscheidet, was die Seite zeigt: einen geteilten Link, die Anmeldung oder die App selbst (Hauptapp.js). Alles Weitere steht in
 * src/app/, je Bereich ein Hook oder eine Ansicht.
 */
function App() {
  const anmeldung = useAnmeldung();
  const { currentUser, laedt } = anmeldung;
  const startlinks = useStartlinks();
  const { seite, weiterImKochbuch, schliesse } = useGeteilteSeite();

  // Sprache aus den persönlichen Einstellungen, ohne Anmeldung die des Browsers (docs/vorhaben/mehrsprachigkeit.md)
  useSpracheFuerNutzer(currentUser, { anmeldungGeprueft: !laedt });
  const { setzeListenUebersetzungen } = useSprache();
  useEffect(() => {
    // Übersetzungen der Auswahllisten; ohne sie bleibt alles im Original
    getListenUebersetzungen().then(setzeListenUebersetzungen).catch(() => setzeListenUebersetzungen(null));
  }, [setzeListenUebersetzungen]);

  useEffect(() => {
    applyTileSizePreference();
    applyDarkModePreference();
  }, []);

  // Das Startbild steht, bis die App ihre ersten Daten hat, und blendet dann aus. Nach einem Neustart, den niemand wollte, fehlt es ganz
  // (navigationType.js). Es ist immer das erste Kind der Seite: Sonst baute React es zwischendurch neu auf, und es begänne von vorn.
  const [startBereit, setStartBereit] = useState(false);
  const [startbildWeg, setStartbildWeg] = useState(isRecoveryNavigation);
  const meldeStartBereit = useCallback(() => setStartBereit(true), []);
  useEffect(() => {
    if (!startBereit || startbildWeg) return undefined;
    const uhr = setTimeout(() => setStartbildWeg(true), STARTBILD_AUSBLENDEN_MS);
    return () => clearTimeout(uhr);
  }, [startBereit, startbildWeg]);

  // Für Fehlermeldungen; in der App selbst sagt es useNavigation.js
  if (seite) merkeAnsicht(`link-${seite.art}`);
  else if (!currentUser) merkeAnsicht(laedt ? 'start' : 'anmeldung');

  // Wichtel-Link: Das Token darin ist die Berechtigung. Wer teilnimmt, wartet weder auf die Anmeldung noch auf das Startbild.
  if (seite?.art === 'wichteln') return <GeteilteSeite seite={seite} currentUser={currentUser} onClose={schliesse} />;

  const geteilteSeite = seite && <GeteilteSeite seite={seite} currentUser={currentUser} onClose={schliesse} />;
  const hauptapp = !seite && currentUser && (
    <Hauptapp
      key={currentUser.id}
      anmeldung={anmeldung}
      startlinks={startlinks}
      weiterImKochbuch={weiterImKochbuch}
      onStartBereit={meldeStartBereit}
    />
  );

  return (
    <>
      {!startbildWeg && (laedt || hauptapp) && <SplashScreen exiting={startBereit} />}
      {!laedt && (geteilteSeite || hauptapp ? (
        <NutritionReferenceProvider>
          <RecipeImportQueueProvider userId={currentUser?.id}>{geteilteSeite || hauptapp}</RecipeImportQueueProvider>
        </NutritionReferenceProvider>
      ) : (
        <AnmeldeSeite onLogin={anmeldung.anmelden} importWartet={Boolean(startlinks.links.webimport)} />
      ))}
    </>
  );
}

export default App;
