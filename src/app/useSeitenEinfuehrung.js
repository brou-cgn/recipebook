import { useCallback, useState } from 'react';
import folgenVon from '../components/einfuehrung/folgen';
import { shouldShowOnboardingOverlay } from '../utils/onboardingSettings';
import { merkeEinfuehrungGesehen } from '../utils/userManagement';

/** Nur mit dem Finger auf dem Handy: Die Einführungen führen durch Gesten und Knöpfe, die es am Rechner so nicht gibt */
const istHandy = () => window.innerWidth <= 768 && Boolean(window.matchMedia?.('(pointer: coarse)')?.matches);

const KEINE = [];

/** Ein Rezept oder Menü, frisch geöffnet: Noch fand keine Folge ihre Stellen nicht (`leer`), auf keiner Seite lief eine (`fertig`) */
const neuerBesuch = (besuch) => ({ besuch, leer: KEINE, fertig: KEINE });

/**
 * Was auf einer Seite ansteht: ihre Folgen in der Reihenfolge, in der sie laufen, ohne die gesehenen und die ausgesetzten. Eine
 * Folge, deren Funktion die Rolle nicht hat, steht nicht an (folgen.js): Sie gilt so auch nach „Überspringen“ nicht als gesehen
 */
const anstehendeFolgen = (seite, gesehen, ausgesetzt, currentUser) => folgenVon(seite, currentUser)
  .filter((folge) => !gesehen.includes(folge) && !ausgesetzt.includes(folge));

/**
 * Ob jemand jetzt eine Einführung bekommt (components/einfuehrung/, docs/vorhaben/onboarding-videos.md): beim Öffnen einer Seite die
 * erste ihrer Folgen, die er noch nie beendet oder übersprungen hat. Ist sie zu Ende und steht die Seite noch offen da, folgt die
 * nächste. Wer die Seite kennt, sieht so nur, was seither dazugekommen ist, und wer neu ist, alles nacheinander (regeln.md R8).
 *
 * Wie jede Einführung der App sieht sie nur, wessen Rolle die Berechtigung „Onboarding-Testmodus“ hat, und nur, solange der Testmodus
 * eingeschaltet ist (Einstellungen › Allgemein).
 *
 * „Gesehen“ steht je Folge am Profil (`einfuehrungenGesehen`), gilt also auf jedem Gerät. Gäste haben kein Profil und bekommen keine
 * Einführung.
 *
 * Steht ein Rezept oder ein Menü offen (`besuch`), gilt beides je Besuch (regeln.md R3 und R8): Ist eine Folge der Seite zu Ende
 * gelaufen, folgt am selben Rezept keine weitere von ihr, die nächste beginnt am nächsten geöffneten. So verteilen sich die Folgen
 * der Rezeptansicht auf mehrere Rezepte, und wer aus dem Kochmodus zurückkommt, steht nicht gleich in der nächsten. Und fand eine
 * Folge an diesem Rezept keine ihrer Stellen (das Schloss gibt es nur am eigenen, das noch nicht alle sehen), versucht sie es am
 * nächsten wieder, nicht erst nach dem nächsten Start der App.
 *
 * @param {object} args
 * @param {object} args.currentUser
 * @param {function(object): void} args.aendereNutzer - aus useAnmeldung
 * @param {boolean} args.testmodus - der Onboarding-Testmodus der App (useOnboardingTestmodus)
 * @param {?string} args.seite - die Seite, die gerade offen dasteht und eine Einführung hat ('kochbuch'), sonst null
 * @param {?string} [args.besuch] - das Rezept oder Menü, das gerade geöffnet ist (seine ID), auch wenn davor etwas anderes offen
 *   ist oder es im Kochmodus steht; sonst null
 * @returns {{seite: ?string, folge: ?string, beende: function(string): void}} `seite` und ihre `folge`, solange eine dran ist
 */
export default function useSeitenEinfuehrung({ currentUser, aendereNutzer, testmodus, seite, besuch = null }) {
  const { id, isGuest } = currentUser;
  const gesehen = currentUser.einfuehrungenGesehen || KEINE;
  // Folgen, die diesmal keine ihrer Stellen fanden
  const [ausgesetzt, setAusgesetzt] = useState(KEINE);
  // Was am geöffneten Rezept oder Menü schon war. Mit jedem Öffnen beginnt das neu, auch wenn es dasselbe Rezept ist: Dazwischen
  // stand keins offen
  const [gemerkt, setGemerkt] = useState(() => neuerBesuch(besuch));
  if (gemerkt.besuch !== besuch) setGemerkt(neuerBesuch(besuch));
  const amBesuch = gemerkt.besuch === besuch ? gemerkt : neuerBesuch(besuch);
  const ohne = besuch ? amBesuch.leer : ausgesetzt;
  const darf = Boolean(seite) && !isGuest && shouldShowOnboardingOverlay(currentUser, testmodus) && istHandy()
    && !amBesuch.fertig.includes(seite);
  const folge = (darf && anstehendeFolgen(seite, gesehen, ohne, currentUser)[0]) || null;

  const beende = useCallback((grund) => {
    // Nichts gezeigt heißt nicht gesehen: Am nächsten Rezept oder Menü versucht sie es wieder, sonst beim nächsten Start der App
    if (grund === 'leer') {
      if (besuch) setGemerkt({ ...amBesuch, leer: [...amBesuch.leer, folge] });
      else setAusgesetzt((bisher) => [...bisher, folge]);
      return;
    }
    if (besuch) setGemerkt({ ...amBesuch, fertig: [...amBesuch.fertig, seite] });
    // „Überspringen“ gilt allem, was auf der Seite ansteht: Sonst begänne nach dem Tipp gleich die nächste Folge
    const erledigt = grund === 'uebersprungen' ? anstehendeFolgen(seite, gesehen, ohne, currentUser) : [folge];
    // Erst die App, dann das Profil: Scheitert das Speichern, bleibt die Einführung wenigstens bis zum nächsten Start weg
    aendereNutzer({ einfuehrungenGesehen: [...gesehen, ...erledigt] });
    merkeEinfuehrungGesehen(id, erledigt)
      .catch((error) => console.error('Einführung nicht als gesehen gespeichert:', error));
  }, [aendereNutzer, amBesuch, besuch, currentUser, folge, gesehen, id, ohne, seite]);

  return { seite: folge ? seite : null, folge, beende };
}
