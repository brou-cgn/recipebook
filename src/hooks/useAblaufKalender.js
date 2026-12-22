import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ereignisseFuerPlaner, zeileVonEreignis } from '../utils/ablauf/eigenes';
import { baueEintraege, merkeVerteilung, verschobene } from '../utils/ablauf/kalender';
import { jetztImPlan } from '../utils/ablauf/menuePlan';
import { oeffneRechner } from '../utils/ablauf/rechner';
import { schluessel, schluesselVon } from '../utils/ablauf/schluessel';
import { fuerKalender, fuerPlaner } from '../utils/ablauf/vortag';

/** So viele Schritte zurück gehen, solange die Ansicht offen ist */
const VERLAUF_HOECHSTENS = 30;
/** Was eine Änderung am Plan ausmacht; „Rückgängig“ setzt genau das zurück */
const teileVon = ({ zeilen, hinweise, zuSpaet = false, fest = [], ereignisse = [], wer = {}, geloest = [] }) => ({
  zeilen, hinweise, zuSpaet, fest, ereignisse, wer, geloest,
});

/**
 * Ändern des Plans im Kalender (Abendplaner, Tracker docs/vorhaben/abendplaner.md): Schritte und eigene Ereignisse auf eine
 * andere Uhrzeit legen, Ereignisse anlegen und löschen, Personen tauschen, rückgängig machen. Der Planer rechnet nach und
 * lässt alles andere stehen, so gut es geht (verschieben.js); jede Änderung wird sofort am Menü gespeichert.
 *
 * Rückgängig geht über den Verlauf hier und nicht über useUndoableDelete: Dort wirkte ein Löschen erst nach sechs
 * Sekunden, und wer inzwischen etwas verschiebt, rechnete noch mit dem gelöschten Ereignis.
 *
 * @param {object} parameter
 * @param {string} parameter.menuDate
 * @param {object} parameter.ablauf - useMenueAblauf
 * @param {boolean} parameter.darfPlanen
 */
export default function useAblaufKalender({ menuDate, ablauf, darfPlanen }) {
  const { plan, veraltet, arbeit, ladeEingabe, uebernimm } = ablauf;
  const [geladen, setGeladen] = useState(null); // { fuer, eingabe }
  const [rechnet, setRechnet] = useState(false);
  const [bewegt, setBewegt] = useState(() => new Map());
  const [verlauf, setVerlauf] = useState([]); // [{ nach: berechnetAm, teile }], der jüngste zuletzt
  const rechnerRef = useRef(null);
  const rechnetRef = useRef(false);
  const offenRef = useRef(true);

  const schliesseRechner = useCallback(() => {
    rechnerRef.current?.schliesse();
    rechnerRef.current = null;
  }, []);
  // Wer gleich nach dem Loslassen schließt, hat trotzdem verschoben: Die laufende Änderung wird noch fertig und gespeichert
  useEffect(() => {
    offenRef.current = true;
    return () => {
      offenRef.current = false;
      if (!rechnetRef.current) schliesseRechner();
    };
  }, [schliesseRechner]);

  const passt = darfPlanen && veraltet === false;
  // Was jemand im Kalender ändert, lässt Gerichte, Profile und Personen unberührt: Die Eingabe gilt dann weiter
  const fuer = plan && [plan.inputHash, plan.profilHash, plan.personen].join('|');
  useEffect(() => {
    let abgebrochen = false;
    if (!passt) return undefined;
    ladeEingabe().then((eingabe) => { if (!abgebrochen) setGeladen(eingabe && { fuer, eingabe }); }, () => {}); // ohne sie bleibt der Kalender zum Ansehen
    return () => { abgebrochen = true; };
  }, [passt, fuer, ladeEingabe]);

  const eingabe = geladen?.fuer === fuer ? geladen?.eingabe : null;
  const bereit = Boolean(eingabe) && passt && !arbeit;

  const frage = useCallback((art, daten) => {
    rechnerRef.current ??= oeffneRechner();
    return rechnerRef.current.frage(art, daten);
  }, []);

  /** Der Plan, wie ihn der Planer kennt. `ereignisse`: Was gerade keinen Platz hat, bleibt draußen. */
  const stand = useCallback((ereignisse = (plan.ereignisse || []).filter(({ id }) => zeileVonEreignis(plan, id))) => {
    const jetzt = jetztImPlan(menuDate, plan.gaenge);
    return {
      eingabe: { ...fuerKalender(eingabe, plan.zeilen, jetzt), fest: plan.fest || [], ereignisse: ereignisseFuerPlaner(ereignisse, plan.personen) },
      bisher: { zeilen: plan.zeilen, hinweise: plan.hinweise },
      jetzt,
    };
  }, [eingabe, menuDate, plan]);

  /** Speichert eine Änderung und merkt sich, wie es vorher war. Null, wenn inzwischen ein neuerer Plan gilt. */
  const aendere = useCallback((teile, { ausser = null, wunsch = {} } = {}) => {
    const bisherWer = merkeVerteilung(baueEintraege(plan), plan.wer);
    const wer = plan.personen === 2 ? merkeVerteilung(baueEintraege({ ...plan, ...teile }), { ...bisherWer, ...wunsch }) : plan.wer || {};
    const neu = uebernimm({ ...teile, wer });
    if (!neu) return null;
    // Hat inzwischen jemand neu gerechnet (auch auf einem anderen Gerät), gehören ältere Stände nicht mehr dazu
    setVerlauf((bisher) => [...(bisher[bisher.length - 1]?.nach === plan.berechnetAm ? bisher : []), { nach: neu.berechnetAm, teile: teileVon(plan) }].slice(-VERLAUF_HOECHSTENS));
    const rueckt = verschobene(plan, neu, ausser);
    setBewegt(rueckt);
    return { plan: neu, bewegt: rueckt };
  }, [plan, uebernimm]);

  const letzter = verlauf[verlauf.length - 1];
  const kannZurueck = bereit && !rechnet && letzter?.nach === plan?.berechnetAm;
  const zurueck = useCallback(() => {
    if (!kannZurueck) return;
    const neu = uebernimm(letzter.teile);
    if (!neu) return;
    setVerlauf((bisher) => {
      const rest = bisher.slice(0, -1);
      return rest.length > 0 ? [...rest.slice(0, -1), { ...rest[rest.length - 1], nach: neu.berechnetAm }] : [];
    });
    setBewegt(new Map());
  }, [kannZurueck, letzter, uebernimm]);

  /** Nur eine Änderung zur Zeit; die nächste sähe sonst einen alten Plan. */
  const rechne = useCallback(async (art, daten) => {
    if (rechnetRef.current) return null;
    rechnetRef.current = true;
    setRechnet(true);
    try {
      return await frage(art, daten);
    } catch (error) {
      console.error('Error changing cooking plan:', error);
      return { ok: false, fehler: 'allgemein' };
    } finally {
      rechnetRef.current = false;
      setRechnet(false);
      if (!offenRef.current) schliesseRechner();
    }
  }, [frage, schliesseRechner]);

  /**
   * Legt einen Schritt oder ein Ereignis auf eine Uhrzeit.
   * @param {object} wen - { gang, gericht, abschnitt } oder { ereignis: id }
   * @param {?number} von - null: für ein Ereignis eine Lücke suchen
   * @param {{ereignis?: object, wunsch?: object}} [optionen] - `ereignis`: neu oder geändert, ersetzt das mit derselben id
   * @returns {Promise<object|null>} { ok: true, plan, bewegt } oder { ok: false, grund, nimm: [{ von, uebernimm }] };
   *   null, wenn schon eine Rechnung läuft oder inzwischen ein neuerer Plan gilt. Dasselbe heißt null bei allen Änderungen hier.
   */
  const verschiebe = useCallback(async (wen, von, { ereignis = null, wunsch } = {}) => {
    const andere = (plan.ereignisse || []).filter(({ id }) => id !== ereignis?.id);
    const alle = ereignis ? [...andere, ereignis] : andere;
    const dabei = alle.filter(({ id }) => id === wen.ereignis || zeileVonEreignis(plan, id));
    const ergebnis = await rechne('verschiebe', { ...stand(dabei), wen, von });
    if (!ergebnis) return null;
    const teile = ({ zeilen, hinweise, fest }, uhrzeit) => ({
      zeilen, hinweise, fest,
      ereignisse: alle.map((x) => (x.id === wen.ereignis ? { ...x, von: uhrzeit, ...(uhrzeit === null ? {} : { bis: null }) } : x)),
    });
    const optionen = { ausser: schluesselVon(wen), wunsch };
    if (ergebnis.ok) {
      const getan = aendere(teile(ergebnis, von), optionen);
      return getan && { ok: true, ...getan };
    }
    return {
      ok: false,
      grund: ergebnis.grund ?? 'sonst',
      nimm: (ergebnis.stattdessen || []).map((statt) => ({ von: statt.von, uebernimm: () => aendere(teile(statt, statt.von), optionen) })),
    };
  }, [aendere, plan, rechne, stand]);

  /** Wie weit sich ein Schritt ziehen lässt; null: überall. Zählt nicht als Änderung und stört keine. */
  const spielraum = useCallback((wen) => frage('spielraum', { ...stand(), wen }).catch(() => null), [frage, stand]);

  /** Der Schritt darf beim nächsten Mal wieder mitrücken. Jetzt bleibt er stehen. */
  const loese = useCallback((wen) => aendere({ fest: (plan.fest || []).filter((x) => schluessel(x) !== schluessel(wen)) }), [aendere, plan]);

  const loesche = useCallback(async (id) => {
    const ereignisse = (plan.ereignisse || []).filter((x) => x.id !== id);
    if (!zeileVonEreignis(plan, id)) return aendere({ ereignisse });
    const dabei = ereignisse.filter((x) => zeileVonEreignis(plan, x.id));
    const ergebnis = await rechne('aendere', stand(dabei));
    if (!ergebnis) return null;
    // Ohne das Ereignis ist überall mindestens so viel Platz wie vorher; notfalls fällt nur seine Zeile weg
    const { zeilen, hinweise } = ergebnis.ok ? ergebnis : { zeilen: plan.zeilen.filter((zeile) => zeile.ereignis !== id), hinweise: plan.hinweise };
    return aendere({ zeilen, hinweise, ereignisse });
  }, [aendere, plan, rechne, stand]);

  /** Vergisst alle festen Uhrzeiten und plant neu; die eigenen Ereignisse bleiben. */
  const loeseAlle = useCallback(async () => {
    const { eingabe: alles, jetzt } = stand(plan.ereignisse || []);
    const ergebnis = await rechne('plane', { eingabe: fuerPlaner({ ...alles, fest: [] }, { vortag: plan.vortag || [], zeilen: plan.zeilen, jetzt }), jetzt });
    if (!ergebnis?.ok) return null;
    const { zeilen, hinweise, zuSpaet = false } = ergebnis;
    return aendere({ zeilen, hinweise, zuSpaet, fest: [] });
  }, [aendere, plan, rechne, stand]);

  /** Der Wunsch, dass diese Person den Schritt macht. @param {string} id - Eintrag @param {number} person - 0 oder 1 */
  const wunschFuer = useCallback((id, person) => {
    const juengster = Math.max(0, ...Object.values(plan?.wer || {}).map(({ wunsch = 0 }) => wunsch));
    return { [id]: { person, wunsch: juengster + 1 } };
  }, [plan]);
  const gibAn = useCallback((id, person) => aendere({}, { wunsch: wunschFuer(id, person) }), [aendere, wunschFuer]);

  /** Neuer Name oder andere Angaben, für die nichts zu rechnen ist */
  const benenne = useCallback((ereignis) => aendere({ ereignisse: plan.ereignisse.map((x) => (x.id === ereignis.id ? ereignis : x)) }), [aendere, plan]);

  const vergissBewegt = useCallback(() => setBewegt((bisher) => (bisher.size > 0 ? new Map() : bisher)), []);

  return useMemo(() => ({
    bereit, rechnet, bewegt, kannZurueck, verschiebe, spielraum, loese, loeseAlle, loesche, gibAn, wunschFuer, benenne, zurueck, vergissBewegt,
  }), [bereit, rechnet, bewegt, kannZurueck, verschiebe, spielraum, loese, loeseAlle, loesche, gibAn, wunschFuer, benenne, zurueck, vergissBewegt]);
}
