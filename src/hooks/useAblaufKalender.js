import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ohneBezug, wartetWegenBezug } from '../utils/ablauf/bezug';
import { ereignisseFuerPlaner, haltVergangenes, liesEigenes, loeseBezug, zeileVonEreignis } from '../utils/ablauf/eigenes';
import { baueEintraege, istBeweglich, merkeVerteilung, verschobene, verteile } from '../utils/ablauf/kalender';
import { jetztImPlan } from '../utils/ablauf/menuePlan';
import { baueSchritte } from '../utils/ablauf/planAnsicht';
import { oeffneRechner } from '../utils/ablauf/rechner';
import { schluessel, schluesselVon } from '../utils/ablauf/schluessel';
import { fuerKalender, fuerPlaner } from '../utils/ablauf/vortag';
import { minutenFuerPortionen, minutenFuersRezept } from '../utils/ablaufprofil/schema';

/** So viele Schritte zurück gehen, solange die Ansicht offen ist */
const VERLAUF_HOECHSTENS = 30;
/** Was eine Änderung am Plan ausmacht; „Rückgängig“ setzt genau das zurück */
const teileVon = ({ zeilen, hinweise, zuSpaet = false, wenigerVorher = false, fest = [], dauern = [], lockerVor, ereignisse = [], wer = {}, geloest = [], gaenge, inputHash }) => ({
  zeilen, hinweise, zuSpaet, wenigerVorher, fest, dauern, lockerVor, ereignisse, wer, geloest, gaenge, inputHash,
});
const NICHTS_ERLEDIGT = new Set();
/**
 * Dauer, Uhrzeit und Bezug kommen vom Planer, alles andere an einer Aufgabe kennt er nicht. Hat jemand die Dauer der Mise en Place
 * geändert, ist sie nicht mehr `automatisch` (mise.js): Sonst gälte beim nächsten Berechnen wieder die alte.
 */
const wieGerechnet = (ereignisse, gerechnet) => ereignisse.map((x) => {
  const neu = gerechnet.find(({ id }) => id === x.id);
  if (!neu) return x;
  const { minuten, von, bis, bezug } = neu;
  const { automatisch, ...seins } = ohneBezug(x);
  return { ...seins, minuten, von, bis: von === null ? bis : null, ...(bezug ? { bezug } : {}), ...(automatisch && minuten === x.minuten ? { automatisch } : {}) };
});

/**
 * Ändern des Plans von Hand (Abendplaner, Tracker docs/vorhaben/abendplaner.md): Schritte und eigene Ereignisse auf eine
 * andere Uhrzeit legen, ihre Dauer ändern, Ereignisse anlegen und löschen, Personen tauschen, rückgängig machen. Der Planer
 * rechnet nach und lässt alles andere stehen, so gut es geht (verschieben.js, dauer.js, aufgabe.js); jede Änderung wird sofort am
 * Menü gespeichert.
 *
 * Rückgängig geht über den Verlauf hier und nicht über useUndoableDelete: Dort wirkte ein Löschen erst nach sechs
 * Sekunden, und wer inzwischen etwas verschiebt, rechnete noch mit dem gelöschten Ereignis.
 *
 * @param {object} parameter
 * @param {string} parameter.menuDate
 * @param {object} parameter.ablauf - useMenueAblauf
 * @param {boolean} parameter.darfPlanen
 * @param {Set<string>} [parameter.erledigt] - Kennungen der abgehakten Schritte (useAblaufHaken). Ein Haken ändert den Plan nicht;
 *   er sagt nur, was am Abend nicht mehr auf einen Schritt warten kann, der länger dauert
 */
export default function useAblaufKalender({ menuDate, ablauf, darfPlanen, erledigt = NICHTS_ERLEDIGT }) {
  const { plan, veraltet, arbeit, ladeEingabe, uebernimm, hashMitGaengen, merkeFuersRezept } = ablauf;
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
      eingabe: {
        ...fuerKalender(eingabe, plan.zeilen, jetzt),
        fest: plan.fest || [],
        dauern: plan.dauern || [],
        ...(Number.isFinite(plan.lockerVor) ? { lockerVor: plan.lockerVor } : {}),
        ereignisse: ereignisseFuerPlaner(ereignisse, plan.personen),
      },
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
    const teile = ({ zeilen, hinweise, fest, ereignisse }) => ({ zeilen, hinweise, fest, ereignisse: wieGerechnet(alle, ereignisse) });
    const optionen = { ausser: schluesselVon(wen), wunsch };
    if (ergebnis.ok) {
      const getan = aendere(teile(ergebnis), optionen);
      return getan && { ok: true, ...getan };
    }
    return {
      ok: false,
      grund: ergebnis.grund ?? 'sonst',
      nimm: (ergebnis.stattdessen || []).map((statt) => ({ von: statt.von, uebernimm: () => aendere(teile(statt), optionen) })),
    };
  }, [aendere, plan, rechne, stand]);

  /** Was der Planer für eine neue oder geänderte Aufgabe braucht. Woran sie hängt, steht im Plan; was keinen Platz hat, bleibt draußen. */
  const mitAufgabe = useCallback((aufgabe) => ({
    ...stand((plan.ereignisse || []).filter(({ id }) => id !== aufgabe.id && zeileVonEreignis(plan, id))),
    aufgabe: ereignisseFuerPlaner([aufgabe], plan.personen)[0],
  }), [plan, stand]);

  /** Freie Zeiten für eine Aufgabe, siehe findeZeiten (aufgabe.js). Zählt nicht als Änderung und stört keine. */
  const zeiten = useCallback((aufgabe, um) => frage('zeiten', { ...mitAufgabe(aufgabe), um }).catch(() => []), [frage, mitAufgabe]);

  /**
   * Trägt eine Aufgabe um diese Zeit ein, die an etwas hängt oder bis zu einer Uhrzeit fertig sein soll.
   * @returns {Promise<object|null>} { ok: true, plan, bewegt } oder { ok: false }, wenn dort inzwischen kein Platz mehr ist
   */
  const trageEin = useCallback(async (aufgabe, von) => {
    const ergebnis = await rechne('aufgabe', { ...mitAufgabe(aufgabe), von });
    if (!ergebnis?.ok) return ergebnis && { ok: false };
    const andere = (plan.ereignisse || []).filter(({ id }) => id !== aufgabe.id);
    const getan = aendere({ zeilen: ergebnis.zeilen, hinweise: ergebnis.hinweise, ereignisse: [...andere, aufgabe] }, { ausser: schluesselVon({ ereignis: aufgabe.id }) });
    return getan && { ok: true, ...getan };
  }, [aendere, mitAufgabe, plan, rechne]);

  /**
   * Wie lange ein Schritt laut Profil dauert, hochgerechnet auf die Portionen des Menüs
   * @returns {{minuten: number, abschnitt: object, portionen: number, basis: number}|null} null für ein Ereignis, und solange die Profile laden
   */
  const berechnet = useCallback((wen) => {
    const gericht = eingabe && !wen.ereignis && [...eingabe.gaenge.flatMap(({ gerichte }) => gerichte), ...eingabe.verlinkt].find(({ id }) => id === wen.gericht);
    const abschnitt = gericht && gericht.abschnitte.find(({ id }) => id === wen.abschnitt);
    if (!abschnitt) return null;
    const { portionen, portionenBasis: basis } = gericht;
    return { minuten: minutenFuerPortionen(abschnitt, portionen, basis), abschnitt, portionen, basis };
  }, [eingabe]);

  /** So lange dauert er im Plan. Nicht `bis − von`: Zwischendurch geht vielleicht jemand kurz an den Ofen. */
  const minutenVon = useCallback((wen) => {
    if (wen.ereignis) return plan.ereignisse.find(({ id }) => id === wen.ereignis)?.minuten ?? null;
    return (plan.dauern || []).find((x) => schluessel(x) === schluessel(wen))?.minuten ?? berechnet(wen)?.minuten ?? null;
  }, [berechnet, plan]);

  /** Einträge, an denen alles abgehakt ist, was allein stehen kann; ein Griff gehört zu dem, was er beendet */
  const fertig = useMemo(() => new Set(!plan ? [] : baueSchritte(plan).filter(({ kennung }) => erledigt.has(kennung))
    .map((x) => (x.ereignis ? schluesselVon({ ereignis: x.ereignis.id }) : x.schluessel))), [erledigt, plan]);

  /**
   * Was laut Uhr schon dran war, aber nicht abgehakt ist und auf diesen Schritt wartet: Es ist dasselbe Gericht, dieselbe Person
   * soll es machen, oder eine Aufgabe hängt daran. Ebenso, was darauf wieder wartet. Nur, wenn er längst fertig sein sollte.
   */
  const wartendAuf = useCallback((wen, jetzt) => {
    const eintraege = baueEintraege(plan);
    const das = eintraege.find(({ id }) => id === schluesselVon(wen));
    if (jetzt === null || das.bis > jetzt) return [];
    const personen = plan.personen === 2 ? verteile(eintraege, plan.wer) : new Map();
    const wartetAuf = (x) => (y) => x.von >= y.bis
      && ((x.haende && y.haende && (x.beide || y.beide || personen.get(x.id) === personen.get(y.id)))
        || (x.gericht && x.gericht === y.gericht) || wartetWegenBezug(x, y));
    const offen = [das];
    for (const x of [...eintraege].sort((a, b) => a.von - b.von)) {
      if (istBeweglich(x) && x.von < jetzt && !fertig.has(x.id) && offen.some(wartetAuf(x))) offen.push(x);
    }
    return offen.slice(1).map(({ id }) => id);
  }, [fertig, plan]);

  /**
   * Ein Schritt oder Ereignis dauert länger oder kürzer.
   * @param {object} wen
   * @param {number} minuten
   * @param {?number} [von] - beginnt dabei auch zu einer anderen Uhrzeit
   * @param {{wunsch?: object, ereignis?: object}} [optionen] - `ereignis`: heißt dabei auch anders
   * @returns {Promise<object|null>} { ok: true, plan, bewegt } oder { ok: false, statt: [{ um, gang, beginn, laenger, uebernimm }] },
   *   siehe aendereDauer (dauer.js)
   */
  const aendereDauer = useCallback(async (wen, minuten, von = null, { wunsch, ereignis = null } = {}) => {
    const { eingabe: seine, bisher, jetzt } = stand();
    const wieBerechnet = berechnet(wen)?.minuten === minuten;
    const ergebnis = await rechne('dauer', { eingabe: seine, bisher, wen, minuten: wieBerechnet ? null : minuten, von, jetzt, wartetNoch: wartendAuf(wen, jetzt) });
    if (!ergebnis) return null;
    const optionen = { ausser: schluesselVon(wen), wunsch };
    const alle = (plan.ereignisse || []).map((x) => (x.id === ereignis?.id ? ereignis : x));
    const teile = ({ zeilen, hinweise, fest, dauern, lockerVor, ereignisse }) => ({ zeilen, hinweise, fest, dauern, lockerVor, ereignisse: wieGerechnet(alle, ereignisse) });
    if (ergebnis.ok) {
      const getan = aendere(teile(ergebnis), optionen);
      return getan && { ok: true, ...getan };
    }
    const statt = await Promise.all((ergebnis.statt || []).map(async (weg) => {
      const gaenge = plan.gaenge.map((gang) => {
        const { beginn } = weg.gaenge.find(({ id }) => id === gang.id);
        return { ...gang, beginn, tischBis: gang.tischBis + beginn - gang.beginn };
      });
      const mitGaengen = weg.um > 0 ? { gaenge, inputHash: await hashMitGaengen(gaenge) } : {};
      return { um: weg.um, gang: weg.gang, beginn: weg.beginn, laenger: weg.laenger, uebernimm: () => aendere({ ...teile(weg), ...mitGaengen }, optionen) };
    }));
    return { ok: false, statt };
  }, [aendere, berechnet, hashMitGaengen, plan, rechne, stand, wartendAuf]);

  /** Für den Schritt stehen beim nächsten Mal so viele Minuten im Rezept. @param {object} wen @param {number} minuten - für dieses Menü */
  const merke = useCallback((wen, minuten) => {
    const { abschnitt, portionen, basis } = berechnet(wen);
    return merkeFuersRezept(wen, minutenFuersRezept(abschnitt, minuten, portionen, basis));
  }, [berechnet, merkeFuersRezept]);

  /** Wie weit sich ein Schritt ziehen lässt; null: überall. Zählt nicht als Änderung und stört keine. */
  const spielraum = useCallback((wen) => frage('spielraum', { ...stand(), wen }).catch(() => null), [frage, stand]);

  /** Der Schritt darf beim nächsten Mal wieder mitrücken. Jetzt bleibt er stehen. */
  const loese = useCallback((wen) => aendere({ fest: (plan.fest || []).filter((x) => schluessel(x) !== schluessel(wen)) }), [aendere, plan]);

  /** Was an der gelöschten Aufgabe hängt, bleibt, wo es liegt. */
  const loesche = useCallback(async (id) => {
    const ereignisse = (plan.ereignisse || []).filter((x) => x.id !== id).map((x) => (x.bezug?.ereignis === id ? loeseBezug(x, plan) : x));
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
    const { eingabe: alles, jetzt } = stand(haltVergangenes(plan.ereignisse || [], plan, jetztImPlan(menuDate, plan.gaenge)));
    const ergebnis = await rechne('plane', { eingabe: fuerPlaner({ ...alles, fest: [] }, { ...liesEigenes(plan).vorbereitung, zeilen: plan.zeilen, jetzt }), jetzt });
    if (!ergebnis?.ok) return null;
    const { zeilen, hinweise, zuSpaet = false, wenigerVorher = false, dauern, geloesteDauern } = ergebnis;
    const geloest = geloesteDauern.map(({ gericht, abschnitt, minuten }) => ({ kurz: plan.rezepte[gericht].abschnitte[abschnitt].kurz, minuten }));
    return aendere({ zeilen, hinweise, zuSpaet, wenigerVorher, fest: [], dauern, geloest, lockerVor: null });
  }, [aendere, menuDate, plan, rechne, stand]);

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
    fertig, bereit, rechnet, bewegt, kannZurueck, berechnet, minutenVon, aendereDauer, merke, verschiebe, zeiten, trageEin, spielraum,
    loese, loeseAlle, loesche, gibAn, wunschFuer, benenne, zurueck, vergissBewegt,
  }), [fertig, bereit, rechnet, bewegt, kannZurueck, berechnet, minutenVon, aendereDauer, merke, verschiebe, zeiten, trageEin, spielraum,
    loese, loeseAlle, loesche, gibAn, wunschFuer, benenne, zurueck, vergissBewegt]);
}
