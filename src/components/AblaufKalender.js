import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { dauerStand, useDauer } from './AblaufDauer';
import { EreignisSheet, SchrittSheet } from './AblaufSheets';
import Button from './Button';
import RowIconButton from './RowIconButton';
import Scrollbalken from './Scrollbalken';
import UndoSnackbar from './UndoSnackbar';
import MinusIcon from './icons/MinusIcon';
import PinIcon from './icons/PinIcon';
import PlusIcon from './icons/PlusIcon';
import SearchIcon from './icons/SearchIcon';
import UndoIcon from './icons/UndoIcon';
import useKalenderZiehen from '../hooks/useKalenderZiehen';
import usePrefersReducedMotion from '../hooks/usePrefersReducedMotion';
import { ohnePlatz, zeileVonEreignis } from '../utils/ablauf/eigenes';
import { baueEintraege, baueSkala, istBeweglich, legeNebeneinander, verteile, zeitraum } from '../utils/ablauf/kalender';
import { absageText, erfolgText, grenzeText, terminDetails, terminName } from '../utils/ablauf/kalenderTexte';
import { baueSchritte, naechsterSchritt, tagVon } from '../utils/ablauf/planAnsicht';
import { schluessel } from '../utils/ablauf/schluessel';
import { vortagVorbei } from '../utils/ablauf/vortag';
import { useTexte } from '../contexts/SpracheContext';
import allgemeinTexte from '../i18n/texte/allgemein';
import dauerTexte from '../i18n/texte/ablaufDauer';
import kalenderTexte from '../i18n/texte/ablaufKalender';
import './AblaufKalender.css';

/**
 * Ablauf als Kalender (Abendplaner, Tracker docs/vorhaben/abendplaner.md): eine Zeitachse, eine Spalte je Person und eine
 * für alles, was allein läuft. Schritte und eigene Ereignisse lassen sich auf eine andere Uhrzeit ziehen (useKalenderZiehen),
 * antippen öffnet ein Fenster (AblaufSheets). Der Planer rechnet jede Änderung nach (useAblaufKalender); die Ansicht
 * zeigt nur, was am Menü steht. Der Vortag steht darüber, die Nacht dazwischen ist zusammengeklappt (baueSkala).
 */

const TAG = 1440;
const STUNDE = 60;
/** Pixel je Minute, vom ganzen Tag auf einen Blick bis groß genug für jeden Handgriff */
const MASSSTAEBE = [1.5, 2.6, 4.2, 6.4];
/** Was sich der Kalender merkt, auch wenn jemand zwischendurch „Als Nächstes“ ansieht. `blatt`: welches Fenster offen ist */
export const KALENDER_ANFANG = { mass: 2, hilfe: true, blatt: null };

// Maße wie in AblaufKalender.css
const KOPF_PX = 40;
const SPALTEN_LUECKE_PX = 5;
const ZEILE_PX = 16;
const KLEIN_PX = 28; // darunter passt nur eine Zeile
const STRICH_PX = 14; // darunter passt keine
const GANGFARBEN = 5;
const SCHILD_PX = 18; // Name eines Gangs, „Vorarbeit getan“
const NEUES_RASTER = 15;
/** So lange nach seinem Ende kann ein Schritt noch dauern, wenn ihn niemand abgehakt hat */
const DAUERT_NOCH_MINUTEN = 30;
const MELDUNG_MS = 9000;
const ABSAGE_MS = 14000;

const klemme = (wert, von, bis) => Math.min(bis, Math.max(von, wert));
const lageDaneben = (bahn) => (bahn ? { '--bahn': bahn.bahn, '--bahnen': bahn.bahnen, '--breit': bahn.breit } : {});
/** „+15“, über den Tag hinaus „−19 h“ */
const kurzeDauer = (minuten) => (minuten < 100 ? minuten : `${Math.round(minuten / STUNDE)} h`);
const verschiebung = (person, oben) => `translate3d(${person > 0 ? `calc(100% + ${SPALTEN_LUECKE_PX}px)` : 0}, ${oben}px, 0)`;

/** Knöpfe rechts neben der Auswahl der Ansicht. */
export function KalenderWerkzeuge({ kalender, zustand, setze, schmal, darfPlanen }) {
  const t = useTexte(kalenderTexte);
  const tAllgemein = useTexte(allgemeinTexte);
  const { mass } = zustand;
  const neuesEreignis = () => setze({ blatt: { neu: true } });
  return (
    <div className="ablauf-kalender-werkzeuge">
      {darfPlanen && (!schmal || kalender.kannZurueck) && (
        <RowIconButton label={tAllgemein('rueckgaengig')} disabled={!kalender.kannZurueck} onClick={kalender.zurueck}><UndoIcon /></RowIconButton>
      )}
      {!schmal && (
        <>
          <RowIconButton label={t('kleiner')} disabled={mass === 0} onClick={() => setze({ mass: mass - 1 })}><MinusIcon /></RowIconButton>
          <RowIconButton label={t('groesser')} disabled={mass === MASSSTAEBE.length - 1} onClick={() => setze({ mass: mass + 1 })}><PlusIcon /></RowIconButton>
        </>
      )}
      {darfPlanen && (schmal
        ? <RowIconButton label={t('ereignisHinzufuegen')} onClick={neuesEreignis}><PlusIcon /></RowIconButton>
        : <Button icon={<PlusIcon size={14} />} onClick={neuesEreignis}>{t('ereignis')}</Button>)}
    </div>
  );
}

/** Ein Block im Kalender. `person`: Spalte, in der er steht; `heizen`: so hoch steht darin das Vorheizen; `klassen`: was gerade mit ihm geschieht */
function Termin({ eintrag, von, person, bahn, farbe, hoehe, heizen, oben, ebene, verschoben, klassen, worte }) {
  const { tKalender: t, t: tPlan, zeit, uhrMitTag, dauer, titelVon } = worte;
  const { id, art, haende, beide, fest, gericht, vorheizen } = eintrag;
  const platz = hoehe - heizen;
  const groesse = [hoehe < STRICH_PX && 'strich', hoehe >= STRICH_PX && platz < KLEIN_PX && 'klein'].filter(Boolean);
  const zeilen = platz < KLEIN_PX ? 1 : Math.floor((platz - 7) / ZEILE_PX);
  const name = terminName(eintrag, worte);
  const ansage = [
    name,
    t('vonBis', { von: zeit(von), bis: uhrMitTag(von + eintrag.bis - eintrag.von) }),
    art !== 'ereignis' && titelVon(gericht),
    fest && t('vonDir'),
    verschoben !== 0 && t(verschoben > 0 ? 'spaeter' : 'frueher', { dauer: dauer(Math.abs(verschoben)) }),
  ].filter(Boolean).join(', ');
  return (
    <button
      type="button"
      data-id={id}
      aria-label={ansage}
      className={['ablauf-termin', ...[
        art === 'ereignis' ? 'ereignis' : !haende && 'allein', !haende && 'daneben', beide && 'beide', fest && 'fest',
        !istBeweglich(eintrag) && 'haengt', verschoben !== 0 && 'rueckt', ...groesse, ...klassen,
      ].filter(Boolean).map((zusatz) => `ablauf-termin--${zusatz}`)].join(' ')}
      style={{
        '--farbe': farbe,
        ...lageDaneben(bahn),
        height: hoehe,
        zIndex: ebene,
        transform: verschiebung(person, oben),
      }}
    >
      {vorheizen && <span className="ablauf-termin-heizen" style={{ height: heizen }}>{heizen >= STRICH_PX && tPlan('heizen')}</span>}
      <span className="ablauf-termin-text" style={{ maxHeight: zeilen * ZEILE_PX }}>
        <span className="ablauf-termin-name" style={{ WebkitLineClamp: Math.min(4, zeilen) }}>{name}</span>
        {zeilen > 1 && <span className="ablauf-termin-details"><span data-zeit className="ablauf-termin-zeit">{zeit(von)}</span> {terminDetails(eintrag, worte)}</span>}
      </span>
      {fest && <span className="ablauf-termin-nadel"><PinIcon /></span>}
      {verschoben !== 0 && <span className="ablauf-termin-verschoben">{verschoben > 0 ? '+' : '−'}{kurzeDauer(Math.abs(verschoben))}</span>}
    </button>
  );
}

/**
 * @param {object} props
 * @param {object} props.plan
 * @param {object} props.kalender - useAblaufKalender
 * @param {number|null} props.jetzt - in den Minuten des Plans
 * @param {boolean} props.schmal - Handy
 * @param {object} props.werkzeug - siehe planTexte.js und kalenderTexte.js
 * @param {boolean} props.darfPlanen
 * @param {function(string): boolean} props.darfMerken - darf dieser Mensch Dauern in diesem Rezept festhalten?
 * @param {boolean} props.veraltet - passt der Plan nicht mehr zum Menü?
 * @param {boolean} props.obenBleiben - steht über dem Kalender etwas Wichtiges? Dann springt er nicht zum nächsten Schritt
 * @param {object} props.zustand - KALENDER_ANFANG
 * @param {function(object): void} props.setze - ändert Teile von `zustand`
 */
export default function AblaufKalender({ plan, kalender, jetzt, schmal, werkzeug, darfPlanen, darfMerken, veraltet, obenBleiben, zustand, setze }) {
  const t = useTexte(kalenderTexte);
  const tAllgemein = useTexte(allgemeinTexte);
  const tDauer = useTexte(dauerTexte);
  const wenigBewegung = usePrefersReducedMotion();
  const worte = useMemo(() => ({ ...werkzeug, tKalender: t }), [werkzeug, t]);
  const { zeit, uhr, uhrMitTag } = worte;
  const flaecheRef = useRef(null);
  const uhrRef = useRef(null);
  // Gescrollt wird der Bereich darum herum. Ein Ref von dort käme beim ersten Zeichnen zu spät, um gleich richtig zu stehen.
  const rolleRef = useRef(null);
  const findeRolle = useCallback((el) => { rolleRef.current = el?.parentElement ?? null; }, []);
  const [abgelegt, setAbgelegt] = useState(null); // { id, von, person }: losgelassen, der Planer rechnet noch
  const [meldung, setMeldung] = useState(null); // { text, fuer, knopf, nimm? }; `fuer` null: gilt für jeden Plan
  const [blick, setBlick] = useState(null); // { id }: soll nach der Änderung zu sehen sein

  const eintraege = useMemo(() => baueEintraege(plan), [plan]);
  const schritte = useMemo(() => baueSchritte(plan), [plan]);
  const letzterBeginn = Math.max(...plan.gaenge.map(({ beginn }) => beginn));
  /** Läuft der Abend, gilt die Uhr; nach dem letzten Gang ist alles wieder frei. */
  const uhrLaeuft = jetzt !== null && jetzt < letzterBeginn;
  const mitVortag = darfPlanen && !vortagVorbei(uhrLaeuft ? jetzt : null);
  const bereich = useMemo(() => zeitraum(plan, mitVortag), [plan, mitVortag]);
  const zuZweit = plan.personen === 2;
  const personen = useMemo(() => (zuZweit ? verteile(eintraege, plan.wer) : new Map()), [zuZweit, eintraege, plan]);
  const bahnen = useMemo(() => legeNebeneinander(eintraege.filter(({ haende }) => !haende)), [eintraege]);
  // Im DOM bleibt die Reihenfolge vom Öffnen: Rückte ein Block darin um, verlöre er Übergang und Fokus. Neues steht hinten.
  const [reihe] = useState(() => new Map(eintraege.map(({ id }, i) => [id, i])));
  const platzInDerReihe = ({ id }) => reihe.get(id) ?? reihe.size;
  const imDom = [...eintraege].sort((a, b) => platzInDerReihe(a) - platzInDerReihe(b) || (a.id < b.id ? -1 : 1));

  const proMinute = MASSSTAEBE[zustand.mass];
  const skala = useMemo(() => baueSkala(bereich, eintraege), [bereich, eintraege]);
  const oben = (minuten) => skala.hoehe(minuten) * proMinute;
  const minuteAn = (pixel) => skala.minute(pixel / proMinute);
  /** So hoch steht ein Block da: auch wenige Minuten bleiben lesbar, nur im kleinsten Maßstab wird daraus ein Strich. */
  const hoeheVon = ({ ab, bis }) => Math.max(zustand.mass === 0 ? 6 : 17, oben(bis) - oben(ab) - 2);
  const hatBegonnen = ({ von }) => uhrLaeuft && von < jetzt;
  const istVorbei = ({ id, bis }) => uhrLaeuft && bis + (kalender.fertig.has(id) ? 0 : DAUERT_NOCH_MINUTEN) <= jetzt;
  const farbeVon = (gang) => {
    const stelle = plan.gaenge.findIndex(({ id }) => id === gang);
    return stelle < 0 ? 'var(--color-text-muted)' : `var(--color-ablauf-gang-${(stelle % GANGFARBEN) + 1})`;
  };
  const tage = Array.from({ length: tagVon(bereich.bis - 1) - tagVon(bereich.von) + 1 }, (_, i) => tagVon(bereich.von) + i);
  const zeitMitTag = (minuten) => [tagVon(minuten) !== 0 && werkzeug.tagKurz(tagVon(minuten)), zeit(minuten)].filter(Boolean).join(' ');
  // Nach Mitternacht kann noch etwas dazukommen
  const zurWahl = tage.length > 1 && !tage.includes(1) ? [...tage, 1] : tage;

  /** Der Name eines Gangs weicht Blöcken aus, die in seinen Beginn hineinragen. */
  const schildLage = ({ beginn, tischBis }) => {
    let lage = 0;
    for (const x of eintraege.filter(({ haende }) => haende)) {
      const ab = oben(x.ab) - oben(beginn);
      if (ab < lage + SCHILD_PX && ab + hoeheVon(x) > lage) lage = ab + hoeheVon(x);
    }
    return lage + SCHILD_PX <= oben(tischBis) - oben(beginn) ? lage : 0;
  };

  /** Schiebt den Kalender so, dass diese Minute `abstand` Pixel unter dem oberen Rand steht. */
  const stelle = (minuten, abstand, sanft = false) => {
    const rolle = rolleRef.current;
    const ziel = rolle.scrollTop + flaecheRef.current.getBoundingClientRect().top - rolle.getBoundingClientRect().top + oben(minuten) - abstand;
    if (sanft && rolle.scrollTo) rolle.scrollTo({ top: ziel, behavior: wenigBewegung ? 'auto' : 'smooth' });
    else rolle.scrollTop = ziel;
  };

  // Beim Öffnen zum nächsten Schritt, während des Abends auch nach jedem neuen Berechnen; beim Vergrößern bleibt die Mitte
  // des Bildes stehen
  const mitteRef = useRef(null);
  const gerechnetRef = useRef(null);
  const zuerst = naechsterSchritt(schritte, jetzt)?.schritt.von ?? bereich.von;
  const aufteilung = [zustand.mass, bereich.von, ...skala.naechte.map(({ von }) => von)].join('|');
  const gerechnet = Object.values(plan.rechenTage || {}).reduce((summe, anzahl) => summe + anzahl, 0); // Verschieben zählt nicht
  useLayoutEffect(() => {
    const rolle = rolleRef.current;
    const neu = gerechnetRef.current !== gerechnet;
    gerechnetRef.current = gerechnet;
    if (neu && obenBleiben) rolle.scrollTop = 0;
    else if (mitteRef.current !== null && !(neu && uhrLaeuft)) stelle(mitteRef.current, rolle.clientHeight / 2);
    else stelle(zuerst, KOPF_PX + 14);
    const merkeMitte = () => {
      const bisZurMitte = rolle.getBoundingClientRect().top + rolle.clientHeight / 2 - flaecheRef.current.getBoundingClientRect().top;
      mitteRef.current = minuteAn(bisZurMitte);
    };
    merkeMitte();
    rolle.addEventListener('scroll', merkeMitte, { passive: true });
    return () => rolle.removeEventListener('scroll', merkeMitte);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- nur beim Öffnen und wenn sich Maßstab, Anfang, Nacht oder Rechnung ändern
  }, [aufteilung, gerechnet]);

  useEffect(() => {
    const eintrag = blick && eintraege.find(({ id }) => id === blick.id);
    if (!eintrag) return;
    const rolle = rolleRef.current;
    const y = flaecheRef.current.getBoundingClientRect().top - rolle.getBoundingClientRect().top + oben(eintrag.ab);
    if (y < KOPF_PX || y > rolle.clientHeight * 0.75) stelle(eintrag.ab, rolle.clientHeight / 3, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- einmal je Änderung, der neue Plan ist dann schon gezeichnet
  }, [blick]);

  useEffect(() => {
    if (!meldung) return undefined;
    const ende = setTimeout(() => setMeldung(null), meldung.nimm ? ABSAGE_MS : MELDUNG_MS);
    return () => clearTimeout(ende);
  }, [meldung]);

  /** Eine Meldung gehört zu dem Plan, zu dem sie entstand; ändert er sich, ist sie weg. */
  const melde = (text, { fuer = plan.berechnetAm, knopf = 'verstanden', nimm = null } = {}) => setMeldung({ text, fuer, knopf, nimm });
  const sperrgrund = veraltet ? t('erstNeu') : !kalender.bereit ? t('ohneAblaeufe') : null;

  /** @param {object|null} getan - Antwort aus useAblaufKalender; null: Es gilt schon ein neuerer Plan; ohne `plan` ist nichts rückgängig zu machen */
  const meldeGetan = (getan, text) => {
    if (getan?.plan) melde(text, { fuer: getan.plan.berechnetAm, knopf: 'zurueck' });
    else melde(getan ? text : t('inzwischen'), { fuer: null });
  };
  const dauer = useDauer({ plan, kalender, worte, melde: meldeGetan });
  const melderErfolg = (eintrag, von, getan) => {
    setBlick({ id: eintrag.id });
    meldeGetan(getan, getan && erfolgText(eintrag, von, { vorher: plan, nachher: getan.plan, bewegt: getan.bewegt }, worte));
  };

  const wunschVon = (eintrag, person) => (zuZweit && person !== null && person !== (personen.get(eintrag.id) ?? person) ? kalender.wunschFuer(eintrag.id, person) : undefined);
  const verschiebe = async (eintrag, { von, person }) => {
    const wunsch = wunschVon(eintrag, person);
    setze({ hilfe: false });
    if (von === eintrag.von) {
      if (!wunsch) return;
      meldeGetan(kalender.gibAn(eintrag.id, person), t('getauscht', { name: terminName(eintrag, worte), nr: person + 1 }));
      return;
    }
    setAbgelegt({ id: eintrag.id, von, person: person ?? 0 });
    const antwort = await kalender.verschiebe(eintrag.wen, von, { wunsch });
    setAbgelegt(null);
    if (!antwort || antwort.ok) melderErfolg(eintrag, von, antwort);
    else {
      const [statt] = antwort.nimm;
      melde(absageText(antwort.grund, { eintrag, von, eintraege }, worte), {
        nimm: statt && { von: statt.von, tun: () => melderErfolg(eintrag, statt.von, statt.uebernimm()) },
      });
    }
  };

  const oeffne = ({ id }) => setze({ blatt: { id } });
  const { gezogen, druecke, warZiehen } = useKalenderZiehen({
    rolleRef,
    uhrRef,
    oben,
    minuteAn,
    zeitraum: bereich,
    kopfHoehe: KOPF_PX,
    zeit: zeitMitTag,
    darfZiehen: (eintrag) => {
      if (kalender.rechnet) return false;
      const grund = sperrgrund ?? (hatBegonnen(eintrag) ? t('schonBegonnen') : null);
      if (grund) {
        melde(grund);
        return false;
      }
      setMeldung(null);
      kalender.vergissBewegt();
      return true;
    },
    frageSpielraum: ({ wen }) => kalender.spielraum(wen),
    onAblegen: verschiebe,
    onTippen: oeffne,
  });

  const eintragAn = (ziel) => {
    const el = ziel.closest('[data-id]');
    return { el, eintrag: el && eintraege.find(({ id }) => id === el.dataset.id) };
  };
  const beimDruecken = (event) => {
    const { el, eintrag } = eintragAn(event.target);
    druecke(event, eintrag && darfPlanen && istBeweglich(eintrag) ? {
      eintrag, el, person: personen.get(eintrag.id) ?? 0, wechselbar: zuZweit && eintrag.haende && !eintrag.beide, luecke: SPALTEN_LUECKE_PX,
    } : null);
  };
  const beimKlicken = (event) => {
    const { eintrag } = eintragAn(event.target);
    const mitTastatur = event.detail === 0;
    if (!mitTastatur && warZiehen()) return;
    if (eintrag) oeffne(eintrag);
    else if (darfPlanen && !sperrgrund) {
      const minuten = minuteAn(event.clientY - flaecheRef.current.getBoundingClientRect().top);
      setze({ blatt: { neu: true, von: klemme(Math.floor(minuten / NEUES_RASTER) * NEUES_RASTER, bereich.von, bereich.bis - NEUES_RASTER) } });
    }
  };

  // Fenster zu einem Schritt oder Ereignis
  const { blatt } = zustand;
  const offen = blatt?.id ? eintraege.find(({ id }) => id === blatt.id) : null;
  const ereignis = offen?.ereignis ?? (blatt?.ereignis && ohnePlatz(plan).find(({ id }) => id === blatt.ereignis)) ?? null;
  const verschwunden = Boolean(blatt) && !blatt.neu && !offen && !ereignis;
  useEffect(() => { if (verschwunden) setze({ blatt: null }); }, [verschwunden, setze]);
  const schliesseBlatt = () => {
    setze({ blatt: null });
    if (offen) [...flaecheRef.current.querySelectorAll('[data-id]')].find((el) => el.dataset.id === offen.id)?.focus({ preventScroll: true });
  };
  const ereignisFertig = (neu, antwort) => {
    const { von, bis } = zeileVonEreignis(antwort.plan, neu.id);
    schliesseBlatt();
    setze({ hilfe: false });
    melderErfolg({ id: `e|${neu.id}`, art: 'ereignis', ereignis: neu, haende: neu.personen > 0, von, bis }, von, antwort);
  };
  const uebernimmSchritt = async ({ von, person, minuten, merken }) => {
    schliesseBlatt();
    if (minuten === kalender.minutenVon(offen.wen)) {
      await verschiebe(offen, { von, person });
      if (merken) await dauer.aendere(offen, { minuten, merken });
      return;
    }
    setze({ hilfe: false });
    await dauer.aendere(offen, { minuten, merken }, { von: von === offen.von ? null : von, wunsch: wunschVon(offen, person) });
  };
  const uebernimmEreignis = async (neu) => {
    const alt = (plan.ereignisse || []).find(({ id }) => id === neu.id);
    const gleich = (felder) => alt && zeileVonEreignis(plan, neu.id) && felder.every((feld) => alt[feld] === neu[feld]);
    if (gleich(['name', 'personen', 'von', 'bis', 'unterbrechbar']) && alt.minuten !== neu.minuten) {
      schliesseBlatt();
      await dauer.aendere(offen, { minuten: neu.minuten });
      return { ok: true };
    }
    if (gleich(['minuten', 'personen', 'von', 'bis', 'unterbrechbar'])) {
      if (alt.name !== neu.name && !kalender.benenne(neu)) return null;
      schliesseBlatt();
      return { ok: true };
    }
    const antwort = await kalender.verschiebe({ ereignis: neu.id }, neu.von, { ereignis: neu });
    if (antwort?.ok) ereignisFertig(neu, antwort);
    return antwort;
  };
  const loescheEreignis = async ({ id, name }) => {
    schliesseBlatt();
    meldeGetan(await kalender.loesche(id), tAllgemein('entfernt', { name: name || werkzeug.t('ereignis') }));
  };
  const loese = (eintrag) => {
    schliesseBlatt();
    meldeGetan(kalender.loese(eintrag.wen), t('wiederFrei', { name: terminName(eintrag, worte) }));
  };
  const gehoertDazu = (schritt) => {
    if (offen.art === 'vorheizen') return schritt.art === 'vorheizen' && schritt.schluessel === schluessel(offen.wen);
    if (offen.art === 'aufwaermen') return schritt.aufwaermen && schritt.schluessel === `${schluessel(offen.wen)}|warm` && schritt.von >= offen.von && schritt.von <= offen.bis;
    return schritt.schluessel === offen.id;
  };

  const eigenes = (plan.fest?.length ?? 0) + (plan.ereignisse?.length ?? 0) > 0;
  const sichtbar = meldung && [null, plan.berechnetAm].includes(meldung.fuer) ? meldung : null;
  const hilfe = !sichtbar && !blatt && zustand.hilfe && darfPlanen && kalender.bereit && !eigenes;
  const mitFinger = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const vorarbeit = plan.hinweise.find(({ art }) => art === 'vorarbeit_fertig');
  const gleichDanach = vorarbeit && eintraege.some((x) => x.haende && x.ab >= vorarbeit.bis && oben(x.ab) - oben(vorarbeit.bis) < SCHILD_PX);
  const gezogenes = gezogen && eintraege.find(({ id }) => id === gezogen.id);
  const spanne = gezogen?.spanne;
  const stunden = Array.from({ length: (bereich.bis - bereich.von) / STUNDE + 1 }, (_, i) => bereich.von + i * STUNDE)
    .filter((minuten) => !skala.naechte.some((nacht) => nacht.von < minuten && minuten < nacht.bis));
  /** Steht dort schon die Uhrzeit eines Gangs? */
  const verdeckt = (minuten) => plan.gaenge.some(({ beginn }) => Math.abs(oben(minuten) - oben(beginn) - 9) < 18);
  const anteile = zuZweit ? [0, 0.36, 0.72] : [0, 0.6];

  return (
    <div ref={findeRolle} className={`ablauf-kalender ablauf-kalender--${zuZweit ? 'zwei' : 'eine'}`}>
      {darfPlanen && ohnePlatz(plan).length > 0 && (
        <div className="ablauf-kalender-ohne">
          <p className="ablauf-kalender-ohne-titel">{t('nichtEingeplant')}</p>
          {ohnePlatz(plan).map(({ id, name }) => <Button key={id} onClick={() => setze({ blatt: { ereignis: id } })}>{name || werkzeug.t('ereignis')}</Button>)}
        </div>
      )}
      <div className="ablauf-kalender-koepfe">
        <span className="ablauf-kalender-ecke">
          {schmal && <RowIconButton label={t('massstab')} onClick={() => setze({ mass: (zustand.mass + 1) % MASSSTAEBE.length })}><SearchIcon /></RowIconButton>}
        </span>
        {(zuZweit ? [1, 2] : [0]).map((nr) => <span key={nr} className="ablauf-kalender-kopf">{nr ? t('person', { nr }) : t('zuTun')}</span>)}
        <span className="ablauf-kalender-kopf ablauf-kalender-kopf--allein">{t('laeuftAllein')}</span>
      </div>
      {/* Im Kopf der Ansicht steht der Tag des Essens. An jedem anderen Tag bleibt dessen Schild beim Scrollen stehen. */}
      {tage.length > 1 && (
        <div className="ablauf-kalender-schilder">
          {tage.map((tag) => {
            const top = Math.max(0, oben(tag * TAG));
            return (
              <div key={tag} className={`ablauf-kalender-spur${tag === 0 ? '' : ' ablauf-kalender-spur--bleibt'}`} style={{ top, height: oben(Math.min(bereich.bis, (tag + 1) * TAG)) - top }}>
                <p className="ablauf-kalender-datum">{schmal && tag !== 0 ? werkzeug.tagMitDatum(tag) : werkzeug.tag(tag)}</p>
              </div>
            );
          })}
        </div>
      )}
      {/* Neuer Maßstab, neue Fläche: Die Blöcke stehen gleich richtig, statt einzeln dorthin zu wandern. Für die Tastatur
          sind die Blöcke Knöpfe, ein Ereignis legt sie über den Knopf oben an. */}
      <div
        key={aufteilung}
        ref={flaecheRef}
        className="ablauf-kalender-tag"
        style={{ '--pro-minute': proMinute, height: oben(bereich.bis) + 24 }}
        onPointerDown={beimDruecken}
        onClick={beimKlicken}
        onContextMenu={(event) => { if (event.nativeEvent.pointerType !== 'mouse') event.preventDefault(); }}
      >
        {skala.naechte.map(({ von, bis }) => <span key={von} className="ablauf-kalender-nacht" style={{ top: oben(von), height: oben(bis) - oben(von) }} />)}
        {stunden.map((minuten) => !verdeckt(minuten) && <span key={minuten} className="ablauf-kalender-stunde" style={{ top: oben(minuten) }}>{zeit(minuten)}</span>)}
        {anteile.map((links) => <span key={links} className="ablauf-kalender-linie" style={{ '--links': links }} />)}
        {plan.gaenge.map((gang) => (
          <div key={gang.id} className="ablauf-kalender-gang" style={{ '--farbe': farbeVon(gang.id), top: oben(gang.beginn), height: oben(gang.tischBis) - oben(gang.beginn) }}>
            <p className="ablauf-kalender-gang-text">
              <span className="ablauf-kalender-gang-zeit">{zeit(gang.beginn)}</span>
              <span className="ablauf-kalender-gang-worte" style={{ top: schildLage(gang) }}>
                <strong className="ablauf-kalender-gang-name">{werkzeug.gangName(gang)}</strong> {t('amTischBis', { zeit: zeit(gang.tischBis) })}
              </span>
            </p>
          </div>
        ))}
        {vorarbeit && (
          <div className={`ablauf-kalender-vorarbeit${gleichDanach ? ' ablauf-kalender-vorarbeit--darueber' : ''}`} style={{ top: oben(vorarbeit.bis) }}>
            <span className="ablauf-kalender-vorarbeit-text">{t('vorarbeitGetan')}</span>
          </div>
        )}
        {gezogenes && (
          <div
            className={`ablauf-kalender-woher${gezogenes.haende ? '' : ' ablauf-termin--daneben'}${gezogenes.beide ? ' ablauf-termin--beide' : ''}`}
            style={{
              ...lageDaneben(bahnen.get(gezogenes.id)),
              height: hoeheVon(gezogenes),
              transform: verschiebung(personen.get(gezogenes.id), oben(gezogenes.ab)),
            }}
          />
        )}
        {imDom.map((eintrag) => {
          const lage = abgelegt?.id === eintrag.id ? abgelegt : null;
          const von = lage?.von ?? eintrag.von;
          return (
            <Termin
              key={eintrag.id}
              eintrag={eintrag}
              von={von}
              person={lage?.person ?? personen.get(eintrag.id) ?? 0}
              bahn={bahnen.get(eintrag.id)}
              farbe={eintrag.art === 'ereignis' ? 'var(--color-ablauf-ereignis)' : farbeVon(eintrag.gang)}
              hoehe={hoeheVon(eintrag)}
              heizen={oben(eintrag.von) - oben(eintrag.ab)}
              oben={oben(von - (eintrag.von - eintrag.ab))}
              ebene={10 + eintraege.indexOf(eintrag)}
              verschoben={kalender.bewegt.get(eintrag.id) ?? 0}
              klassen={[lage && 'wartet', gezogen?.id === eintrag.id && 'zieht', uhrLaeuft && eintrag.bis <= jetzt && 'vorbei']}
              worte={worte}
            />
          );
        })}
        {spanne && gezogenes && spanne.ab > bereich.von && (
          <div className="ablauf-kalender-sperre ablauf-kalender-sperre--oben" style={{ height: oben(spanne.ab - (gezogenes.von - gezogenes.ab)) }}>
            <p className="ablauf-kalender-sperre-text">{grenzeText(spanne, 'ab', worte)}</p>
          </div>
        )}
        {spanne && gezogenes && spanne.bis + gezogenes.bis - gezogenes.von < bereich.bis && (
          <div className="ablauf-kalender-sperre ablauf-kalender-sperre--unten" style={{ top: oben(spanne.bis + gezogenes.bis - gezogenes.von) }}>
            <p className="ablauf-kalender-sperre-text">{grenzeText(spanne, 'bis', worte)}</p>
          </div>
        )}
        {uhrLaeuft && jetzt > bereich.von && (
          <div className="ablauf-kalender-jetzt" style={{ top: oben(jetzt) }}><span className="ablauf-kalender-jetzt-zeit" aria-label={`${t('jetzt')} ${uhr(jetzt)}`}>{zeit(jetzt)}</span></div>
        )}
        {gezogen && <span ref={uhrRef} className="ablauf-kalender-uhr" />}
      </div>

      <Scrollbalken bereichRef={rolleRef} className="scrollbalken--ablauf" />
      {sichtbar && (
        <UndoSnackbar
          key={sichtbar.text}
          mehrzeilig
          message={sichtbar.text}
          actionLabel={sichtbar.nimm ? t('nehmen', { zeit: uhrMitTag(sichtbar.nimm.von) }) : sichtbar.knopf === 'zurueck' ? tAllgemein('rueckgaengig') : t('verstanden')}
          onUndo={() => {
            setMeldung(null);
            if (sichtbar.nimm) sichtbar.nimm.tun();
            else if (sichtbar.knopf === 'zurueck') kalender.zurueck();
          }}
        />
      )}
      {hilfe && <UndoSnackbar mehrzeilig message={[t(mitFinger ? 'hilfeFinger' : 'hilfeMaus'), mitVortag && zuerst >= 0 && t('hilfeVortag')].filter(Boolean).join(' ')} actionLabel={t('verstanden')} onUndo={() => setze({ hilfe: false })} />}

      {offen && !offen.ereignis && (
        <SchrittSheet
          key={[offen.id, offen.von, kalender.minutenVon(offen.wen)].join('|')}
          eintrag={offen}
          schritte={schritte.filter(gehoertDazu)}
          person={zuZweit && offen.haende ? personen.get(offen.id) : null}
          tage={zurWahl}
          bereich={bereich}
          aenderbar={darfPlanen && istBeweglich(offen) && !sperrgrund && !istVorbei(offen)}
          hinweis={darfPlanen && istBeweglich(offen) ? sperrgrund ?? (istVorbei(offen) ? tDauer('schonVorbei') : null) : null}
          stand={istBeweglich(offen) && kalender.bereit ? dauerStand(offen, kalender.minutenVon(offen.wen), uhrLaeuft ? jetzt : null) : null}
          berechnet={kalender.berechnet(offen.wen)}
          darfMerken={darfMerken(offen.gericht)}
          spielraum={kalender.spielraum}
          worte={worte}
          onUebernehmen={uebernimmSchritt}
          onLoesen={() => loese(offen)}
          onClose={schliesseBlatt}
        />
      )}
      {(ereignis || blatt?.neu) && (
        <EreignisSheet
          key={ereignis ? [ereignis.id, ereignis.von, ereignis.bis, ereignis.minuten].join('|') : 'neu'}
          ereignis={ereignis}
          von={blatt.von}
          plan={plan}
          eintraege={eintraege}
          tage={zurWahl}
          bereich={bereich}
          aenderbar={darfPlanen && !sperrgrund}
          hinweis={darfPlanen ? sperrgrund : null}
          rechnet={kalender.rechnet}
          worte={worte}
          onUebernehmen={uebernimmEreignis}
          onFertig={ereignisFertig}
          onLoeschen={loescheEreignis}
          onClose={schliesseBlatt}
        />
      )}
      {dauer.fenster}
    </div>
  );
}
