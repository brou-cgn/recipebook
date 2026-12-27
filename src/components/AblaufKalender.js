import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { AufgabeKnopf } from './AblaufAufgabe';
import { MASSSTAEBE, SCHILD_PX, schildLage, useAblaufAendern, useAblaufStand, verschiebung } from './AblaufSteuerung';
import Button from './Button';
import RowIconButton from './RowIconButton';
import Scrollbalken from './Scrollbalken';
import MinusIcon from './icons/MinusIcon';
import PinIcon from './icons/PinIcon';
import PlusIcon from './icons/PlusIcon';
import SearchIcon from './icons/SearchIcon';
import UndoIcon from './icons/UndoIcon';
import usePrefersReducedMotion from '../hooks/usePrefersReducedMotion';
import { ohnePlatz } from '../utils/ablauf/eigenes';
import { baueSkala, istBeweglich, legeNebeneinander, tageIn } from '../utils/ablauf/kalender';
import { grenzeText, kurzeDauer, terminAnsage, terminDetails, terminName } from '../utils/ablauf/kalenderTexte';
import { naechsterSchritt, tagVon } from '../utils/ablauf/planAnsicht';
import { useTexte } from '../contexts/SpracheContext';
import allgemeinTexte from '../i18n/texte/allgemein';
import kalenderTexte from '../i18n/texte/ablaufKalender';
import './AblaufKalender.css';

/**
 * Ablauf als Kalender (Abendplaner, Tracker docs/vorhaben/abendplaner.md): eine Zeitachse, eine Spalte je Person und eine
 * für alles, was allein läuft. Schritte und eigene Aufgaben lassen sich auf eine andere Uhrzeit ziehen, am unteren Rand länger
 * oder kürzer (useKalenderZiehen), antippen öffnet ein Fenster (AblaufSheets, AblaufAufgabe). Der Planer rechnet jede Änderung nach (useAblaufKalender); die Ansicht
 * zeigt nur, was am Menü steht. Der Vortag steht darüber, die Nacht dazwischen ist zusammengeklappt (baueSkala). Was sich ändern lässt
 * und welche Fenster dazugehören, steht in AblaufSteuerung.js; auf dem Tablet quer steht statt dieser Ansicht AblaufTag.js.
 */

const TAG = 1440;
const STUNDE = 60;
// Maße wie in AblaufKalender.css
const KOPF_PX = 40;
const ZEILE_PX = 16;
const KLEIN_PX = 28; // darunter passt nur eine Zeile
const STRICH_PX = 14; // darunter passt keine

const lageDaneben = (bahn) => (bahn ? { '--bahn': bahn.bahn, '--bahnen': bahn.bahnen, '--breit': bahn.breit } : {});

/** Knöpfe rechts neben der Auswahl der Ansicht. */
export function KalenderWerkzeuge({ kalender, zustand, setze, schmal, darfPlanen }) {
  const t = useTexte(kalenderTexte);
  const tAllgemein = useTexte(allgemeinTexte);
  const { mass } = zustand;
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
      {darfPlanen && <AufgabeKnopf nurSymbol={schmal} onClick={() => setze({ blatt: { neu: true } })} />}
    </div>
  );
}

/**
 * Ein Block im Kalender. `person`: Spalte, in der er steht; `heizen`: so hoch steht darin das Vorheizen; `dehnbar`: Sein Ende
 * lässt sich ziehen; `klassen`: was gerade mit ihm geschieht
 */
function Termin({ eintrag, von, person, bahn, farbe, hoehe, heizen, oben, ebene, verschoben, dehnbar, klassen, worte }) {
  const { t: tPlan, zeit } = worte;
  const { id, art, haende, beide, fest, vorheizen } = eintrag;
  const platz = hoehe - heizen;
  const groesse = [hoehe < STRICH_PX && 'strich', hoehe >= STRICH_PX && platz < KLEIN_PX && 'klein'].filter(Boolean);
  const zeilen = platz < KLEIN_PX ? 1 : Math.floor((platz - 7) / ZEILE_PX);
  const name = terminName(eintrag, worte);
  return (
    <button
      type="button"
      data-id={id}
      aria-label={terminAnsage(eintrag, { von, verschoben }, worte)}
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
      {dehnbar && <span data-griff className="ablauf-termin-griff" />}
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
  const wenigBewegung = usePrefersReducedMotion();
  const stand = useAblaufStand({ plan, jetzt, werkzeug, darfPlanen });
  const { worte, eintraege, schritte, uhrLaeuft, mitVortag, bereich, zuZweit, personen, farbeVon } = stand;
  const { zeit, uhr } = worte;
  const flaecheRef = useRef(null);
  const uhrRef = useRef(null);
  // Gescrollt wird der Bereich darum herum. Ein Ref von dort käme beim ersten Zeichnen zu spät, um gleich richtig zu stehen.
  const rolleRef = useRef(null);
  const findeRolle = useCallback((el) => { rolleRef.current = el?.parentElement ?? null; }, []);

  const bahnen = useMemo(() => legeNebeneinander(eintraege.filter(({ haende }) => !haende)), [eintraege]);

  const proMinute = MASSSTAEBE[zustand.mass];
  const skala = useMemo(() => baueSkala(bereich, eintraege), [bereich, eintraege]);
  const oben = (minuten) => skala.hoehe(minuten) * proMinute;
  const minuteAn = (pixel) => skala.minute(pixel / proMinute);
  /** So hoch steht ein Block da: auch wenige Minuten bleiben lesbar, nur im kleinsten Maßstab wird daraus ein Strich. */
  const hoeheVon = ({ ab, bis }) => Math.max(zustand.mass === 0 ? 6 : 17, oben(bis) - oben(ab) - 2);
  const tage = tageIn(bereich);
  const zeitMitTag = (minuten) => [tagVon(minuten) !== 0 && werkzeug.tagKurz(tagVon(minuten)), zeit(minuten)].filter(Boolean).join(' ');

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

  const { abgelegt, blick, gezogen, beimDruecken, beimKlicken, istDehnbar, fenster } = useAblaufAendern({
    plan,
    stand,
    kalender,
    jetzt,
    darfPlanen,
    darfMerken,
    veraltet,
    zustand,
    setze,
    lage: { rolleRef, flaecheRef, uhrRef, oben, minuteAn, zeitraum: bereich, kopfHoehe: KOPF_PX, zeit: zeitMitTag },
    hilfeMehr: mitVortag && zuerst >= 0 && t('hilfeVortag'),
  });
  useEffect(() => {
    const eintrag = blick && eintraege.find(({ id }) => id === blick.id);
    if (!eintrag) return;
    const rolle = rolleRef.current;
    const y = flaecheRef.current.getBoundingClientRect().top - rolle.getBoundingClientRect().top + oben(eintrag.ab);
    if (y < KOPF_PX || y > rolle.clientHeight * 0.75) stelle(eintrag.ab, rolle.clientHeight / 3, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- einmal je Änderung, der neue Plan ist dann schon gezeichnet
  }, [blick]);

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
          sind die Blöcke Knöpfe, eine Aufgabe legt sie über den Knopf oben an. */}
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
          <div key={gang.id} className="ablauf-kalender-gang" style={{ '--farbe': farbeVon({ gang: gang.id }), top: oben(gang.beginn), height: oben(gang.tischBis) - oben(gang.beginn) }}>
            <p className="ablauf-kalender-gang-text">
              <span className="ablauf-kalender-gang-zeit">{zeit(gang.beginn)}</span>
              <span className="ablauf-kalender-gang-worte" style={{ top: schildLage(gang, eintraege, { oben, hoeheVon }) }}>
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
        {stand.imDom.map((eintrag) => {
          const lage = abgelegt?.id === eintrag.id ? abgelegt : null;
          const von = lage?.von ?? eintrag.von;
          return (
            <Termin
              key={eintrag.id}
              eintrag={eintrag}
              von={von}
              person={lage?.person ?? personen.get(eintrag.id) ?? 0}
              bahn={bahnen.get(eintrag.id)}
              farbe={farbeVon(eintrag)}
              hoehe={hoeheVon({ ab: eintrag.ab, bis: eintrag.von + (lage ? lage.bis - lage.von : eintrag.bis - eintrag.von) })}
              heizen={oben(eintrag.von) - oben(eintrag.ab)}
              oben={oben(von - (eintrag.von - eintrag.ab))}
              ebene={10 + eintraege.indexOf(eintrag)}
              verschoben={kalender.bewegt.get(eintrag.id) ?? 0}
              dehnbar={istDehnbar(eintrag)}
              klassen={[lage && 'wartet', gezogen?.id === eintrag.id && (gezogen.amRand ? 'dehnt' : 'zieht'), uhrLaeuft && eintrag.bis <= jetzt && 'vorbei']}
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
      {fenster}
    </div>
  );
}
