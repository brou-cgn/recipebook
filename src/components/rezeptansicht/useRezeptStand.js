import { useEffect, useRef, useState } from 'react';
import { useTexte } from '../../contexts/SpracheContext';
import useSeitenstelle from '../../hooks/useSeitenstelle';
import rezeptansichtTexte from '../../i18n/texte/rezeptansicht';
import { faktorAusVerweis } from '../../utils/einkaufVerweise';
import { zeigeHinweis } from '../../utils/hinweis';

/** Beim Öffnen die Portionen aus dem Menü, sonst die des Rezepts */
const faktorAusMenue = (recipe, menuPortionCount) => (menuPortionCount != null && recipe.portionen ? menuPortionCount / recipe.portionen : 1);

/**
 * Was die Rezeptansicht gerade zeigt: das Rezept (das geöffnete, eine andere Version davon oder eines, das eine verlinkte Zutat
 * geöffnet hat), seine Portionen als Faktor, den Kochmodus und dessen Schritt.
 *
 * Mit einer Kochsitzung (Rollen-Flag parallelKochen) stehen Schritt und Portionen zugleich dort; dieser Hook hält beide gleich.
 *
 * @param {object} props
 * @param {object} props.initialRecipe - das geöffnete Rezept, bei jedem Schnappschuss ein neues Objekt
 * @param {object[]} props.allRecipes
 * @param {number|null} [props.menuPortionCount] - Portionen aus dem Menü
 * @param {boolean} props.quer - Handy im Querformat: öffnet den Kochmodus
 * @param {boolean} props.ausAblauf
 * @param {number|null} props.startSchritt - siehe RecipeDetail
 * @param {function(): void} [props.onGestartet]
 * @param {function(): void} props.onBack
 * @param {object} props.sitzung - aus useCookingSession
 * @param {boolean} props.parallel - kocht diese Ansicht in der Sitzung mit?
 */
export default function useRezeptStand({
  initialRecipe, allRecipes, menuPortionCount, quer, ausAblauf, startSchritt, onGestartet, onBack, sitzung, parallel,
}) {
  const tAnsicht = useTexte(rezeptansichtTexte);
  const [recipe, setRecipe] = useState(initialRecipe);
  const [faktor, setFaktor] = useState(() => faktorAusMenue(initialRecipe, menuPortionCount));
  const [kochmodus, setKochmodus] = useState(startSchritt !== null);
  const [schritt, setSchritt] = useState(startSchritt ?? 0);
  // Rezepte, von denen eine verlinkte Zutat weitergeführt hat, je mit dem Stand, zu dem „Schließen“ zurückkehrt:
  // { recipe, faktor, schritt, kochmodus }
  const [weg, setWeg] = useState([]);
  // Hat jemand hier selbst Portionen eingestellt? Dann gehen sie der angefangenen Einkaufsliste vor
  const portionenGewaehlt = useRef(false);
  // Und dem Menü, solange es sie noch nicht kennt; wer sie dort nicht speichern darf, behält sie, bis das Rezept zu ist
  const eigenePortionen = useRef(null);
  const kochmodusDurchDrehen = useRef(false);
  const inhaltRef = useRef(null);

  // Eine andere Version des Rezepts ist keine neue Ansicht
  useSeitenstelle([initialRecipe.id, ...weg.map((davor) => davor.recipe.id), kochmodus].join(' '));
  // Die Seite steht damit richtig, der Inhalt für sich noch nicht
  const nachOben = () => {
    if (inhaltRef.current) inhaltRef.current.scrollTop = 0;
  };

  // Wechselt das Rezept innerhalb der Ansicht, in ein verlinktes hinein oder zurück. Kocht es in der Kochsitzung schon mit, gelten deren
  // Schritt und Portionen, wie bei jedem Öffnen; mit anderen schrieben sich Ansicht und Sitzung endlos gegenseitig um
  const zeige = (naechstes, stand) => {
    const inSitzung = parallel ? sitzung.getCookingState(naechstes.id) : null;
    setRecipe(naechstes);
    setFaktor(inSitzung?.servingMultiplier ?? stand.faktor);
    setSchritt(inSitzung?.stepIndex ?? stand.schritt);
    setKochmodus(Boolean(inSitzung) || stand.kochmodus || quer);
    nachOben();
  };

  // Das Querformat öffnet den Kochmodus, das Zurückdrehen beendet ihn wieder. Aus dem Ablauf geöffnet, bleibt er, es sei denn, erst das
  // Drehen hat ihn geöffnet. `kochmodus` gehört dazu: Wer ihn vor dem Drehen selbst geöffnet hat, zählt auch
  useEffect(() => {
    if (quer) {
      if (!ausAblauf || !kochmodus) kochmodusDurchDrehen.current = true;
      if (!kochmodus) {
        setKochmodus(true);
        setSchritt(0);
      }
    } else if (kochmodusDurchDrehen.current) {
      kochmodusDurchDrehen.current = false;
      if (kochmodus) setKochmodus(false);
    }
  }, [quer, kochmodus, ausAblauf]);

  // Holt die Kochsitzung (Leiste, Schiene, Karussell, „läuft im Hintergrund“) das Rezept zurück, das nur ein verlinktes verdeckt,
  // bleibt `initialRecipe` dasselbe, und der Effekt darunter tut nichts
  const geoeffnetesId = useRef(null);
  const { lastOpened } = sitzung;
  useEffect(() => {
    const verdeckt = weg.length > 0 && initialRecipe.id === geoeffnetesId.current;
    if (!verdeckt || lastOpened?.recipeId !== initialRecipe.id) return;
    setWeg([]);
    zeige(initialRecipe, weg[0]);
  }, [lastOpened]); // eslint-disable-line react-hooks/exhaustive-deps

  // Firestore liefert mit jedem Schnappschuss für jedes Rezept ein neues Objekt, auch wenn sich nichts geändert hat. Als neu geöffnet gilt
  // deshalb nur ein Rezept mit anderer ID. Ein neuer Stand desselben Rezepts frischt den Inhalt auf und lässt stehen, was hier eingestellt
  // ist: Portionen, Bild, Stelle auf der Seite, gewählte Version (Tech-Check P47) und der Weg in ein verlinktes Rezept.
  useEffect(() => {
    const neuGeoeffnet = initialRecipe.id !== geoeffnetesId.current;
    geoeffnetesId.current = initialRecipe.id;
    if (!neuGeoeffnet) {
      setRecipe((offen) => (offen.id === initialRecipe.id ? initialRecipe : allRecipes.find((r) => r.id === offen.id) || offen));
      return;
    }
    setRecipe(initialRecipe);
    setWeg([]);
    setFaktor(faktorAusMenue(initialRecipe, menuPortionCount));
    nachOben();
  }, [initialRecipe]); // eslint-disable-line react-hooks/exhaustive-deps

  // Ändern sich die Portionen im Menü oder ist es erst nach dem Rezept geladen, gelten sie auch hier. Die eigenen, eben eingestellten gehen
  // vor, und in der Kochsitzung gelten deren Portionen
  const bekannteMenuePortionen = useRef(menuPortionCount);
  useEffect(() => {
    if (bekannteMenuePortionen.current === menuPortionCount) return;
    bekannteMenuePortionen.current = menuPortionCount;
    if (eigenePortionen.current !== null) {
      if (eigenePortionen.current === menuPortionCount) eigenePortionen.current = null;
      return;
    }
    if (weg.length > 0 || recipe.id !== initialRecipe.id) return;
    if (parallel && sitzung.getCookingState(initialRecipe.id)) return;
    setFaktor(faktorAusMenue(initialRecipe, menuPortionCount));
  }, [menuPortionCount]); // eslint-disable-line react-hooks/exhaustive-deps

  // Ein Rezept aus der Kochsitzung öffnet im Kochmodus, mit seinem Schritt und seinen Portionen. Aus dem Ablauf geöffnet, gelten dessen
  // Schritt und Portionen, auch in der Sitzung
  useEffect(() => {
    if (!parallel || startSchritt !== null) return;
    const inSitzung = sitzung.getCookingState(initialRecipe.id);
    if (!inSitzung) return;
    setKochmodus(true);
    setSchritt(inSitzung.stepIndex || 0);
    if (inSitzung.servingMultiplier != null) setFaktor(inSitzung.servingMultiplier);
  }, [initialRecipe.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Schritt und Portionen eines Rezepts der Sitzung mitschreiben, damit ein Wechsel sie wiederherstellt.
  // Nur auf Änderungen der Werte: Beim Wechsel selbst zeigt der erste Render noch die alten Werte.
  useEffect(() => {
    if (!parallel || !kochmodus) return;
    sitzung.saveCookingState(recipe.id, { stepIndex: schritt, servingMultiplier: faktor });
  }, [schritt, faktor]); // eslint-disable-line react-hooks/exhaustive-deps

  // Ein anderes Gerät hat den Schritt dieses Rezepts weitergeschaltet: hier nachziehen.
  // Läuft nur, wenn sich der Schritt in der Sitzung ändert; eigene Änderungen sind dort schon gleich.
  const schrittInSitzung = parallel ? sitzung.getCookingState(recipe.id)?.stepIndex : undefined;
  useEffect(() => {
    if (startSchritt !== null || !kochmodus || schrittInSitzung === undefined || schrittInSitzung === schritt) return;
    setSchritt(schrittInSitzung);
  }, [schrittInSitzung]); // eslint-disable-line react-hooks/exhaustive-deps

  // Das Rezept vorn im Kochmodus gilt als aktiv und wird mit den anderen Geräten abgeglichen
  useEffect(() => {
    if (!parallel || !kochmodus) return undefined;
    const recipeId = recipe.id;
    const { setActiveRecipe, clearActiveRecipe } = sitzung;
    setActiveRecipe(recipeId);
    return () => clearActiveRecipe(recipeId);
  }, [recipe.id, kochmodus, parallel]); // eslint-disable-line react-hooks/exhaustive-deps

  // Wer ein Rezept mit laufendem Timer verlässt (schließen, zurück, anderes Rezept), parkt es in der Sitzung. Der letzte Stand je Rezept
  // steht im Ref, weil das Aufräumen erst nach dem neuen Render läuft
  const letzterStand = useRef({});
  letzterStand.current[recipe.id] = { recipe, stepIndex: schritt, servingMultiplier: faktor };
  useEffect(() => {
    if (!parallel) return undefined;
    const recipeId = recipe.id;
    const staende = letzterStand.current;
    const { parkIfTimerRunning } = sitzung;
    return () => {
      if (staende[recipeId]) parkIfTimerRunning(staende[recipeId]);
    };
  }, [recipe.id, parallel]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    portionenGewaehlt.current = false;
    eigenePortionen.current = null;
  }, [recipe.id]);

  // Die Effekte oben haben `startSchritt` im selben Durchgang gesehen, danach gilt er nicht mehr
  useEffect(() => {
    if (startSchritt !== null) onGestartet?.();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    recipe,
    faktor,
    kochmodus,
    schritt,
    portionenGewaehlt,
    inhaltRef,
    /** Das Rezept, in das „Zurück“ führt, wenn eine verlinkte Zutat dieses geöffnet hat */
    voriges: weg[weg.length - 1]?.recipe,
    setFaktor,
    setSchritt,
    /**
     * Was gerade geändert wurde, gleich zeigen; das Abo bringt den gespeicherten Stand nach. Mit der Rezept-ID, weil Speichern und
     * Rechnen dauern: Steht bis dahin ein anderes Rezept da, gehören ihm die Felder nicht
     */
    aendere: (recipeId, felder) => setRecipe((bisher) => (bisher.id === recipeId ? { ...bisher, ...felder } : bisher)),

    waehlePortionen: (portionen) => {
      portionenGewaehlt.current = true;
      eigenePortionen.current = portionen;
      setFaktor(portionen / (recipe.portionen || 4));
    },

    zeigeVersion: (version) => {
      setRecipe(version);
      setFaktor(1);
    },

    schalteKochmodus: () => {
      // Kochsitzung: Beenden nimmt nur dieses Rezept heraus; gibt es weitere, rückt das nächste fällige nach
      if (kochmodus && parallel && sitzung.isInSession(recipe.id) && sitzung.leaveSession(recipe.id)) return;
      if (!kochmodus) setSchritt(0);
      setKochmodus(!kochmodus);
    },

    /** Tipp auf eine verlinkte Zutat. `menge` steht vor dem Verweis, sie bestimmt die Portionen des verlinkten Rezepts */
    oeffneVerweis: (recipeId, name, menge) => {
      const verlinktes = allRecipes.find((r) => r.id === recipeId);
      if (!verlinktes) {
        // Der Knopf trägt den Namen von damals, auch wenn das Rezept gelöscht oder unter neuer ID angelegt ist: sagen, warum nichts aufgeht
        zeigeHinweis(tAnsicht('verlinktNichtGefunden', { name }), { art: 'fehler' });
        return;
      }
      // Hat ihn nur das Querformat geöffnet, ist der Kochmodus nach dem Zurückdrehen auch im vorigen Rezept vorbei
      setWeg([...weg, { recipe, faktor, schritt, kochmodus: kochmodus && !kochmodusDurchDrehen.current }]);
      zeige(verlinktes, { faktor: faktorAusVerweis(verlinktes, [menge], faktor), schritt: 0, kochmodus });
    },

    /** Schließen: aus einem verlinkten Rezept ins vorige, sonst aus der Ansicht */
    zurueck: () => {
      if (weg.length === 0) {
        onBack();
        return;
      }
      setWeg(weg.slice(0, -1));
      zeige(weg[weg.length - 1].recipe, weg[weg.length - 1]);
    },
  };
}
