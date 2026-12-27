import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import AblaufJetzt from './AblaufJetzt';
import { KalenderWerkzeuge } from './AblaufKalender';
import { gangFarbe, MASSSTAEBE, SCHILD_PX, schildLage, useAblaufAendern, useAblaufStand, verschiebung } from './AblaufSteuerung';
import AuswahlGruppe from './AuswahlGruppe';
import Button from './Button';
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
 * Ablauf als Kalender auf dem Tablet quer (Abendplaner, Entwurf B „Tagesleiste“, Tracker docs/vorhaben/abendplaner.md): oben die
 * Woche des Essens, darunter ein Tag groß, daneben der Bereich „Jetzt“ (AblaufJetzt.js). Handarbeit steht als Block in der Spalte
 * dessen, der sie macht, alles andere als schmaler Balken mit seinem Namen daneben. Ein Tipp zeigt Einzelheiten im Bereich daneben;
 * ziehen, dehnen, Fenster und Meldungen sind dieselben wie in AblaufKalender.js (AblaufSteuerung.js). Was wo steht, rechnet
 * tagesansicht.js.
 */

const TAG = 1440;
const STUNDE = 60;
// Maße wie in AblaufTag.css
const ZEITSPALTE_PX = 80;
const PERSON_ANTEIL = { eine: 0.58, zwei: 0.32 };
const BAHN_PX = 14;
const BALKEN_PX = 9;
const ZEILE_PX = 18;
const SCHILD_ZEILE_PX = 17;
/** So viel Platz ist zwischen den Balken und ihren Namen, für die Linie dazwischen */
const FADEN_PX = 10;
/** Blöcke, in denen keine Zeile mehr Platz hat */
const STRICH_PX = 14;
/** Etwas mehr, als ein Zeichen im Schnitt breit ist: Reicht der Platz knapp nicht, sind es zwei Zeilen */
const ZEICHEN_PX = 7.2;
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
            {imPlan && nr >= -1 && <span className="ablauf-woche-was">{t(nr === 0 ? 'essen' : 'vortag')}</span>}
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
function Balken({ eintrag, von, bahn, farbe, hoehe, heizen, oben, ebene, gewaehlt, verschoben, dehnbar, zustaende, schilder, worte }) {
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
      {schilder.map(({ teil, name, bis, ab, unten, links, breite, zeilen }) => (
        <span key={teil} className="ablauf-balken-name" style={{ top: unten, left: links, width: breite }}>
          <svg className="ablauf-balken-faden" width={links - BALKEN_PX} height={SCHILD_ZEILE_PX} style={{ left: BALKEN_PX - links }} aria-hidden="true">
            <path d={`M1 ${ab - unten + 1.5}H${links - BALKEN_PX - 9}V8.5H${links - BALKEN_PX - 3}`} />
          </svg>
          <span className="ablauf-balken-schild" style={{ WebkitLineClamp: zeilen }}>
            {teil === 'lauf' && eintrag.fest && <span className="ablauf-balken-nadel"><PinIcon size={11} /></span>}
            <span className="ablauf-balken-was">{name}</span>{bis && ` ${bis.replace(/ /g, '\u00a0')}`}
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
 * @param {React.ReactNode} props.vortagKnopf
 * @param {React.ReactNode} props.meldungen - was vor dem Plan zu sagen ist: rechnet noch, passt nicht mehr
 * @param {React.ReactNode} props.zeiten - Uhrzeiten der Gänge
 * @param {{anzahl: number, inhalt: React.ReactNode}} props.hinweise - zum ganzen Plan
 * @param {function(): void} props.onAlleSchritte - zur Ansicht „Als Nächstes“
 * @param {function(object, object): void} [props.onKochmodus] - siehe AblaufNaechstes; der Stand für den Rückweg ist hier `kalender`
 */
export default function AblaufTag({
  menu, plan, kalender, haken, jetzt, werkzeug, darfPlanen, darfMerken, veraltet, zustand, setze,
  titelId, personenWahl, schliessen, vortagKnopf, meldungen, zeiten, hinweise, onAlleSchritte, onKochmodus = null,
}) {
  const t = useTexte(tagTexte);
  const tKalender = useTexte(kalenderTexte);
  const wenigBewegung = usePrefersReducedMotion();
  const stand = useAblaufStand({ plan, jetzt, werkzeug, darfPlanen });
  const { worte, eintraege, uhrLaeuft, bereich, zuZweit, personen, farbeVon } = stand;
  const { zeit, uhr } = worte;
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
  const anteil = PERSON_ANTEIL[zuZweit ? 'zwei' : 'eine'];
  const spalteAllein = (breite - ZEITSPALTE_PX) * (1 - anteil * (zuZweit ? 2 : 1));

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

  const { abgelegt, blick, gezogen, beimDruecken, beimKlicken, istDehnbar, istAenderbar, schritteZu, fenster } = useAblaufAendern({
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
    onTippen: ({ id }) => setze({ auswahl: zustand.auswahl === id ? null : id }),
  });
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

  // Die Namen neben den Balken: möglichst auf Höhe des Beginns, ohne einander und die Linie der Uhrzeit zu verdecken
  const namen = legeSchilder(allein.flatMap((eintrag) => {
    const { id, art, ab, von, bis, vorheizen, abschnitt, gericht } = eintrag;
    const links = bahnen.get(id).bahnen * BAHN_PX + FADEN_PX;
    const platz = spalteAllein - links - 4;
    const schild = (teil, y, name, ende) => ({
      id, teil, y, links, platz, name, bis: t('bis', { zeit: zeit(ende) }), vorbei: ende <= vergangen,
      zeilen: (name.length + t('bis', { zeit: zeit(ende) }).length + 1) * ZEICHEN_PX > platz ? 2 : 1,
    });
    const name = [terminName(eintrag, worte), art === 'aufwaermen' && worte.titelVon(gericht)].filter(Boolean).join(', ');
    return [vorheizen && schild('heizen', oben(ab), heizText(abschnitt, worte.t), von), schild('lauf', oben(von), name, bis)].filter(Boolean);
  }), { zeile: SCHILD_ZEILE_PX, linie: mitLinie ? oben(jetzt) : null });
  const schilderVon = ({ id, ab }) => {
    const { bahn } = bahnen.get(id);
    return namen.filter((schild) => schild.id === id).map(({ teil, y, oben: top, links, platz, name, bis, zeilen }) => ({
      teil,
      name,
      // Steht der Name in einer Zeile und füllt sie schon, ist er wichtiger als das Ende
      bis: zeilen === 1 && (name.length + bis.length + 1) * ZEICHEN_PX > platz ? null : bis,
      zeilen,
      ab: y - oben(ab),
      unten: top - oben(ab),
      links: links - bahn * BAHN_PX,
      breite: platz,
    }));
  };

  const nachts = ueberNacht(plan, eintraege, tag === 0 ? -1 : tag);
  const naechsterTag = tage.find((nr) => nr > tag && handarbeitAm(eintraege, nr));
  const morgen = naechsterTag !== undefined && handarbeitAm(eintraege, naechsterTag);
  const letzter = Math.max(...amTag.map(({ haende, ab, bis }) => (haende ? bis : ab)), amTag.length > 0 ? -Infinity : tag * TAG + LEER_AB);
  const gezogenes = gezogen && amTag.find(({ id }) => id === gezogen.id);
  const spanne = gezogen?.spanne;
  const gaenge = plan.gaenge.filter(({ beginn }) => plantag(beginn) === tag);
  const stunden = Array.from({ length: (ausschnitt.bis - ausschnitt.von) / STUNDE + 1 }, (_, i) => ausschnitt.von + i * STUNDE)
    // Wo schon eine andere Uhrzeit steht, stünden sonst zwei übereinander
    .filter((minuten) => !gaenge.some(({ beginn }) => Math.abs(oben(minuten) - oben(beginn) - 9) < 18) && !(mitLinie && Math.abs(oben(minuten) - oben(jetzt)) < HALBE_UHR_PX));

  const oeffneKochmodus = onKochmodus && ((schritt) => onKochmodus(schritt, { kalender: { ...zustand, blatt: null } }));

  return (
    <>
      <header className="ablauf-tag-kopf">
        <div className="ablauf-tag-titel">
          <h2 id={titelId} className="ablauf-tag-ueberschrift">{worte.t('titel')}</h2>
          <p className="ablauf-tag-menue">{menu.name}</p>
        </div>
        <Tagesleiste woche={woche} tage={tage} tag={tag} heute={heute} werkzeug={werkzeug} onWaehle={(nr) => setze({ tag: nr })} />
        <div className="ablauf-tag-knoepfe">
          {personenWahl}
          <KalenderWerkzeuge kalender={kalender} zustand={zustand} setze={setze} schmal={false} darfPlanen={darfPlanen} />
          {schliessen}
        </div>
      </header>

      <div className={`ablauf-tag ablauf-tag--${zuZweit ? 'zwei' : 'eine'}`}>
        <section className="ablauf-tag-karte" aria-labelledby="ablauf-tag-datum">
          <div className="ablauf-tag-zeile">
            <span className="ablauf-tag-woche">{woche.length > 0 && t('woche', { nr: kalenderwoche(woche.find((x) => x.tag === tag).datum) })}</span>
            <h3 id="ablauf-tag-datum" className="ablauf-tag-datum">{worte.tagMitJahr(tag)}</h3>
            <span className="ablauf-tag-vortag">{vortagKnopf}</span>
          </div>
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
                      onClick={() => setze({ auswahl: zustand.auswahl === eintrag.id ? null : eintrag.id })}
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
                <button type="button" className="ablauf-tag-weiter-tab" style={{ top: oben(letzter) + 34 }} onClick={(event) => { event.stopPropagation(); setze({ tag: naechsterTag }); }}>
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
          plan={plan}
          stand={stand}
          jetzt={jetzt}
          uhrzeit={jetzt === null ? null : zeit(jetzt)}
          heute={heute}
          haken={haken}
          darfHaken={darfPlanen}
          auswahl={gewaehlt}
          schritte={gewaehlt ? schritteZu(gewaehlt) : []}
          minuten={gewaehlt && istBeweglich(gewaehlt) && kalender.bereit ? kalender.minutenVon(gewaehlt.wen) : null}
          aenderbar={gewaehlt !== null && istAenderbar(gewaehlt)}
          onAendern={() => setze({ blatt: { id: gewaehlt.id } })}
          onZurueck={() => setze({ auswahl: null })}
          zeiten={zeiten}
          hinweise={hinweise}
          gangFarbe={(gang) => gangFarbe(plan.gaenge.findIndex(({ id }) => id === gang))}
          onAlleSchritte={onAlleSchritte}
          onKochmodus={oeffneKochmodus}
        />
      </div>
      {fenster}
    </>
  );
}
