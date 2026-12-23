import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fuerPlanung } from '../utils/ablaufprofil/bereinigen';
import { schaetzeAblaufprofile } from '../utils/ablaufprofil/callables';
import { nummerierteSchritte } from '../utils/ablaufprofil/hash';
import { ladeGeltendeProfile } from '../utils/ablaufprofil/laden';
import { ereignisseFuerPlaner, haltVergangenes, nimmMit } from '../utils/ablauf/eigenes';
import {
  aenderePlan,
  bauePlanEingabe,
  erstellePlan,
  gaengeDesMenues,
  jetztImPlan,
  lesbarerPlan,
  menueAblaufHash,
  ohneProfil,
  profilHash,
  rezepteImPlan,
  rezepteUnvollstaendig,
  verlinkteRezepte,
} from '../utils/ablauf/menuePlan';
import { rechneAblauf } from '../utils/ablauf/rechner';
import { auswahlFuerVortag, fuerPlaner } from '../utils/ablauf/vortag';
import { saveMenuAblauf } from '../utils/menuFirestore';
import { inBloecken } from '../utils/weinbegleitung/menue';

/** generateAblaufprofile nimmt bis zu 20 Rezepte; kleinere Blöcke zeigen früher einen Fortschritt. */
const REZEPTE_JE_AUFRUF = 4;
/**
 * Diese Gründe ändert kein zweiter Versuch, nur eine Änderung am Rezept. Einen Fehlversuch von früher sieht die Ansicht
 * nicht vorher: Ob er unter den heutigen Regeln eine neue Chance hat, entscheidet die Function. Lehnt sie ab, antwortet
 * sie mit `fehlversuch`, ohne die KI zu fragen.
 */
const AUSSICHTSLOS = ['keineSchritte', 'fehlversuch', 'kiUngueltig'];
/** Ließen sich die Abläufe nicht lesen, etwa in der Küche ohne Netz, versucht es die offene Ansicht nach dieser Zeit wieder. */
export const ERNEUT_MS = 5000;

const alsMap = (profile) => new Map(Object.entries(profile || {})
  .filter(([, profil]) => Array.isArray(profil?.abschnitte) && profil.abschnitte.length > 0)
  .map(([id, profil]) => [id, { ...profil, abschnitte: fuerPlanung(profil.abschnitte) }]));

/**
 * Ablauf des Abends in der Menüansicht (Abendplaner Paket 10, Tracker docs/vorhaben/abendplaner.md): rechnet den Plan
 * aus den Ablaufprofilen der Rezepte, speichert ihn am Menü und erkennt, wenn er nicht mehr passt.
 *
 * Nur `schaetzen` löst einen KI-Aufruf aus, und nur auf Tippen. `planen` liest vorhandene Profile; fehlt eines, stehen
 * die Rezepte in `offen`, bis jemand schätzen lässt oder ohne sie plant. Was jemand im Kalender selbst festgelegt hat
 * (eigenes.js), nimmt jede neue Rechnung mit; Änderungen im Kalender kommen über `uebernimm` (useAblaufKalender).
 *
 * @param {object} parameter
 * @param {Object} parameter.menu - mit den Portionen, die am Menü gespeichert sind
 * @param {Array<Object>} parameter.recipes
 * @param {boolean} parameter.darfPlanen - wer die Uhrzeiten ändern darf
 * @param {boolean} parameter.offenAnsicht - ist die Ansicht „Ablauf“ offen? Erst dann werden die Profile verglichen
 */
export default function useMenueAblauf({ menu, recipes, darfPlanen, offenAnsicht }) {
  const [lokal, setLokal] = useState(null);
  const [arbeit, setArbeit] = useState(null); // { art: 'laden'|'schaetzen'|'rechnen', fertig?, gesamt? }
  const [offen, setOffen] = useState(null); // [{ rezept, grund }]
  const [fehler, setFehler] = useState(null); // 'laden', 'speichern', 'konflikt' oder `fehler` aus planeAblauf
  const [veraltet, setVeraltet] = useState(null);
  const [gewaehltePersonen, setGewaehltePersonen] = useState(null); // zuletzt versucht, auch wenn es nicht aufging
  // Ebenso, was am Vortag liegen soll: { fuer, vortag?, weg?, vonVorn? }. Gilt, bis es einen neuen Plan gibt
  const [versuchterVortag, setVersuchterVortag] = useState(null);
  // Seit dem Öffnen der Ansicht hier gerechnet: Dessen Profile sind gerade gelesen und passen
  const frischRef = useRef(null);
  const profileRef = useRef(null); // { stand: profilHash, profile }, zuletzt gelesen
  const beschaeftigtRef = useRef(false);
  const aktivRef = useRef(true);
  useEffect(() => {
    aktivRef.current = true;
    return () => { aktivRef.current = false; };
  }, []);

  // Gerade gerechnet und noch nicht vom Server zurück, oder gespeichert (auch auf einem anderen Gerät): das Neuere gilt
  const gespeichert = lesbarerPlan(menu.ablauf);
  const plan = lokal && lokal.berechnetAm > (gespeichert?.berechnetAm ?? 0) ? lokal : gespeichert;
  // Eine Rechnung dauert bis zu Sekunden. Kommt inzwischen ein neuerer Plan dazu, soll sie ihn nicht überschreiben
  const planRef = useRef(plan);
  useEffect(() => { planRef.current = plan; }, [plan]);

  const personen = gewaehltePersonen ?? plan?.personen ?? 1;
  const planStand = plan?.berechnetAm ?? null;
  const vortagWahl = useMemo(() => {
    const { fuer, ...wahl } = versuchterVortag ?? {};
    return fuer === planStand ? wahl : {};
  }, [versuchterVortag, planStand]);
  const vortag = vortagWahl.vortag ?? plan?.vortag;

  // Bis die Rezepte geladen sind, lässt sich nichts sagen. Wer nicht planen darf, liest vielleicht nicht jedes Rezept
  // des Menüs; dann bleibt es bei „unbekannt“, statt fälschlich „veraltet“ zu melden.
  useEffect(() => { if (!offenAnsicht) frischRef.current = null; }, [offenAnsicht]);
  const vergleichbar = Boolean(plan) && recipes?.length > 0 && (darfPlanen || !rezepteUnvollstaendig(menu, recipes));
  const [versuch, setVersuch] = useState(0);
  useEffect(() => {
    let abgebrochen = false;
    let erneut;
    if (!vergleichbar) {
      setVeraltet(null);
      return undefined;
    }
    (async () => {
      try {
        let passt = plan.inputHash === await menueAblaufHash(menu, recipes);
        if (abgebrochen) return; // schon wieder geschlossen oder geändert: nichts mehr lesen
        if (passt && offenAnsicht && darfPlanen && plan.berechnetAm !== frischRef.current) {
          const ids = Object.keys(plan.rezepte);
          const nachId = new Map(recipes.map((rezept) => [rezept.id, rezept]));
          const profile = await ladeGeltendeProfile(ids.map((id) => nachId.get(id)).filter(Boolean));
          const stand = await profilHash(ids, profile);
          profileRef.current = { stand, profile };
          passt = plan.profilHash === stand;
        }
        if (!abgebrochen) setVeraltet(!passt);
      } catch {
        if (abgebrochen) return;
        setVeraltet(null); // ohne Netz oder ohne Web Crypto
        if (offenAnsicht) erneut = setTimeout(() => setVersuch((bisher) => bisher + 1), ERNEUT_MS);
      }
    })();
    return () => {
      abgebrochen = true;
      clearTimeout(erneut);
    };
  }, [vergleichbar, plan, menu, recipes, offenAnsicht, darfPlanen, versuch]);

  const ausfuehren = useCallback(async (aufgabe) => {
    if (!darfPlanen || beschaeftigtRef.current) return;
    beschaeftigtRef.current = true;
    setFehler(null);
    try {
      await aufgabe();
    } finally {
      beschaeftigtRef.current = false;
      if (aktivRef.current) setArbeit(null);
    }
  }, [darfPlanen]);

  /** Zeigt und speichert einen neuen Stand. Wartet nicht auf den Server: Ohne Netz bliebe das hängen, bis es wieder da ist. */
  const setzePlan = useCallback((menuId, neu) => {
    planRef.current = neu;
    if (aktivRef.current) {
      frischRef.current = neu.berechnetAm;
      setLokal(neu);
    }
    saveMenuAblauf(menuId, neu).catch((error) => {
      console.error('Error saving cooking plan:', error);
      if (aktivRef.current) setFehler('speichern');
    });
  }, []);

  /** Rechnen und speichern, wenn für alle Rezepte klar ist, ob sie mitkommen. */
  const rechnen = useCallback(async ({ menue, personen: anzahl, vortagWahl: { vonVorn = false, ...auswahl }, profile, gruende, ohneErlaubt }) => {
    const gaenge = gaengeDesMenues(menue, recipes);
    const verlinkt = verlinkteRezepte(gaenge, recipes);
    const fehlend = ohneProfil(gaenge, verlinkt, profile);
    if (fehlend.some(({ id }) => !ohneErlaubt(id))) {
      if (aktivRef.current) setOffen(fehlend.map((rezept) => ({ rezept, grund: gruende.get(rezept.id) || null })));
      return;
    }
    if (aktivRef.current) {
      setOffen(null);
      setArbeit({ art: 'rechnen' });
    }
    const inputHash = await menueAblaufHash(menue, recipes);
    const jetzt = jetztImPlan(menue.menuDate, gaenge);
    const rechneAb = async (bisher) => {
      // Auch aus einem Plan, den diese App-Version nicht anzeigen kann: Eigene Ereignisse sollen nie verloren gehen
      const vorher = bisher ?? menue.ablauf ?? null;
      const eigenes = nimmMit(vorher, gaenge, profile, auswahl);
      const alles = {
        ...bauePlanEingabe({ gaenge, verlinkt, profile, personen: anzahl }),
        fest: eigenes.fest,
        ereignisse: ereignisseFuerPlaner(haltVergangenes(eigenes.ereignisse, bisher, jetzt), anzahl),
      };
      // Wer am Vortag neu anfängt, hat dort noch nichts getan. Am Tag selbst bleibt fertig, was am Vortag dran war
      const eingabe = fuerPlaner(alles, { vortag: eigenes.vortag, zeilen: vonVorn && jetzt < 0 ? [] : eigenes.amVortag, jetzt });
      const ergebnis = await rechneAblauf(eingabe, jetzt).catch((error) => {
        console.error('Error computing cooking plan:', error);
        return { ok: false, fehler: 'allgemein' };
      });
      const profilStand = ergebnis.ok ? await profilHash(rezepteImPlan(ergebnis), profile) : null;
      // Hat inzwischen jemand im Kalender etwas festgelegt, hier oder auf einem anderen Gerät, gehört es mit hinein
      if (planRef.current?.berechnetAm !== bisher?.berechnetAm) return rechneAb(planRef.current);
      return { vorher, eigenes, eingabe, ergebnis, profilStand };
    };
    const { vorher, eigenes, eingabe, ergebnis, profilStand } = await rechneAb(planRef.current);
    if (!ergebnis.ok) {
      if (aktivRef.current) setFehler(ergebnis.fehler || 'konflikt');
      return;
    }
    profileRef.current = { stand: profilStand, profile };
    setzePlan(menue.id, erstellePlan({
      ergebnis,
      eingabe,
      gaenge,
      profile,
      inputHash,
      profilStand,
      ohne: fehlend.map(({ id }) => id),
      vorher,
      eigenes,
    }));
  }, [recipes, setzePlan]);

  const laden = useCallback(async (menue) => {
    const gaenge = gaengeDesMenues(menue, recipes);
    const rezepte = new Map([
      ...gaenge.flatMap((gang) => gang.gerichte),
      ...verlinkteRezepte(gaenge, recipes),
    ].filter(({ rezept }) => rezept).map(({ rezept }) => [rezept.id, rezept]));
    const profile = await ladeGeltendeProfile([...rezepte.values()]);
    const gruende = new Map([...rezepte.values()].filter((rezept) => nummerierteSchritte(rezept).length === 0)
      .map((rezept) => [rezept.id, 'keineSchritte']));
    return { profile, gruende };
  }, [recipes]);

  /**
   * Plan rechnen, ohne KI-Aufruf.
   * @param {{menue?: Object, personen?: number, vortag?: string[], weg?: string[], vonVorn?: boolean, ohneFehlende?: boolean,
   *   wieBisher?: boolean}} [optionen]
   *   `menue`: gerade geändertes Menü, das noch nicht angekommen ist; `vortag` und `weg`: siehe nimmMit (eigenes.js);
   *   `vonVorn`: Von dem, was jetzt schon dran wäre, ist nichts getan; `ohneFehlende`: Rezepte ohne Ablauf weglassen;
   *   `wieBisher`: nur die weglassen, die auch im bisherigen Plan fehlen
   */
  const planen = useCallback(({ menue = menu, personen: anzahl = personen, ohneFehlende = false, wieBisher = false, ...wahl } = {}) => (
    ausfuehren(async () => {
      const neueWahl = { ...vortagWahl, ...wahl };
      setGewaehltePersonen(anzahl);
      setVersuchterVortag({ fuer: planStand, ...neueWahl });
      setArbeit({ art: 'laden' });
      let stand;
      try {
        stand = await laden(menue);
      } catch {
        if (aktivRef.current) setFehler('laden');
        return;
      }
      await rechnen({ menue, personen: anzahl, vortagWahl: neueWahl, ...stand, ohneErlaubt: (id) => ohneFehlende || (wieBisher && Boolean(plan?.ohne?.includes(id))) });
    })
  ), [ausfuehren, laden, rechnen, menu, plan, planStand, personen, vortagWahl]);

  /** Fehlende Abläufe per KI schätzen lassen und gleich danach rechnen. Nur auf Tippen. */
  const schaetzen = useCallback(() => ausfuehren(async () => {
    const ids = (offen || []).filter(({ grund }) => !AUSSICHTSLOS.includes(grund)).map(({ rezept }) => rezept.id);
    if (ids.length === 0) return;
    let fertig = 0;
    setArbeit({ art: 'schaetzen', fertig, gesamt: ids.length });
    const neueGruende = new Map();
    const neueProfile = new Map();
    for (const block of inBloecken(ids, REZEPTE_JE_AUFRUF)) {
      try {
        const antwort = await schaetzeAblaufprofile(block);
        alsMap(antwort.profile).forEach((profil, id) => neueProfile.set(id, profil));
        Object.entries(antwort.fehlerGruende || {}).forEach(([id, grund]) => neueGruende.set(id, grund));
      } catch (error) {
        block.forEach((id) => neueGruende.set(id, error));
      }
      fertig += block.length;
      if (aktivRef.current) setArbeit({ art: 'schaetzen', fertig, gesamt: ids.length });
    }
    let stand;
    try {
      stand = await laden(menu);
    } catch {
      if (aktivRef.current) setFehler('laden');
      return;
    }
    neueProfile.forEach((profil, id) => stand.profile.set(id, profil));
    neueGruende.forEach((grund, id) => stand.gruende.set(id, grund));
    await rechnen({ menue: menu, personen, vortagWahl, ...stand, ohneErlaubt: () => false });
  }), [ausfuehren, laden, rechnen, menu, personen, vortagWahl, offen]);

  /**
   * Was der Planer zum Ändern des Plans braucht: dieselben Gerichte und Profile, mit denen er entstanden ist.
   * @returns {Promise<object|null>} wie bauePlanEingabe; null, wenn der Plan nicht mehr dazu passt
   */
  const ladeEingabe = useCallback(async () => {
    if (!plan) return null;
    if (profileRef.current?.stand !== plan.profilHash) {
      const { profile } = await laden(menu);
      profileRef.current = { stand: await profilHash(Object.keys(plan.rezepte), profile), profile };
      if (profileRef.current.stand !== plan.profilHash) return null;
    }
    const gaenge = gaengeDesMenues(menu, recipes);
    // Was beim Planen keinen Ablauf hatte, fehlt im Plan, auch wenn es ihn inzwischen gibt
    const profile = new Map([...profileRef.current.profile].filter(([id]) => plan.rezepte[id]));
    return bauePlanEingabe({ gaenge, verlinkt: verlinkteRezepte(gaenge, recipes), profile, personen: plan.personen });
  }, [laden, menu, recipes, plan]);

  /** Was sich je Rezept am Vortag vorbereiten lässt. @returns {Promise<Array<object>>} siehe auswahlFuerVortag (vortag.js) */
  const ladeVortagAuswahl = useCallback(async () => {
    const { profile } = (veraltet === false && profileRef.current) || await laden(menu);
    const gaenge = gaengeDesMenues(menu, recipes);
    return auswahlFuerVortag(bauePlanEingabe({ gaenge, verlinkt: verlinkteRezepte(gaenge, recipes), profile }));
  }, [laden, menu, recipes, veraltet]);

  /**
   * Übernimmt eine Änderung aus dem Kalender.
   * @param {object} teile - siehe aenderePlan
   * @returns {object|null} der neue Plan; null, wenn es inzwischen einen neueren gibt als den, zu dem die Änderung gehört
   */
  const uebernimm = useCallback((teile) => {
    if (planRef.current?.berechnetAm !== plan.berechnetAm) return null;
    const neu = aenderePlan(plan, teile);
    setFehler(null);
    setzePlan(menu.id, neu);
    return neu;
  }, [menu.id, plan, setzePlan]);

  const schaetzbar = useMemo(() => (offen || []).filter(({ grund }) => !AUSSICHTSLOS.includes(grund)).length, [offen]);

  return { plan, personen, vortag, veraltet, arbeit, offen, schaetzbar, fehler, planen, schaetzen, ladeEingabe, ladeVortagAuswahl, uebernimm };
}
