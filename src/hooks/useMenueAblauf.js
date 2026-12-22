import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { schaetzeAblaufprofile } from '../utils/ablaufprofil/callables';
import { nummerierteSchritte } from '../utils/ablaufprofil/hash';
import { ladeGeltendeProfile } from '../utils/ablaufprofil/laden';
import {
  bauePlanEingabe,
  erstellePlan,
  gaengeDesMenues,
  lesbarerPlan,
  menueAblaufHash,
  minutenAmEssenstag,
  ohneProfil,
  profilHash,
  rezepteUnvollstaendig,
  verlinkteRezepte,
} from '../utils/ablauf/menuePlan';
import { rechneAblauf } from '../utils/ablauf/rechner';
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

const alsMap = (profile) => new Map(Object.entries(profile || {})
  .filter(([, profil]) => Array.isArray(profil?.abschnitte) && profil.abschnitte.length > 0));

/**
 * Ablauf des Abends in der Menüansicht (Abendplaner Paket 10, Tracker docs/vorhaben/abendplaner.md): rechnet den Plan
 * aus den Ablaufprofilen der Rezepte, speichert ihn am Menü und erkennt, wenn er nicht mehr passt.
 *
 * Nur `schaetzen` löst einen KI-Aufruf aus, und nur auf Tippen. `planen` liest vorhandene Profile; fehlt eines, stehen
 * die Rezepte in `offen`, bis jemand schätzen lässt oder ohne sie plant.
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
  // Seit dem Öffnen der Ansicht hier gerechnet: Dessen Profile sind gerade gelesen und passen
  const frischRef = useRef(null);
  const beschaeftigtRef = useRef(false);
  const aktivRef = useRef(true);
  useEffect(() => {
    aktivRef.current = true;
    return () => { aktivRef.current = false; };
  }, []);

  // Gerade gerechnet und noch nicht vom Server zurück, oder gespeichert (auch auf einem anderen Gerät): das Neuere gilt
  const gespeichert = lesbarerPlan(menu.ablauf);
  const plan = lokal && lokal.berechnetAm > (gespeichert?.berechnetAm ?? 0) ? lokal : gespeichert;

  const personen = gewaehltePersonen ?? plan?.personen ?? 1;

  // Bis die Rezepte geladen sind, lässt sich nichts sagen. Wer nicht planen darf, liest vielleicht nicht jedes Rezept
  // des Menüs; dann bleibt es bei „unbekannt“, statt fälschlich „veraltet“ zu melden.
  useEffect(() => { if (!offenAnsicht) frischRef.current = null; }, [offenAnsicht]);
  const vergleichbar = Boolean(plan) && recipes?.length > 0 && (darfPlanen || !rezepteUnvollstaendig(menu, recipes));
  useEffect(() => {
    let abgebrochen = false;
    if (!vergleichbar) {
      setVeraltet(null);
      return undefined;
    }
    (async () => {
      try {
        let passt = plan.inputHash === await menueAblaufHash(menu, recipes);
        if (passt && offenAnsicht && darfPlanen && plan.berechnetAm !== frischRef.current) {
          const ids = Object.keys(plan.rezepte);
          const nachId = new Map(recipes.map((rezept) => [rezept.id, rezept]));
          const profile = await ladeGeltendeProfile(ids.map((id) => nachId.get(id)).filter(Boolean));
          passt = plan.profilHash === await profilHash(ids, profile);
        }
        if (!abgebrochen) setVeraltet(!passt);
      } catch {
        if (!abgebrochen) setVeraltet(null); // ohne Netz oder ohne Web Crypto
      }
    })();
    return () => { abgebrochen = true; };
  }, [vergleichbar, plan, menu, recipes, offenAnsicht, darfPlanen]);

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

  /** Rechnen und speichern, wenn für alle Rezepte klar ist, ob sie mitkommen. */
  const rechnen = useCallback(async ({ menue, personen: anzahl, profile, gruende, ohneErlaubt }) => {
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
    const eingabe = bauePlanEingabe({ gaenge, verlinkt, profile, personen: anzahl });
    const jetzt = minutenAmEssenstag(menue.menuDate, new Date());
    const vorbei = jetzt !== null && jetzt >= Math.max(...gaenge.map((gang) => gang.beginn));
    const ergebnis = await rechneAblauf(eingabe, vorbei ? null : jetzt).catch((error) => {
      console.error('Error computing cooking plan:', error);
      return { ok: false, fehler: 'allgemein' };
    });
    if (!ergebnis.ok) {
      if (aktivRef.current) setFehler(ergebnis.fehler || 'konflikt');
      return;
    }
    const ids = [...new Set(ergebnis.zeilen.map((zeile) => zeile.gericht))];
    const neu = erstellePlan({
      ergebnis,
      eingabe,
      gaenge,
      profile,
      inputHash: await menueAblaufHash(menue, recipes),
      profilStand: await profilHash(ids, profile),
      ohne: fehlend.map(({ id }) => id),
      vorher: plan,
    });
    if (aktivRef.current) {
      frischRef.current = neu.berechnetAm;
      setLokal(neu);
    }
    // Nicht auf den Server warten: Ohne Netz bliebe das Speichern hängen, bis die Verbindung wieder da ist
    saveMenuAblauf(menue.id, neu).catch((error) => {
      console.error('Error saving cooking plan:', error);
      if (aktivRef.current) setFehler('speichern');
    });
  }, [recipes, plan]);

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
   * @param {{menue?: Object, personen?: number, ohneFehlende?: boolean, wieBisher?: boolean}} [optionen]
   *   `menue`: gerade geändertes Menü, das noch nicht angekommen ist; `ohneFehlende`: Rezepte ohne Ablauf weglassen;
   *   `wieBisher`: nur die weglassen, die auch im bisherigen Plan fehlen
   */
  const planen = useCallback(({ menue = menu, personen: anzahl = personen, ohneFehlende = false, wieBisher = false } = {}) => (
    ausfuehren(async () => {
      setGewaehltePersonen(anzahl);
      setArbeit({ art: 'laden' });
      let stand;
      try {
        stand = await laden(menue);
      } catch {
        if (aktivRef.current) setFehler('laden');
        return;
      }
      await rechnen({ menue, personen: anzahl, ...stand, ohneErlaubt: (id) => ohneFehlende || (wieBisher && Boolean(plan?.ohne?.includes(id))) });
    })
  ), [ausfuehren, laden, rechnen, menu, plan, personen]);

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
    await rechnen({ menue: menu, personen, ...stand, ohneErlaubt: () => false });
  }), [ausfuehren, laden, rechnen, menu, personen, offen]);

  const schaetzbar = useMemo(() => (offen || []).filter(({ grund }) => !AUSSICHTSLOS.includes(grund)).length, [offen]);

  return { plan, personen, veraltet, arbeit, offen, schaetzbar, fehler, planen, schaetzen };
}
