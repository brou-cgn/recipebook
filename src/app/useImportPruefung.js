import { useCallback, useEffect, useRef, useState } from 'react';
import { appendPushLog } from '../utils/pushTapHandoff';
import { reconnectFirestore } from '../utils/firestoreReconnect';
import { updateAppBadge } from '../utils/appBadge';
import { zurPruefung } from './useRezeptformular';

// So lange wartet ein Tipp auf „Rezept bereit zur Prüfung“ auf sein Rezept, danach öffnet sich das erste, das wartet
const WARTEZEIT_MS = 30000;

/**
 * Fertige Importe, die jemand noch prüfen muss, öffnen sich im Rezeptformular: beim Betreten des Kochbuchs einer nach dem anderen und
 * nach einem Tipp auf die Push-Nachricht genau der angetippte.
 *
 * @param {Array} reviewRecipes - fertige Importe (useRecipeImportQueue)
 * @param {object} nav - aus useNavigation
 * @param {object} startlinks - aus useStartlinks; `links.importPruefung` ist der Tipp
 * @returns {{zurUebersicht: function(): void, merkeGeprueft: function(string): void}} `zurUebersicht` führt ins Kochbuch und öffnet den
 *   ersten wartenden Import
 */
export default function useImportPruefung(reviewRecipes, nav, { links, erledige }) {
  const { currentView, kochbuchSichtbar, formularOffen, eigeneEingaben, oeffne, wechsle } = nav;
  const tipp = links.importPruefung;

  // Die Zahl der wartenden Importe steht auch am Symbol der installierten App
  useEffect(() => {
    updateAppBadge(reviewRecipes.length);
  }, [reviewRecipes.length]);

  // Bestätigt oder verworfen, aber vielleicht noch in der Liste: Das Formular schließt sich, bevor das Abo den Import herausnimmt
  const geprueft = useRef(new Set());
  const merkeGeprueft = useCallback((id) => geprueft.current.add(id), []);
  const oeffneNaechsten = useCallback(() => {
    const naechster = reviewRecipes.find(({ id }) => !geprueft.current.has(id));
    if (naechster) oeffne({ rezeptFormular: zurPruefung(naechster) });
  }, [reviewRecipes, oeffne]);
  const zurUebersicht = useCallback(() => {
    wechsle('recipes');
    oeffneNaechsten();
  }, [wechsle, oeffneNaechsten]);

  // Beim Betreten der Übersicht und jedes Mal, wenn sich darüber etwas schließt, auch das Formular mit dem vorigen Import. Wird einer
  // fertig, während jemand dort schon stöbert, bleibt die Übersicht stehen; dasselbe gilt beim Start der App.
  const inUebersicht = currentView === 'recipes' && kochbuchSichtbar;
  const warInUebersicht = useRef(true);
  useEffect(() => {
    geprueft.current.forEach((id) => {
      if (!reviewRecipes.some((r) => r.id === id)) geprueft.current.delete(id);
    });
    // Wartet ein Tipp auf sein Rezept, entscheidet er, was aufgeht
    if (inUebersicht && !warInUebersicht.current && !tipp) oeffneNaechsten();
    warInUebersicht.current = inUebersicht;
  }, [inUebersicht, reviewRecipes, tipp, oeffneNaechsten]);

  // Der Tipp trifft oft auf eine App, die im Hintergrund schlief: Ihre Liste ist die von vorher, und das Abo braucht einen Moment, bis
  // es den fertigen Import bringt.
  const [wartezeitUm, setWartezeitUm] = useState(false);
  useEffect(() => {
    if (!tipp) return undefined;
    const uhr = setTimeout(() => setWartezeitUm(true), WARTEZEIT_MS);
    return () => {
      clearTimeout(uhr);
      setWartezeitUm(false);
    };
  }, [tipp]);

  const wartetAufRezept = useRef(null); // Tipp, für den die Übersicht schon offen ist
  const wartetAufFormular = useRef(false);
  useEffect(() => {
    if (!tipp) return;
    const ziel = reviewRecipes.find(({ id }) => id === tipp);
    const ohneId = tipp === '1'; // Nachricht ohne ID: Es genügt, dass irgendein Import wartet
    if (!ziel && (ohneId ? reviewRecipes.length === 0 : !wartezeitUm)) {
      if (wartetAufRezept.current === tipp) return;
      wartetAufRezept.current = tipp;
      // Gleich in die Übersicht (ein Hinweis sagt, dass das Rezept kommt) und die Verbindung neu aufbauen, statt zu warten, bis Firestore
      // merkt, dass sie im Hintergrund abgerissen ist
      appendPushLog('Warte auf Rezept, Verbindung neu aufbauen', tipp);
      reconnectFirestore();
      if (!formularOffen) wechsle('recipes');
      return;
    }
    // Ein Formular, das selbst einen Import prüft, räumt der Tipp; dessen Import bleibt in der Liste. Eigene Eingaben gehen vor: Dann wartet
    // er, bis das Formular zu ist.
    if (eigeneEingaben) {
      if (!wartetAufFormular.current) appendPushLog('Warte auf Schließen des Formulars', tipp);
      wartetAufFormular.current = true;
      return;
    }
    wartetAufFormular.current = false;
    if (ziel) {
      appendPushLog('Prüf-Rezept geöffnet', `${ziel.id} – ${ziel.title || ''}`);
      wechsle('recipes');
      oeffne({ rezeptFormular: zurPruefung(ziel) });
    } else {
      appendPushLog('Rezept nicht im Prüf-Stapel, Rückfall', `${tipp}; wartend: ${reviewRecipes.map(({ id }) => id).join(', ') || 'keins'}`);
      zurUebersicht();
    }
    wartetAufRezept.current = null;
    erledige('importPruefung');
  }, [tipp, reviewRecipes, wartezeitUm, formularOffen, eigeneEingaben, oeffne, wechsle, zurUebersicht, erledige]);

  return { zurUebersicht, merkeGeprueft };
}
