import { useCallback, useState } from 'react';
import { merkeAnsicht } from '../utils/fehlerMeldung';

// Bereiche mit eigener Ansicht. Alle anderen Namen zeigen das Kochbuch, auch `seasonalRecipes`
const EIGENE_ANSICHT = new Set([
  'startseite', 'menus', 'groups', 'tagesmenu', 'atelierCategorySelection', 'kueche', 'appCalls', 'meineKuechenstars', 'eventplanung', 'events',
]);
const OHNE_LEISTE = new Set(['atelierCategorySelection', 'events']);

// Was über einem Bereich offen sein kann. Ein Wechsel des Bereichs schließt alles davon, auch was hier später dazukommt: Früher zählte er
// einzeln auf, was zu schließen ist, und Profil und Tutorialformular fehlten darin.
const NICHTS_OFFEN = {
  isSettingsOpen: false,
  profil: null, // { userId, ausNetzwerk }: aus der Netzwerk-Seite geöffnet, führt „Zurück“ dorthin
  selectedRecipe: null,
  selectedMenu: null,
  selectedGroup: null,
  // Formulare mit dem, was sie bearbeiten; null, wenn sie zu sind
  rezeptFormular: null, // siehe useRezeptformular
  menueFormular: null, // { menu }, ohne Menü zum Anlegen
  tutorialFormular: null, // { tutorial }, ohne Tutorial zum Anlegen
  // Unterseiten, auf denen die untere Leiste Platz macht
  isPrivateListSettingsTabOpen: false,
  isKuechePersonalDataOpen: false,
};

const ERSTER_REITER = { activeTab: 'app', visibleTabs: null };

// Was Ansicht.js statt eines Formulars zeigt, solange es offen ist
const VOR_ALLEN_FORMULAREN = { isSettingsOpen: false, profil: null, selectedRecipe: null, tutorialFormular: null };
const DAVOR = {
  rezeptFormular: VOR_ALLEN_FORMULAREN,
  menueFormular: { ...VOR_ALLEN_FORMULAREN, rezeptFormular: null, selectedMenu: null },
};

/**
 * Welches Formular offen ist: `key` in Ansicht.js und Name seiner Eingaben (useUngespeicherteEingaben.js). Ein anderes Rezept oder Menü ist ein
 * neues Formular, und eines, das zurückgeholte Eingaben zeigt, auch (`fassung`). null, solange noch keines zu sehen ist
 */
export const formularSchluessel = {
  rezeptFormular: (formular) => {
    if (!formular || formular.beschreiben) return null;
    const { recipe, neueVersion, webimportUrl, fassung = '' } = formular;
    return ['rezept', recipe?.id ?? 'neu', neueVersion ? 'version' : '', webimportUrl, fassung].join('|');
  },
  menueFormular: (formular) => formular && ['menue', formular.menu?.id ?? 'neu', formular.fassung ?? ''].join('|'),
};

// Was über dem Bereich zu sehen ist, wenn mehreres offen ist: dieselbe Reihenfolge wie in Ansicht.js. Der Name steht in Fehlermeldungen
// (ANSICHTEN in functions/shared/fehlerListen.js).
const NAMEN_DARUEBER = [
  ['isSettingsOpen', 'einstellungen'], ['profil', 'profil'], ['selectedRecipe', 'rezept'], ['tutorialFormular', 'tutorialformular'],
  ['rezeptFormular', 'rezeptformular'], ['selectedMenu', 'menue'], ['menueFormular', 'menueformular'], ['selectedGroup', 'liste'],
];

/** Schließt das Rezept, für `oeffne`. Beschreibt darin gerade jemand eine eigene Version, endet auch das. Jedes andere Formular lag darunter und bleibt */
export const ohneRezept = ({ rezeptFormular }) => ({ selectedRecipe: null, ...(rezeptFormular?.beschreiben && { rezeptFormular: null }) });

/**
 * Wo in der App jemand gerade ist: der Bereich (`currentView`) und was darüber offen ist (Rezept, Menü, Liste, Profil, Formulare,
 * Einstellungen). Was davon zu sehen ist, wenn mehreres offen ist, entscheidet Ansicht.js.
 *
 * @param {string} startAnsicht - Bereich, mit dem die App beginnt; zählt nur beim ersten Mal
 */
export default function useNavigation(startAnsicht) {
  const [bereich, setBereich] = useState({ currentView: startAnsicht, groupsOpenedFromStartseite: false });
  const [offen, setOffen] = useState(NICHTS_OFFEN);
  // Küchenbetrieb: offener Reiter und die Reiter, auf die der Knopf der Startseite oder der Küche ihn beschränkt (null: alle)
  const [kuechenbetrieb, setKuechenbetrieb] = useState(ERSTER_REITER);
  // „Chefkoch“ öffnet gleich die persönlichen Daten
  const [oeffnePersonalData, setOeffnePersonalData] = useState(false);
  // Liste des Ateliers, aus der ein Rezept geöffnet wurde: Dorthin führt „Zurück“
  const [atelierStand, setAtelierStand] = useState(null);

  /** Öffnet oder schließt, was in NICHTS_OFFEN steht: die Felder, die sich ändern, oder eine Funktion, die sie aus dem Stand baut */
  const oeffne = useCallback((teil) => setOffen((bisher) => {
    const aenderung = typeof teil === 'function' ? teil(bisher) : teil;
    return Object.keys(aenderung).every((feld) => Object.is(bisher[feld], aenderung[feld])) ? bisher : { ...bisher, ...aenderung };
  }), []);

  /** Wechselt den Bereich und schließt alles, was über dem alten offen war */
  const wechsle = useCallback((view, { activeTab = ERSTER_REITER.activeTab, visibleTabs = null } = {}) => {
    // Die Übersicht der Listen führt dorthin zurück, wo sie geöffnet wurde
    setBereich((bisher) => ({ currentView: view, groupsOpenedFromStartseite: view === 'groups' && bisher.currentView === 'startseite' }));
    setKuechenbetrieb({ activeTab, visibleTabs });
    setOffen(NICHTS_OFFEN);
  }, []);

  /** Kehrt zu einem früheren `stand` zurück und zeigt dort ein Formular, vor dem nichts anderes mehr offen ist */
  const zeigeFormular = useCallback((frueher, feld, formular) => {
    setBereich(frueher.bereich);
    setKuechenbetrieb(frueher.kuechenbetrieb);
    setOffen({ ...frueher.offen, ...DAVOR[feld], [feld]: formular });
  }, []);

  const { currentView } = bereich;
  const { isSettingsOpen, selectedRecipe, selectedMenu, profil, rezeptFormular, menueFormular, tutorialFormular } = offen;
  const formularOffen = Boolean(rezeptFormular || menueFormular || tutorialFormular);
  // Wo jemand ist: Geht es woanders weiter, versucht es die Fehlergrenze wieder, und die Seite beginnt oben (useSeitenstelle.js). Darin steht
  // nur, was jemand selbst öffnet, und davon die ID: Zählte auch jeder neue Stand der Daten oder was Ansichten beim Auf- und Abbau melden,
  // begänne eine kaputte endlos von vorn. Beschreibt jemand eine eigene Version, bleibt das Rezept dahinter stehen.
  const ort = JSON.stringify([
    currentView, isSettingsOpen, profil?.userId, selectedRecipe?.id, selectedMenu?.id, offen.selectedGroup?.id,
    rezeptFormular && !rezeptFormular.beschreiben ? [rezeptFormular.recipe?.id] : null,
    menueFormular && [menueFormular.menu?.id], tutorialFormular && [tutorialFormular.tutorial?.id],
  ]);
  merkeAnsicht(NAMEN_DARUEBER.find(([feld]) => offen[feld])?.[1] || currentView);
  // Das Kochbuch bleibt stehen, solange ein Rezept oder Profil darüber offen ist, nur ausgeblendet: Baute es sich beim Zurück neu auf,
  // begänne die Liste kurz oben, spränge zur alten Stelle und lüde alle Bilder neu.
  const kochbuchSteht = !isSettingsOpen && !formularOffen && !selectedMenu && !EIGENE_ANSICHT.has(currentView);

  return {
    ...bereich,
    ...offen,
    ort,
    stand: { bereich, offen, kuechenbetrieb },
    kuechenbetrieb,
    setKuechenbetriebTab: (activeTab) => setKuechenbetrieb((bisher) => ({ ...bisher, activeTab })),
    oeffnePersonalData,
    setOeffnePersonalData,
    atelierStand,
    setAtelierStand,
    formularOffen,
    // Ein Formular, in dem jemand selbst etwas eingibt, und nicht nur einen fertigen Import prüft
    eigeneEingaben: formularOffen && !rezeptFormular?.recipe?.isTemp,
    // Nichts über dem Bereich offen, was ihn verdeckt
    bereichSichtbar: !isSettingsOpen && !formularOffen && !selectedRecipe && !selectedMenu && !profil,
    kochbuchSteht,
    kochbuchSichtbar: kochbuchSteht && !selectedRecipe && !profil,
    // Die untere Leiste: `hatLeiste`, wo sie hingehört, `leisteSichtbar`, wo sie auch zu sehen ist
    hatLeiste: isSettingsOpen || (
      !formularOffen && !selectedRecipe && !selectedMenu && !offen.isPrivateListSettingsTabOpen && !offen.isKuechePersonalDataOpen
    ),
    leisteSichtbar: !OHNE_LEISTE.has(currentView),
    oeffne,
    wechsle,
    zeigeFormular,
  };
}
