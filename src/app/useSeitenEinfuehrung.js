import { useCallback, useEffect, useRef, useState } from 'react';
import folgenVon from '../components/einfuehrung/folgen';
import { shouldShowOnboardingOverlay } from '../utils/onboardingSettings';
import { darfEinfuehrungenTesten, merkeEinfuehrungGesehen } from '../utils/userManagement';

/** Nur mit dem Finger auf dem Handy: Die Einführungen führen durch Gesten und Knöpfe, die es am Rechner so nicht gibt */
const istHandy = () => window.innerWidth <= 768 && Boolean(window.matchMedia?.('(pointer: coarse)')?.matches);

const KEINE = [];

/** Was auf einer Seite ansteht: ihre Folgen in der Reihenfolge, in der sie laufen, ohne die gesehenen und die ausgesetzten */
const anstehendeFolgen = (seite, gesehen, ausgesetzt) => folgenVon(seite)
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
 * Zum Testen stellen Admins und Moderatoren in den persönlichen Daten „Einführungen immer zeigen“ an (regeln.md R9). Dann gilt nichts
 * als gesehen: Was am Profil steht, zählt nicht, und es kommt nichts dazu. Damit eine Einführung nicht im Kreis läuft, zählt nur, was
 * seit dem Öffnen der Seite schon lief. Steht die Seite erneut offen da und sind alle ihre Folgen durch, beginnt es von vorn.
 *
 * @param {object} args
 * @param {object} args.currentUser
 * @param {function(object): void} args.aendereNutzer - aus useAnmeldung
 * @param {boolean} args.testmodus - der Onboarding-Testmodus der App (useOnboardingTestmodus)
 * @param {?string} args.seite - die Seite, die gerade offen dasteht und eine Einführung hat ('kochbuch'), sonst null
 * @returns {{seite: ?string, folge: ?string, beende: function(string): void}} `seite` und ihre `folge`, solange eine dran ist
 */
export default function useSeitenEinfuehrung({ currentUser, aendereNutzer, testmodus, seite }) {
  const { id, isGuest } = currentUser;
  const immer = Boolean(currentUser.einfuehrungenImmerZeigen) && darfEinfuehrungenTesten(currentUser);
  // Mit „Einführungen immer zeigen“: die Folgen, die seit dem Öffnen ihrer Seite schon liefen
  const [runde, setRunde] = useState(KEINE);
  const gesehen = immer ? runde : currentUser.einfuehrungenGesehen || KEINE;
  // Folgen, die diesmal keine ihrer Stellen fanden
  const [ausgesetzt, setAusgesetzt] = useState(KEINE);
  const darf = Boolean(seite) && !isGuest && shouldShowOnboardingOverlay(currentUser, testmodus) && istHandy();
  const folge = (darf && anstehendeFolgen(seite, gesehen, ausgesetzt)[0]) || null;

  // Die Seite steht erneut offen da: Sind alle ihre Folgen durch, ist die Runde zu Ende, und die nächste beginnt. Mittendrin bleibt sie
  // stehen: Führt eine Folge von der Seite weg, ist beim Zurückkommen die nächste dran, nicht wieder die erste.
  const zuletzt = useRef(null);
  useEffect(() => {
    if (seite === zuletzt.current) return;
    zuletzt.current = seite;
    if (!seite) return;
    const folgen = folgenVon(seite);
    setRunde((bisher) => {
      const durch = folgen.some((name) => bisher.includes(name))
        && folgen.every((name) => bisher.includes(name) || ausgesetzt.includes(name));
      return durch ? bisher.filter((name) => !folgen.includes(name)) : bisher;
    });
  }, [seite, ausgesetzt]);

  const beende = useCallback((grund) => {
    // Nichts gezeigt heißt nicht gesehen: Beim nächsten Start der App versucht sie es wieder
    if (grund === 'leer') {
      setAusgesetzt((bisher) => [...bisher, folge]);
      return;
    }
    // „Überspringen“ gilt allem, was auf der Seite ansteht: Sonst begänne nach dem Tipp gleich die nächste Folge
    const erledigt = grund === 'uebersprungen' ? anstehendeFolgen(seite, gesehen, ausgesetzt) : [folge];
    // Mit „Einführungen immer zeigen“ merkt sich die App nichts: Die Folgen sind nur für diesmal durch
    if (immer) {
      setRunde((bisher) => [...bisher, ...erledigt]);
      return;
    }
    // Erst die App, dann das Profil: Scheitert das Speichern, bleibt die Einführung wenigstens bis zum nächsten Start weg
    aendereNutzer({ einfuehrungenGesehen: [...gesehen, ...erledigt] });
    merkeEinfuehrungGesehen(id, erledigt)
      .catch((error) => console.error('Einführung nicht als gesehen gespeichert:', error));
  }, [aendereNutzer, ausgesetzt, folge, gesehen, id, immer, seite]);

  return { seite: folge ? seite : null, folge, beende };
}
