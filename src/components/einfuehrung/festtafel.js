import { canEditRecipes } from '../../utils/userManagement';

/**
 * Einführung der Festtafel (docs/vorhaben/onboarding-videos.md): nur die Favoriten zeigen, wieder alle zeigen, der Knopf für ein neues
 * Menü, ein Menü öffnen. Den Knopf hat der Eigentümer am 01.01.2027 genannt („Ablaufplan 5“), die übrigen Schritte sind ein Vorschlag.
 * Ist die Festtafel leer, bleibt ein Schritt: das erste Menü anlegen. Aufbau eines Schritts: SeitenEinfuehrung.js.
 *
 * Die Stellen setzt die Seite (MenuList.js): `data-einfuehrung="festtafel-favoriten"` mit `data-gewaehlt` am Favoriten-Knopf,
 * `data-einfuehrung="festtafel-menue"` an jeder Kachel, `data-einfuehrung="festtafel-neu"` am Knopf für ein neues Menü.
 */

/** Steht das Element auf der Seite, oder ist es nur für eine andere Bildschirmbreite da? */
const zuSehen = (el) => el.getClientRects().length > 0;

const finde = (selektor) => [...document.querySelectorAll(selektor)].find(zuSehen) || null;

const favoriten = () => finde('[data-einfuehrung="festtafel-favoriten"]');

const nurFavoriten = () => favoriten()?.dataset.gewaehlt === 'ja';

// Die runden Knöpfe schweben über den Kacheln: Je enger der Rahmen, desto weniger von ihnen steht scharf neben dem Knopf
const KNOPF_RAND = 4;

const mitMenue = ({ menues }) => menues.length > 0;

const neuesMenue = () => finde('[data-einfuehrung="festtafel-neu"]');

const SCHRITTE = [
  {
    text: 'festtafelFavoriten',
    wenn: mitMenue,
    ziel: () => (nurFavoriten() ? null : favoriten()),
    erledigt: nurFavoriten,
    rund: true,
    rand: KNOPF_RAND,
  },
  {
    text: 'festtafelAlle',
    wenn: mitMenue,
    ziel: () => (nurFavoriten() ? favoriten() : null),
    erledigt: () => !nurFavoriten(),
    rund: true,
    rand: KNOPF_RAND,
  },
  {
    text: 'festtafelNeuesMenue',
    // Den Knopf hat nur, wer Menüs anlegen darf: dieselbe Rolle, die Rezepte anlegt (app/useAppDaten.js, `darfAnlegen`)
    wenn: (kontext) => mitMenue(kontext) && canEditRecipes(kontext.currentUser),
    ziel: neuesMenue,
    // Der Tipp zählt nur: Der echte öffnete mitten in der Einführung das Formular (regeln.md R12)
    ereignis: 'click',
    ohneWirkung: true,
    rund: true,
    rand: KNOPF_RAND,
  },
  {
    text: 'festtafelMenue',
    wenn: mitMenue,
    ziel: () => finde('[data-einfuehrung="festtafel-menue"]'),
    // Der Tipp öffnet das Menü: Danach steht die Festtafel nicht mehr da, an der die Einführung es ablesen könnte
    ereignis: 'click',
    verlaesst: true,
  },
  {
    // Ohne Menü gibt es nichts zu filtern und nichts zu öffnen. Wer keins anlegen darf, hat den Knopf nicht: Dann kommt die
    // Einführung erst, wenn es ein Menü gibt.
    text: 'festtafelNeu',
    wenn: (kontext) => !mitMenue(kontext),
    ziel: neuesMenue,
    ereignis: 'click',
    verlaesst: true,
    rund: true,
    rand: KNOPF_RAND,
  },
];

export default { bereich: 'festtafel', schritte: SCHRITTE };
