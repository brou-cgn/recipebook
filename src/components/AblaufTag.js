import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import AblaufJetzt from './AblaufJetzt';
import { KalenderWerkzeuge } from './AblaufKalender';
import { gangFarbe, MASSSTAEBE, SCHILD_PX, schildLage, useAblaufAendern, useAblaufStand, verschiebung } from './AblaufSteuerung';
import AuswahlGruppe from './AuswahlGruppe';
import Button from './Button';
import RowIconButton from './RowIconButton';
import Scrollbalken from './Scrollbalken';
import ChevronRightIcon from './icons/ChevronRightIcon';
import KuehlschrankIcon from './icons/KuehlschrankIcon';
import PinIcon from './icons/PinIcon';
import usePrefersReducedMotion from '../hooks/usePrefersReducedMotion';
import { ohnePlatz } from '../utils/ablauf/eigenes';
import { istBeweglich, legeNebeneinander } from '../utils/ablauf/kalender';
import { grenzeText, kurzeDauer, terminAnsage, terminDetails, terminName } from '../utils/ablauf/kalenderTexte';
import { tagVon } from '../utils/ablauf/planAnsicht';
import { heizText } from '../utils/ablauf/planTexte';
import { bereichAmTag, handarbeitAm, legeSchilder, plantag, plantage, tagesleiste, tagVonSelbst, ueberNacht } from '../utils/ablauf/tagesansicht';
import { kalenderwoche } from '../utils/nutzungTage';
import { formatiereDatum } from '../i18n/format';
import { useTexte } from '../contexts/SpracheContext';
import tagTexte from '../i18n/texte/ablaufTag';
import kalenderTexte from '../i18n/texte/ablaufKalender';
import './AblaufTag.css';

/**
 * Ablauf als Kalender auf Tablet und Handy (Abendplaner, Entwurf B „Tagesleiste“, Tracker docs/vorhaben/abendplaner.md): oben die
 * Woche des Essens, darunter ein Tag groß, dazu der Bereich „Jetzt“ (AblaufJetzt.js), quer daneben, hochkant darunter. Handarbeit
 * steht als Block in der Spalte dessen, der sie macht, alles andere als schmaler Balken mit seinem Namen daneben. Ein Tipp zeigt
 * Einzelheiten im Bereich „Jetzt“; ziehen, dehnen, Fenster und Meldungen sind dieselben wie in AblaufKalender.js (AblaufSteuerung.js). Was wo steht, rechnet
 * tagesansicht.js.
 */

const TAG = 1440;
const STUNDE = 60;
/** Wo „Jetzt“ steht und wie groß alles ist, je nach Gerät (useAblaufFormat) */
const FORMATE = {
  quer: { lage: 'neben', klein: false },
  hoch: { lage: 'unten', klein: false },
  handy: { lage: 'blatt', klein: true },
  'handy-quer': { lage: 'neben', klein: true },
};
/**
 * Maße in Pixel, die auch AblaufTag.css braucht und von hier bekommt (`stil`): Zeitspalte, Abstand und Breite der Balken; `person` ist
 * der Anteil einer Person an der Fläche daneben, je nachdem, wie viele kochen. `faden`: so viel Platz ist zwischen den Balken und
 * ihren Namen, für die Linie dazwischen; `zeichen`: etwas mehr, als ein Zeichen im Schnitt breit ist, reicht der Platz knapp nicht,
 * bekommt der Name noch eine Zeile
 */
const GROSS = { zeitspalte: 80, person: { eine: 0.58, zwei: 0.32 }, bahn: 14, balken: 9, faden: 10, zeichen: 7.2, zeilen: 2 };
const KLEIN = { zeitspalte: 50, person: { eine: 0.5, zwei: 0.3 }, bahn: 11, balken: 8, faden: 8, zeichen: 6.9, zeilen: 4 };
const ZEILE_PX = 18;
const SCHILD_ZEILE_PX = 17;
/** Blöcke, in denen keine Zeile mehr Platz hat */
const STRICH_PX = 14;
const HALBE_UHR_PX = 27;
/** So viel vom Vergangenen bleibt beim Öffnen über der Uhrzeit stehen */
const DAVOR_PX = 62;
const RAND_PX = 14;
/** Dahin springt ein Tag, an dem noch nichts steht */
const LEER_AB = 17 * STUNDE;

const klassen = (basis, zusaetze) => [basis, ...zusaetze.filter(Boolean).map((zusatz) => `${basis}--${zusatz}`)].join(' ');

/** Die Woche des Essens; wählen lassen sich nur die Tage, an denen der Plan etwas hat oder etwas dazukommen darf. */
function Tagesleiste({ woche, tage, tag, heute, werkzeug, onWaehle }) {
  const t = useTexte(tagTexte);
  const { sprache } = werkzeug;
  if (woche.length === 0) {
    return tage.length > 1 && <AuswahlGruppe aria-label={t('tagWaehlen')} optionen={tage.map((nr) => ({ wert: nr, label: werkzeug.tag(nr) }))} wert={tag} onWaehlen={onWaehle} />;
  }
  return (
    <div className="ablauf-woche" role="group" aria-label={t('tagWaehlen')}>
      {woche.map(({ datum, tag: nr, imPlan }) => {
        const [jahr, monat, tagImMonat] = datum.split('-').map(Number);
        const am = new Date(jahr, monat - 1, tagImMonat);
        const inhalt = (
          <>
            <span className="ablauf-woche-name">{formatiereDatum(am, sprache, { weekday: 'narrow' })}</span>
            <span className="ablauf-woche-zahl">{tagImMonat}</span>
            {imPlan && <span className="ablauf-woche-was">{t(nr === 0 ? 'essen' : nr === -1 ? 'vortag' : 'davor')}</span>}
          </>
        );
        const klasse = klassen('ablauf-woche-tab', [imPlan && 'plan', nr === tag && 'gewaehlt', nr === heute && 'heute', [0, 6].includes(am.getDay()) && 'wochenende']);
        return imPlan
          ? <button key={datum} type="button" className={klasse} aria-pressed={nr === tag} aria-label={werkzeug.tag(nr)} onClick={() => onWaehle(nr)}>{inhalt}</button>
          : <span key={datum} className={klasse} aria-hidden="true">{inhalt}</span>;
      })}
    </div>
  );
}

/** Ein Schritt, für den jemand die Hände braucht. `bisher`: so viele Pixel davon sind schon um */
function Block({ eintrag, von, person, farbe, hoehe, bisher, oben, ebene, gewaehlt, verschoben, dehnbar, zustaende, worte }) {
  return (
    <button
      type="button"
      data-id={eintrag.id}
      aria-label={terminAnsage(eintrag, { von, verschoben }, worte)}
      aria-pressed={gewaehlt}
      className={klassen('ablauf-block-termin', [
        eintrag.art === 'ereignis' && 'ereignis', eintrag.beide && 'beide', eintrag.fest && 'fest', verschoben !== 0 && 'rueckt',
        hoehe < STRICH_PX && 'strich', hoehe < 42 && 'niedrig', gewaehlt && 'gewaehlt', ...zustaende,
      ])}
      style={{ '--farbe': farbe, '--bisher': `${bisher}px`, height: hoehe, zIndex: ebene, transform: verschiebung(person, oben) }}
    >
      <span className="ablauf-block-termin-name" style={{ WebkitLineClamp: hoehe >= 2 * ZEILE_PX + 2 ? 2 : 1 }}>{terminName(eintrag, worte)}</span>
      {hoehe >= 2 * ZEILE_PX + 5 && <span className="ablauf-block-termin-details"><span data-zeit>{worte.zeit(von)}</span> {terminDetails(eintrag, worte)}</span>}
      {eintrag.fest && <span className="ablauf-block-termin-nadel"><PinIcon /></span>}
      {verschoben !== 0 && <span className="ablauf-termin-verschoben">{verschoben > 0 ? '+' : '−'}{kurzeDauer(Math.abs(verschoben))}</span>}
      {dehnbar && <span data-griff className="ablauf-termin-griff" />}
    </button>
  );
}

/** Was allein läuft: ein Balken, das Vorheizen davor hohl. Die Namen gehören dazu, damit auch sie sich antippen und ziehen lassen. */
function Balken({ eintrag, von, bahn, dicke, farbe, hoehe, heizen, oben, ebene, gewaehlt, verschoben, dehnbar, zustaende, schilder, worte }) {
  return (
    <button
      type="button"
      data-id={eintrag.id}
      aria-label={terminAnsage(eintrag, { von, verschoben }, worte)}
      aria-pressed={gewaehlt}
      className={klassen('ablauf-balken', [eintrag.art === 'vorheizen' && 'heizt', eintrag.fest && 'fest', gewaehlt && 'gewaehlt', !istBeweglich(eintrag) && 'haengt', ...zustaende])}
      style={{ '--farbe': farbe, '--bahn': bahn.bahn, height: hoehe, zIndex: ebene, transform: verschiebung(0, oben) }}
    >
      {heizen > 0 && <span className="ablauf-balken-heizen" style={{ height: heizen }} />}
      <span className="ablauf-balken-lauf" style={{ top: heizen > 0 ? heizen + 1 : 0 }} />
      {schilder.map(({ teil, name, wann, ab, unten, links, breite, zeilen }) => (
        <span key={teil} className="ablauf-balken-name" style={{ top: unten, left: links, width: breite }}>
          <svg className="ablauf-balken-faden" width={links - dicke} height={SCHILD_ZEILE_PX} style={{ left: dicke - links }} aria-hidden="true">
            <path d={`M1 ${ab - unten + 1.5}H${Math.max(1, links - dicke - 9)}V8.5H${links - dicke - 3}`} />
          </svg>
          <span className="ablauf-balken-schild" style={{ WebkitLineClamp: zeilen }}>
            {teil === 'lauf' && eintrag.fest && <span className="ablauf-balken-nadel"><PinIcon size={11} /></span>}
            <span className="ablauf-balken-was">{name}</span>{wann && <> <span className="ablauf-balken-zeit">{wann}</span></>}
          </span>
        </span>
      ))}
      {verschoben !== 0 && <span className="ablauf-termin-verschoben">{verschoben > 0 ? '+' : '−'}{kurzeDauer(Math.abs(verschoben))}</span>}
      {dehnbar && gewaehlt && <span data-griff className="ablauf-termin-griff" />}
    </button>
  );
}

/**
 * @param {object} props
 * @param {('quer'|'hoch'|'handy'|'handy-quer')} props.format - useAblaufFormat
 * @param {object} props.menu
 * @param {object} props.plan
 * @param {object} props.kalender - useAblaufKalender
 * @param {object} props.haken - useAblaufHaken
 * @param {number|null} props.jetzt - in den Minuten des Plans
 * @param {object} props.werkzeug - siehe planTexte.js und kalenderTexte.js
 * @param {boolean} props.darfPlanen
 * @param {function(string): boolean} props.darfMerken - darf dieser Mensch Dauern in diesem Rezept festhalten?
 * @param {boolean} props.veraltet - passt der Plan nicht mehr zum Menü?
 * @param {object} props.zustand - KALENDER_ANFANG (AblaufSteuerung.js)
 * @param {function(object): void} props.setze - ändert Teile von `zustand`
 * @param {string} props.titelId - für den Namen des Fensters
 * @param {React.ReactNode} props.personenWahl
 * @param {React.ReactNode} props.schliessen
 * @param {React.ReactNode} props.vorbereitungKnopf
 * @param {React.ReactNode} props.meldungen - was vor dem Plan zu sagen ist: rechnet noch, passt nicht mehr
 * @param {React.ReactNode} props.zeiten - Uhrzeiten der Gänge
 * @param {{anzahl: number, inhalt: React.ReactNode}} props.hinweise - zum ganzen Plan
 * @param {function(): void} props.onAlleSchritte - zur Ansicht „Als Nächstes“
 * @param {function(object, object): void} [props.onKochmodus] - siehe AblaufNaechstes; der Stand für den Rückweg ist hier `kalender`
 */
export default function AblaufTag({
  format, menu, plan, kalender, haken, jetzt, werkzeug, darfPlanen, darfMerken, veraltet, zustand, setze,
  titelId, personenWahl, schliessen, vorbereitungKnopf, meldungen, zeiten, hinweise, onAlleSchritte, onKochmodus = null,
}) {
  const t = useTexte(tagTexte);
  const tKalender = useTexte(kalenderTexte);
  const wenigBewegung = usePrefersReducedMotion();
  const stand = useAblaufStand({ plan, jetzt, werkzeug, darfPlanen });
  const { worte, eintraege, uhrLaeuft, bereich, zuZweit, personen, farbeVon } = stand;
  const { zeit, uhr } = worte;
  const { lage: lageJetzt, klein } = FORMATE[format];
  const mass = klein ? KLEIN : GROSS;
  const rolleRef = useRef(null);
  const flaecheRef = useRef(null);
  const uhrRef = useRef(null);

  const tage = plantage(bereich);
  const heute = jetzt === null ? null : tagVon(jetzt);
  const tag = tage.includes(zustand.tag) ? zustand.tag : tagVonSelbst(eintraege, jetzt);
  const woche = menu.menuDate ? tagesleiste(menu.menuDate, tage) : [];
  const ausschnitt = useMemo(() => bereichAmTag(bereich, eintraege, tag), [bereich, eintraege, tag]);
  const amTag = eintraege.filter(({ von }) => plantag(von) === tag);
  const vergangen = uhrLaeuft ? jetzt : -Infinity;
  const mitLinie = uhrLaeuft && plantag(jetzt) === tag && jetzt > ausschnitt.von;

  const proMinute = MASSSTAEBE[zustand.mass];
  const oben = (minuten) => (minuten - ausschnitt.von) * proMinute;
  const minuteAn = (pixel) => pixel / proMinute + ausschnitt.von;
  /** Auch wenige Minuten bleiben lesbar, nur im kleinsten Maßstab wird daraus ein Strich. Was über Mitternacht geht, endet am Rand. */
  const hoeheVon = ({ ab, bis }) => Math.max(zustand.mass === 0 ? 6 : 17, oben(Math.min(bis, ausschnitt.bis)) - oben(ab) - 2);

  // Wie breit die Spalten sind, weiß nur der Browser; danach richtet sich, ob ein Name eine Zeile braucht oder zwei
  const [breite, setBreite] = useState(0);
  useLayoutEffect(() => {
    const miss = () => setBreite(flaecheRef.current.clientWidth);
    miss();
    if (typeof ResizeObserver !== 'function') return undefined;
    const waechter = new ResizeObserver(miss);
    waechter.observe(rolleRef.current);
    return () => waechter.disconnect();
  }, []);
  const anteil = mass.person[zuZweit ? 'zwei' : 'eine'];
  const spalteAllein = (breite - mass.zeitspalte) * (1 - anteil * (zuZweit ? 2 : 1));
  // So hoch steht der Bereich „Jetzt“ unter dem Kalender: Meldungen bleiben darüber
  const [unten, setUnten] = useState(0);

  // Beim Öffnen und auf jedem anderen Tag zum Anfang der Arbeit, läuft sie schon, zur Uhrzeit; beim Vergrößern bleibt die Mitte stehen
  const blickRef = useRef({ tag: null, gerechnet: null, mitte: null });
  const gerechnet = Object.values(plan.rechenTage || {}).reduce((summe, anzahl) => summe + anzahl, 0); // Verschieben zählt nicht
  const gewaehlt = eintraege.find(({ id }) => id === zustand.auswahl) ?? null;
  useLayoutEffect(() => {
    const rolle = rolleRef.current;
    const war = blickRef.current;
    if (war.tag === tag && !(war.gerechnet !== gerechnet && uhrLaeuft)) rolle.scrollTop = oben(war.mitte) - rolle.clientHeight / 2;
    else {
      const erster = amTag.length > 0 ? Math.min(...amTag.map(({ ab }) => ab)) : tag * TAG + LEER_AB;
      rolle.scrollTop = Math.max(oben(erster) - RAND_PX, mitLinie ? oben(jetzt) - DAVOR_PX : 0);
      // Zurück aus dem Kochmodus: Was angetippt war, steht im Bild
      const y = gewaehlt && plantag(gewaehlt.von) === tag ? oben(gewaehlt.ab) - rolle.scrollTop : 0;
      if (y < 0 || y > rolle.clientHeight * 0.8) rolle.scrollTop = oben(gewaehlt.ab) - rolle.clientHeight / 3;
    }
    const merkeMitte = () => { blickRef.current = { tag, gerechnet, mitte: minuteAn(rolle.scrollTop + rolle.clientHeight / 2) }; };
    merkeMitte();
    rolle.addEventListener('scroll', merkeMitte, { passive: true });
    return () => rolle.removeEventListener('scroll', merkeMitte);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- nur beim Öffnen und wenn sich Tag, Maßstab, Anfang oder Rechnung ändern
  }, [tag, zustand.mass, ausschnitt.von, gerechnet]);

  const tippe = ({ id }) => setze({ auswahl: zustand.auswahl === id ? null : id, jetztOffen: false });
  const { abgelegt, blick, gezogen, beimDruecken, beimKlicken, istDehnbar, istAenderbar, schritteZu, raeumeMeldung, fenster } = useAblaufAendern({
    plan,
    stand,
    kalender,
    jetzt,
    darfPlanen,
    darfMerken,
    veraltet,
    zustand,
    setze,
    lage: { rolleRef, flaecheRef, uhrRef, oben, minuteAn, zeitraum: ausschnitt, kopfHoehe: 0, zeit },
    onTippen: tippe,
  });
  // Mit den Einzelheiten darunter wird der Kalender kürzer: Was angetippt ist, bleibt im Bild
  useEffect(() => {
    if (!gewaehlt || lageJetzt === 'neben' || plantag(gewaehlt.von) !== tag) return;
    const rolle = rolleRef.current;
    const [ab, bis] = [oben(gewaehlt.ab), oben(gewaehlt.ab) + hoeheVon(gewaehlt)].map((y) => y - rolle.scrollTop);
    if (ab < 0 || bis > rolle.clientHeight - RAND_PX) rolle.scrollTo?.({ top: rolle.scrollTop + Math.min(ab - RAND_PX, bis - rolle.clientHeight + RAND_PX), behavior: wenigBewegung ? 'auto' : 'smooth' });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- einmal je Tipp
  }, [zustand.auswahl, lageJetzt]);
  // Nach einer Änderung ist zu sehen, was sich geändert hat, auch wenn es jetzt an einem anderen Tag liegt
  const gesehenRef = useRef(null);
  useEffect(() => {
    const eintrag = blick && gesehenRef.current !== blick && eintraege.find(({ id }) => id === blick.id);
    if (!eintrag) return;
    if (plantag(eintrag.von) !== tag) {
      setze({ tag: plantag(eintrag.von) });
      return;
    }
    gesehenRef.current = blick;
    const rolle = rolleRef.current;
    const y = oben(eintrag.ab) - rolle.scrollTop;
    if (y >= 0 && y <= rolle.clientHeight * 0.75) return;
    const top = oben(eintrag.ab) - rolle.clientHeight / 3;
    if (rolle.scrollTo) rolle.scrollTo({ top, behavior: wenigBewegung ? 'auto' : 'smooth' });
    else rolle.scrollTop = top;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- einmal je Änderung, danach auf ihrem Tag
  }, [blick, tag]);

  const allein = amTag.filter(({ haende }) => !haende);
  const bahnen = useMemo(() => legeNebeneinander(eintraege.filter(({ haende, von }) => !haende && plantag(von) === tag)), [eintraege, tag]);
  const imBild = new Map(amTag.map((eintrag) => [eintrag.id, abgelegt?.id === eintrag.id ? abgelegt : eintrag]));
  const istVergangen = ({ bis }) => bis <= vergangen;
  const laeuft = ({ von, bis }) => von <= vergangen && vergangen < bis;

  /** So viele Zeilen braucht ein Text neben einem Balken; Wörter bleiben ganz */
  const zeilenVon = (text, platz) => {
    let [zeilen, frei] = [0, 0];
    for (const wort of text.split(' ')) {
      const breit = (wort.length + 1) * mass.zeichen;
      if (breit - mass.zeichen > frei) [zeilen, frei] = [zeilen + 1, platz];
      frei -= breit;
    }
    return zeilen;
  };

  // Die Namen neben den Balken: möglichst auf Höhe des Beginns, ohne einander und die Linie der Uhrzeit zu verdecken
  const namen = legeSchilder(allein.flatMap((eintrag) => {
    const { id, art, ab, von, bis, vorheizen, abschnitt, gericht } = eintrag;
    const links = bahnen.get(id).bahnen * mass.bahn + mass.faden;
    const platz = spalteAllein - links - 10;
    const schild = (teil, beginn, ende, name) => {
      const uhrzeiten = [t('vonBis', { von: zeit(beginn), bis: zeit(ende) }), zeit(beginn)];
      return { id, teil, y: oben(beginn), links, platz, name, uhrzeiten, vorbei: ende <= vergangen, zeilen: Math.min(mass.zeilen, zeilenVon(`${name} ${uhrzeiten[0]}`, platz)) };
    };
    const name = [terminName(eintrag, worte), art === 'aufwaermen' && worte.titelVon(gericht)].filter(Boolean).join(', ');
    return [vorheizen && schild('heizen', ab, von, heizText(abschnitt, worte.t)), schild('lauf', von, bis, name)].filter(Boolean);
  }), { zeile: SCHILD_ZEILE_PX, linie: mitLinie ? oben(jetzt) : null });
  const schilderVon = ({ id, ab }) => {
    const { bahn } = bahnen.get(id);
    return namen.filter((schild) => schild.id === id).map(({ teil, y, oben: top, links, platz, name, uhrzeiten, zeilen }) => ({
      teil,
      name,
      // Ist es für beide Uhrzeiten zu eng, bleibt der Beginn; füllt der Name schon alle seine Zeilen, ist er wichtiger
      wann: uhrzeiten.find((wann) => zeilenVon(`${name} ${wann}`, platz) <= zeilen) ?? null,
      zeilen,
      ab: y - oben(ab),
      unten: top - oben(ab),
      links: links - bahn * mass.bahn,
      breite: platz,
    }));
  };

  const nachts = ueberNacht(plan, eintraege, tag === 0 ? -1 : tag);
  const naechsterTag = tage.find((nr) => nr > tag && handarbeitAm(eintraege, nr));
  const morgen = naechsterTag !== undefined && handarbeitAm(eintraege, naechsterTag);
  const letzter = Math.max(...amTag.map(({ haende, ab, bis }) => (haende ? bis : ab)), amTag.length > 0 ? -Infinity : tag * TAG + LEER_AB);
  const untenFrei = Math.max(oben(letzter) + 34, ...namen.map((schild) => schild.oben + schild.zeilen * SCHILD_ZEILE_PX + 8));
  const gezogenes = gezogen && amTag.find(({ id }) => id === gezogen.id);
  const spanne = gezogen?.spanne;
  const gaenge = plan.gaenge.filter(({ beginn }) => plantag(beginn) === tag);
  const stunden = Array.from({ length: (ausschnitt.bis - ausschnitt.von) / STUNDE + 1 }, (_, i) => ausschnitt.von + i * STUNDE)
    // Wo schon eine andere Uhrzeit steht, stünden sonst zwei übereinander
    .filter((minuten) => !gaenge.some(({ beginn }) => Math.abs(oben(minuten) - oben(beginn) - 9) < 18) && !(mitLinie && Math.abs(oben(minuten) - oben(jetzt)) < HALBE_UHR_PX));

  const oeffneKochmodus = onKochmodus && ((schritt) => onKochmodus(schritt, { kalender: { ...zustand, blatt: null } }));

  const datum = <h3 id="ablauf-tag-datum" className="ablauf-tag-datum">{worte.tagMitJahr(tag)}</h3>;
  const stil = {
    '--zeitspalte': `${mass.zeitspalte}px`, '--person': anteil, '--personen': zuZweit ? 2 : 1, '--bahnbreite': `${mass.bahn}px`, '--balken': `${mass.balken}px`,
    '--unten': lageJetzt === 'neben' ? undefined : `${unten}px`,
  };

  return (
    <>
      <header className={klassen('ablauf-tag-kopf', [format, klein && 'klein'])}>
        {klein && <RowIconButton label={t('alleSchritte')} className="ablauf-tag-zurueck" onClick={onAlleSchritte}><ChevronRightIcon /></RowIconButton>}
        <div className="ablauf-tag-titel">
          <h2 id={titelId} className="ablauf-tag-ueberschrift">{worte.t('titel')}</h2>
          {klein ? datum : <p className="ablauf-tag-menue">{menu.name}</p>}
        </div>
        <Tagesleiste woche={woche} tage={tage} tag={tag} heute={heute} werkzeug={werkzeug} onWaehle={(nr) => setze({ tag: nr })} />
        <div className="ablauf-tag-knoepfe">
          {!klein && personenWahl}
          <KalenderWerkzeuge kalender={kalender} zustand={zustand} setze={setze} schmal={klein} darfPlanen={darfPlanen} />
          {schliessen}
        </div>
      </header>

      <div className={klassen('ablauf-tag', [format, klein && 'klein'])} style={stil}>
        <section className="ablauf-tag-karte" aria-labelledby="ablauf-tag-datum">
          {!klein && (
            <div className="ablauf-tag-zeile">
              <span className="ablauf-tag-woche">{woche.length > 0 && t('woche', { nr: kalenderwoche(woche.find((x) => x.tag === tag).datum) })}</span>
              {datum}
              <span className="ablauf-tag-vorbereitung">{vorbereitungKnopf}</span>
            </div>
          )}
          {meldungen && <div className="ablauf-tag-meldungen">{meldungen}</div>}
          {darfPlanen && ohnePlatz(plan).length > 0 && (
            <div className="ablauf-kalender-ohne">
              <p className="ablauf-kalender-ohne-titel">{tKalender('nichtEingeplant')}</p>
              {ohnePlatz(plan).map(({ id, name }) => <Button key={id} onClick={() => setze({ blatt: { ereignis: id } })}>{name || werkzeug.t('ereignis')}</Button>)}
            </div>
          )}
          {nachts.length > 0 && (
            <div className="ablauf-tag-nacht">
              <span className="ablauf-tag-nacht-titel">{t('ueberNacht')}</span>
              <ul className="ablauf-tag-nacht-liste">
                {nachts.map(({ id, eintrag, kuehl, von, bis }) => (
                  <li key={id}>
                    <button
                      type="button"
                      className="ablauf-tag-nacht-pille"
                      style={{ '--farbe': farbeVon(eintrag) }}
                      aria-pressed={zustand.auswahl === eintrag.id}
                      onClick={() => tippe(eintrag)}
                    >
                      {kuehl && <span className="ablauf-tag-nacht-symbol" role="img" aria-label={t('imKuehlschrank')}><KuehlschrankIcon /></span>}
                      <span className="ablauf-tag-nacht-name">{(kuehl && worte.titelVon(eintrag.gericht)) || terminName(eintrag, worte)}</span>
                      <span className="ablauf-tag-nacht-zeit">{tag === 0 ? t('bis', { zeit: zeit(bis) }) : t('ab', { zeit: zeit(von) })}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="ablauf-tag-koepfe">
            {(zuZweit ? [1, 2] : [0]).map((nr) => <span key={nr} className="ablauf-tag-spalte">{nr ? tKalender('person', { nr }) : tKalender('zuTun')}</span>)}
            <span className="ablauf-tag-spalte ablauf-tag-spalte--allein">{tKalender('laeuftAllein')}</span>
          </div>

          <div ref={rolleRef} className="ablauf-tag-rolle">
            {/* Anderer Tag oder Maßstab, neue Fläche: Die Blöcke stehen gleich richtig, statt einzeln dorthin zu wandern */}
            <div
              key={[tag, zustand.mass, ausschnitt.von].join('|')}
              ref={flaecheRef}
              className="ablauf-kalender-tag ablauf-tag-flaeche"
              style={{ '--pro-minute': proMinute, height: oben(ausschnitt.bis) + 24 }}
              onPointerDown={beimDruecken}
              onClick={beimKlicken}
              onContextMenu={(event) => { if (event.nativeEvent.pointerType !== 'mouse') event.preventDefault(); }}
            >
              {vergangen > ausschnitt.von && <span className="ablauf-tag-vergangen" style={{ height: oben(Math.min(vergangen, ausschnitt.bis)) }} />}
              {stunden.map((minuten) => <span key={minuten} className="ablauf-kalender-stunde" style={{ top: oben(minuten) }}>{zeit(minuten)}</span>)}
              {gaenge.map((gang) => (
                <div key={gang.id} className="ablauf-kalender-gang" style={{ '--farbe': farbeVon({ gang: gang.id }), top: oben(gang.beginn), height: oben(gang.tischBis) - oben(gang.beginn) }}>
                  <p className="ablauf-kalender-gang-text">
                    <span className="ablauf-kalender-gang-zeit">{zeit(gang.beginn)}</span>
                    <span className="ablauf-kalender-gang-worte" style={{ top: schildLage(gang, amTag, { oben, hoeheVon }) }}>
                      <strong className="ablauf-kalender-gang-name">{werkzeug.gangName(gang)}</strong> {tKalender('amTischBis', { zeit: zeit(gang.tischBis) })}
                    </span>
                  </p>
                </div>
              ))}
              {mitLinie && (
                <div className="ablauf-tag-jetzt" style={{ top: oben(jetzt) }}><span className="ablauf-tag-jetzt-zeit" aria-label={`${tKalender('jetzt')} ${uhr(jetzt)}`}>{zeit(jetzt)}</span></div>
              )}
              {amTag.length === 0 && <p className="ablauf-tag-leer" style={{ top: oben(tag * TAG + LEER_AB) + SCHILD_PX }}>{t('leer')}</p>}
              {gezogenes && (
                <div
                  className={klassen('ablauf-tag-woher', [!gezogenes.haende && 'balken', gezogenes.beide && 'beide'])}
                  style={{ '--bahn': bahnen.get(gezogenes.id)?.bahn, height: hoeheVon(gezogenes), transform: verschiebung(personen.get(gezogenes.id), oben(gezogenes.ab)) }}
                />
              )}
              {stand.imDom.filter(({ id }) => imBild.has(id)).map((eintrag) => {
                const lage = imBild.get(eintrag.id);
                const bis = eintrag.von + lage.bis - lage.von;
                const { vorheizen } = eintrag;
                const Zeichen = eintrag.haende ? Block : Balken;
                const ab = lage.von - (eintrag.von - eintrag.ab);
                return (
                  <Zeichen
                    key={eintrag.id}
                    eintrag={eintrag}
                    von={lage.von}
                    person={(lage === eintrag ? personen.get(eintrag.id) : lage.person) ?? 0}
                    bahn={bahnen.get(eintrag.id)}
                    dicke={mass.balken}
                    farbe={farbeVon(eintrag)}
                    hoehe={hoeheVon({ ab: eintrag.ab, bis })}
                    heizen={vorheizen ? oben(eintrag.von) - oben(eintrag.ab) : 0}
                    bisher={Math.max(0, oben(vergangen) - oben(ab))}
                    oben={oben(ab)}
                    ebene={10 + eintraege.indexOf(eintrag)}
                    gewaehlt={zustand.auswahl === eintrag.id}
                    verschoben={kalender.bewegt.get(eintrag.id) ?? 0}
                    dehnbar={istDehnbar(eintrag)}
                    zustaende={[
                      lage !== eintrag && 'wartet', gezogen?.id === eintrag.id && (gezogen.amRand ? 'dehnt' : 'zieht'),
                      istVergangen(eintrag) || kalender.fertig.has(eintrag.id) ? 'vorbei' : laeuft(eintrag) && 'laeuft',
                    ]}
                    schilder={eintrag.haende ? null : schilderVon(eintrag)}
                    worte={worte}
                  />
                );
              })}
              {morgen && (
                <button type="button" className="ablauf-tag-weiter-tab" style={{ top: untenFrei }} onClick={(event) => { event.stopPropagation(); setze({ tag: naechsterTag }); }}>
                  <strong className="ablauf-tag-weiter-tag">{worte.tag(naechsterTag)}</strong>
                  <span className="ablauf-tag-weiter-text">{t('naechsterTag', { zeit: zeit(morgen.ab), dauer: worte.dauer(morgen.minuten) })}</span>
                  <ChevronRightIcon size={20} />
                </button>
              )}
              {spanne && gezogenes && spanne.ab > ausschnitt.von && (
                <div className="ablauf-kalender-sperre ablauf-kalender-sperre--oben" style={{ height: oben(spanne.ab - (gezogenes.von - gezogenes.ab)) }}>
                  <p className="ablauf-kalender-sperre-text">{grenzeText(spanne, 'ab', worte)}</p>
                </div>
              )}
              {spanne && gezogenes && spanne.bis + gezogenes.bis - gezogenes.von < ausschnitt.bis && (
                <div className="ablauf-kalender-sperre ablauf-kalender-sperre--unten" style={{ top: oben(spanne.bis + gezogenes.bis - gezogenes.von) }}>
                  <p className="ablauf-kalender-sperre-text">{grenzeText(spanne, 'bis', worte)}</p>
                </div>
              )}
              {gezogen && <span ref={uhrRef} className="ablauf-kalender-uhr" />}
            </div>
          </div>
          <Scrollbalken bereichRef={rolleRef} className="scrollbalken--ablauf" />
        </section>

        <AblaufJetzt
          key={lageJetzt}
          lage={lageJetzt}
          klein={klein}
          plan={plan}
          stand={stand}
          jetzt={jetzt}
          uhrzeit={jetzt === null ? null : zeit(jetzt)}
          heute={heute}
          haken={haken}
          darfHaken={darfPlanen}
          onHaken={raeumeMeldung}
          auswahl={gewaehlt}
          schritte={gewaehlt ? schritteZu(gewaehlt) : []}
          minuten={gewaehlt && istBeweglich(gewaehlt) && kalender.bereit ? kalender.minutenVon(gewaehlt.wen) : null}
          aenderbar={gewaehlt !== null && istAenderbar(gewaehlt)}
          onAendern={() => setze({ blatt: { id: gewaehlt.id } })}
          onZurueck={() => setze({ auswahl: null })}
          zeiten={zeiten}
          einstellungen={klein && (personenWahl || vorbereitungKnopf) ? <div className="ablauf-jetzt-einstellungen">{personenWahl}{vorbereitungKnopf}</div> : null}
          offen={zustand.jetztOffen}
          onOffen={(jetztOffen) => setze({ jetztOffen })}
          onHoehe={lageJetzt === 'neben' ? undefined : setUnten}
          hinweise={hinweise}
          gangFarbe={(gang) => gangFarbe(plan.gaenge.findIndex(({ id }) => id === gang))}
          onAlleSchritte={onAlleSchritte}
          onKochmodus={oeffneKochmodus}
        />
        {fenster}
      </div>
    </>
  );
}
