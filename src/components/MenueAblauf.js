import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AblaufKalender, { KALENDER_ANFANG, KalenderWerkzeuge } from './AblaufKalender';
import AblaufSchritt from './AblaufSchritt';
import AuswahlGruppe from './AuswahlGruppe';
import Button from './Button';
import RowIconButton from './RowIconButton';
import VortagSheet from './VortagSheet';
import CloseThinIcon from './icons/CloseThinIcon';
import ChevronRightIcon from './icons/ChevronRightIcon';
import useAblaufKalender from '../hooks/useAblaufKalender';
import useFadeOutClose from '../hooks/useFadeOutClose';
import useModalScrollLock from '../hooks/useModalScrollLock';
import { kurzText, schaetzenFehlertext } from '../utils/ablaufprofil/anzeige';
import { ohnePlatz } from '../utils/ablauf/eigenes';
import { gaengeMitUhrzeit, zeitFuerSektion } from '../utils/ablauf/gangZeiten';
import { minutenAmEssenstag } from '../utils/ablauf/menuePlan';
import { baueBloecke, baueSchritte, ersterHandgriff, naechsterSchritt, tagVon, verteileAufSpalten } from '../utils/ablauf/planAnsicht';
import { blockText, hinweisText, mengenText, schrittText } from '../utils/ablauf/planTexte';
import { vortagVorbei, zeilenVomVortag } from '../utils/ablauf/vortag';
import { abschnittAnzeige } from '../utils/menuSections';
import { formatiereDatum, formatiereDauer, formatiereUhrzeit, formatiereZahl } from '../i18n/format';
import { useRezeptTitel, useSprache, useTexte } from '../contexts/SpracheContext';
import ablaufTexte from '../i18n/texte/ablauf';
import ablaufplanTexte from '../i18n/texte/ablaufplan';
import festtafelTexte from '../i18n/texte/festtafel';
import menueAblaufTexte from '../i18n/texte/menueAblauf';
import './MenueAblauf.css';

/**
 * Ablauf des Abends am Menü (Abendplaner Paket 10 PR 3, Entwurf B „Als Nächstes“, Tracker
 * docs/vorhaben/abendplaner.md), dazu als zweite Ansicht der Kalender (AblaufKalender.js). Gerechnet und gespeichert wird
 * in useMenueAblauf; hier steht nur die Anzeige.
 */

const UHR_TAKT_MS = 30000;
const FEHLER = {
  laden: 'fehlerLaden', speichern: 'fehlerSpeichern', konflikt: 'fehlerKonflikt', vortag: 'fehlerVortag', verlinkt_im_kreis: 'fehlerKreis', kein_gericht: 'fehlerKeinGericht',
};
/** Hier hilft eine andere Einstellung, kein neuer Versuch. */
const GEHT_NICHT_AUF = ['konflikt', 'vortag'];

/** Knopf in der Menüansicht: planen, oder den vorhandenen Plan ansehen. */
export function MenueAblaufKnopf({ ablauf, darfPlanen, onOeffnen }) {
  const t = useTexte(ablaufplanTexte);
  if (!ablauf.plan && !darfPlanen) return null;
  return (
    <>
      <Button onClick={onOeffnen}>{t(ablauf.plan ? 'ansehen' : 'planen')}</Button>
      {ablauf.plan && ablauf.veraltet && <p className="menue-ablauf-knopf-hinweis">{t('passtNicht')}</p>}
    </>
  );
}

function useJetzt(menuDate) {
  const [jetzt, setJetzt] = useState(() => minutenAmEssenstag(menuDate, new Date()));
  useEffect(() => {
    const stelle = () => setJetzt(minutenAmEssenstag(menuDate, new Date()));
    stelle();
    const takt = setInterval(stelle, UHR_TAKT_MS);
    return () => clearInterval(takt);
  }, [menuDate]);
  return jetzt;
}

/** Alles, was aus Zahlen und Kennungen des Plans Wörter macht (planTexte.js). */
function useWerkzeug(menu, recipes, anzahlGaenge) {
  const t = useTexte(ablaufplanTexte);
  const tProfil = useTexte(ablaufTexte);
  const tUhr = useTexte(menueAblaufTexte);
  const tFesttafel = useTexte(festtafelTexte);
  const { sprache, inhalteUebersetzen } = useSprache();
  const zeigeTitel = useRezeptTitel();
  return useMemo(() => {
    const titel = new Map((recipes || []).filter(Boolean).map((rezept) => [rezept.id, rezept]));
    const [jahr, monat, tagImMonat] = (menu.menuDate || '').slice(0, 10).split('-').map(Number);
    const datum = (tag) => new Date(jahr, monat - 1, tagImMonat + tag);
    const ohneDatum = (tag) => {
      if (tag === 0) return t('amTag');
      if (tag > 0) return t('nachMitternacht');
      return tag === -1 ? t('vortag') : t('tageVorher', { anzahl: -tag });
    };
    const uhr = (minuten) => tUhr('uhr', { zeit: formatiereUhrzeit(minuten, sprache) });
    const tagMitDatum = (nr) => (jahr ? formatiereDatum(datum(nr), sprache, { weekday: 'short', day: 'numeric', month: 'short' }) : ohneDatum(nr));
    return {
      t,
      tProfil,
      sprache,
      anzahlGaenge,
      uhr,
      uhrMitTag: (minuten, gewaehlt = 0) => {
        const tag = tagVon(minuten);
        if (tag === 0 && gewaehlt !== 0) return t('zeitAmTag', { zeit: uhr(minuten) });
        if (tag >= 0) return uhr(minuten);
        return tag === -1 ? t('zeitAmVortag', { zeit: uhr(minuten) }) : t('zeitAnTag', { zeit: uhr(minuten), tag: tagMitDatum(tag) });
      },
      zeit: (minuten) => formatiereUhrzeit(minuten, sprache),
      dauer: (minuten) => formatiereDauer(minuten, sprache),
      zahl: (wert) => formatiereZahl(wert, sprache, { maximumFractionDigits: 1 }),
      titelVon: (id) => (titel.has(id) ? zeigeTitel(titel.get(id)) : null),
      kurz: (abschnitt) => kurzText(abschnitt, sprache, inhalteUebersetzen),
      gangName: (gang) => abschnittAnzeige(gang.name, tFesttafel),
      tag: (nr) => (jahr ? formatiereDatum(datum(nr), sprache, { weekday: 'long', day: 'numeric', month: 'long' }) : ohneDatum(nr)),
      tagKurz: (nr) => (jahr ? formatiereDatum(datum(nr), sprache, { weekday: 'short' }) : nr !== 0 && ohneDatum(nr)),
      tagMitDatum,
    };
  }, [menu.menuDate, recipes, anzahlGaenge, t, tProfil, tUhr, tFesttafel, sprache, inhalteUebersetzen, zeigeTitel]);
}

function GangBalken({ gang, werkzeug }) {
  return (
    <div className="ablauf-gang">
      <span className="ablauf-gang-zeit">{werkzeug.zeit(gang.beginn)}</span>
      <div className="ablauf-gang-text">
        <p className="ablauf-gang-name">{werkzeug.gangName(gang)}</p>
        <p className="ablauf-gang-gerichte">{gang.gerichte.map(werkzeug.titelVon).filter(Boolean).join(', ')}</p>
      </div>
    </div>
  );
}

function Block({ block, werkzeug, klappbar, offen, onUmschalten }) {
  const { titel, unterzeile } = blockText(block, werkzeug);
  const inhaltId = `ablauf-${block.id}`;
  const kopf = (
    <>
      <span className="ablauf-block-zeit">
        {klappbar && werkzeug.tagKurz(block.tag) && <span className="ablauf-block-tag">{werkzeug.tagKurz(block.tag)}</span>}
        {werkzeug.zeit(block.von)}
      </span>
      <span className="ablauf-block-text">
        <span className="ablauf-block-titel">{titel}</span>
        {unterzeile && <span className="ablauf-block-unterzeile">{unterzeile}</span>}
      </span>
    </>
  );
  return (
    <section className="ablauf-block">
      <h4 className="ablauf-block-ueberschrift">
        {klappbar ? (
          <button type="button" className="ablauf-block-kopf" aria-expanded={offen} aria-controls={inhaltId} onClick={onUmschalten}>
            {kopf}
            <span className={`ablauf-block-pfeil${offen ? ' ablauf-block-pfeil--offen' : ''}`} aria-hidden="true"><ChevronRightIcon /></span>
          </button>
        ) : <span className="ablauf-block-kopf">{kopf}</span>}
      </h4>
      {(!klappbar || offen) && (
        <ol id={inhaltId} className="ablauf-schritte">
          {block.schritte.map((schritt) => <AblaufSchritt key={schritt.id} schritt={schritt} werkzeug={werkzeug} />)}
        </ol>
      )}
      {block.gaenge.map((gang) => <GangBalken key={gang.id} gang={gang} werkzeug={werkzeug} />)}
    </section>
  );
}

function AlsNaechstes({ naechster, jetzt, werkzeug }) {
  const { laeuft, schritt } = naechster;
  const { t, uhr, tag } = werkzeug;
  const { titel, details, hinweise } = schrittText(schritt, werkzeug);
  const andererTag = jetzt === null ? tagVon(schritt.von) !== 0 : tagVon(schritt.von) !== tagVon(jetzt);
  return (
    <section className="ablauf-naechstes" aria-labelledby="ablauf-naechstes-titel">
      <h3 id="ablauf-naechstes-titel" className="ablauf-naechstes-label">{t(laeuft ? 'jetztDran' : 'alsNaechstes')}</h3>
      {andererTag && <p className="ablauf-naechstes-tag">{tag(tagVon(schritt.von))}</p>}
      <p className="ablauf-naechstes-zeit">
        {uhr(schritt.von)}
        {['arbeit', 'ereignis'].includes(schritt.art) && <span className="ablauf-naechstes-bis">{t('bis', { zeit: uhr(schritt.bis) })}</span>}
      </p>
      <p className="ablauf-naechstes-name">{titel}</p>
      {details.length > 0 && <p className="ablauf-naechstes-details">{details.join(' · ')}</p>}
      {hinweise.map((hinweis) => <p key={hinweis} className="ablauf-schritt-hinweis">{hinweis}</p>)}
    </section>
  );
}

/** Rezepte ohne Ablauf: schätzen lassen oder ohne sie planen. */
function FehlendeAblaeufe({ ablauf, werkzeug }) {
  const { t, tProfil, titelVon } = werkzeug;
  const { offen, schaetzbar } = ablauf;
  return (
    <section className="ablauf-meldung">
      <h3 className="ablauf-meldung-titel">{t('fehltTitel', { anzahl: offen.length })}</h3>
      <p className="ablauf-meldung-text">{t(schaetzbar > 0 ? 'fehltText' : 'fehltAussichtslos')}</p>
      <ul className="ablauf-fehlend">
        {offen.map(({ rezept, grund }) => (
          <li key={rezept.id}>
            {titelVon(rezept.id)}
            {grund && <span className="ablauf-fehlend-grund">{schaetzenFehlertext(grund, tProfil)}</span>}
          </li>
        ))}
      </ul>
      <div className="ablauf-knoepfe">
        {schaetzbar > 0 && <Button variant="primary" onClick={ablauf.schaetzen}>{t('schaetzen', { anzahl: schaetzbar })}</Button>}
        <Button onClick={() => ablauf.planen({ ohneFehlende: true })}>{t('ohnePlanen', { anzahl: offen.length })}</Button>
      </div>
    </section>
  );
}

function arbeitsText({ art, fertig, gesamt }, t) {
  if (art === 'schaetzen') return t('schaetzt', { fertig, gesamt });
  return t(art === 'laden' ? 'laedt' : 'rechnet');
}

const unbestaetigte = (plan) => Object.keys(plan.rezepte).filter((id) => !plan.rezepte[id].bestaetigt);

/** Was man über den ganzen Plan wissen muss, bevor man sich auf ihn verlässt. */
function planHinweise(plan, werkzeug, { imKalender, vortagFertig }) {
  const { t, titelVon, tag, uhr, uhrMitTag, kurz } = werkzeug;
  const fehlend = (plan.ohne || []).map(titelVon).filter(Boolean).join(', ');
  const geschaetzt = unbestaetigte(plan).length;
  const beginn = (ersterHandgriff(plan, vortagFertig ? 0 : undefined) ?? ersterHandgriff(plan)).von;
  const wartend = ohnePlatz(plan).map(({ name }) => name || t('ereignis')).join(', ');
  const geloest = plan.geloest || [];
  const ausPlan = (art) => plan.hinweise.filter((hinweis) => hinweis.art === art).map((hinweis) => hinweisText(hinweis, werkzeug));
  return [
    plan.zuSpaet && t('zuSpaet', { tag: tag(tagVon(beginn)), zeit: uhr(beginn) }),
    vortagFertig && t('vortagGilt'),
    fehlend && t('nichtImPlan', { liste: fehlend }),
    ...ausPlan('vorarbeit_fertig'),
    // Im Kalender stehen sie darüber zum Antippen
    wartend && !imKalender && t('nichtEingeplant', { liste: wartend }),
    geloest.length > 0 && t('geloesteZeiten', { anzahl: geloest.length, liste: geloest.map((x) => t('geloesteZeit', { schritt: kurz(x), zeit: uhrMitTag(x.von) })).join(', ') }),
    mengenText(plan.hinweise, werkzeug),
    geschaetzt > 0 && t('geschaetzt', { anzahl: geschaetzt }),
  ].filter(Boolean);
}

/** Kleingedrucktes unter dem Plan: Stand, Portionen und welche Rezepte nur geschätzt sind. */
function standText(plan, { t, titelVon, zahl, sprache }) {
  const gerichte = [...new Set(plan.gaenge.flatMap((gang) => gang.gerichte))].filter((id) => plan.rezepte[id]);
  const portionen = new Set(gerichte.map((id) => plan.rezepte[id].portionen));
  const stand = t('stand', {
    datum: formatiereDatum(plan.berechnetAm, sprache, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }),
  });
  const fuer = portionen.size === 1
    ? t('fuerPortionen', { anzahl: [...portionen][0] })
    : t('portionenJeGericht', { liste: gerichte.filter(titelVon).map((id) => `${titelVon(id)} ${zahl(plan.rezepte[id].portionen)}`).join(', ') });
  const geschaetzt = unbestaetigte(plan).map(titelVon).filter(Boolean).join(', ');
  return [stand, fuer, geschaetzt && t('unbestaetigt', { liste: geschaetzt })].filter(Boolean).join(' ');
}

function Plan({ plan, jetzt, schmal, werkzeug }) {
  const bloecke = useMemo(() => baueBloecke(plan), [plan]);
  const naechster = useMemo(() => naechsterSchritt(baueSchritte(plan), jetzt), [plan, jetzt]);
  const [umgeschaltet, setUmgeschaltet] = useState({});
  const dran = bloecke.find((block) => block.schritte.some((schritt) => schritt.id === naechster?.schritt.id))?.id;
  const istOffen = (id) => umgeschaltet[id] ?? id === dran;
  /** Was an einem früheren Tag getan wurde, steht heute nicht mehr im Weg. */
  const istVorbei = (block) => naechster !== null && jetzt !== null && block.tag < tagVon(jetzt);
  const spalten = schmal ? [{ art: 'alle', bloecke }] : verteileAufSpalten(bloecke);
  /** Auf dem Tablet der Tag, wo er wechselt. Steht er schon in der Spalte davor, sagt die mittlere, wozu sie führt. */
  const ueberschrift = (block, art) => {
    if (schmal || art === 'danach') return null;
    if (block.tag !== bloecke[bloecke.indexOf(block) - 1]?.tag) return werkzeug.tag(block.tag);
    return art === 'bisErsterGang' ? werkzeug.t(werkzeug.anzahlGaenge === 1 ? 'vorEssen' : 'vorErstemGang') : null;
  };
  const zeigeBlock = (block) => (
    <Block
      key={block.id}
      block={block}
      werkzeug={werkzeug}
      klappbar={schmal || istVorbei(block)}
      offen={istOffen(block.id)}
      onUmschalten={() => setUmgeschaltet((bisher) => ({ ...bisher, [block.id]: !istOffen(block.id) }))}
    />
  );
  return (
    <div className={`ablauf-spalten ablauf-spalten--${spalten.length + (naechster ? 1 : 0)}`}>
      {naechster && <AlsNaechstes naechster={naechster} jetzt={jetzt} werkzeug={werkzeug} />}
      {spalten.map((spalte) => (
        <div key={spalte.art} className="ablauf-spalte">
          {spalte.art === 'danach' && <h3 className="ablauf-spalte-titel">{werkzeug.t('nachErstemGang')}</h3>}
          {spalte.bloecke.map((block) => {
            const titel = ueberschrift(block, spalte.art);
            return (
              <div key={block.id} className="ablauf-karte">
                {titel && <h3 className="ablauf-spalte-titel">{titel}</h3>}
                {zeigeBlock(block)}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/**
 * Ansicht „Ablauf“ über der ganzen App.
 * @param {object} props
 * @param {Object} props.menu
 * @param {Array<Object>} props.recipes
 * @param {object} props.ablauf - useMenueAblauf
 * @param {boolean} props.darfPlanen
 * @param {boolean} props.schmal - Handy: Blöcke zum Aufklappen statt Spalten
 * @param {boolean} props.verdeckt - liegt ein Sheet darüber? Dann schließt Escape nur dieses
 * @param {function(): void} props.onZeiten - öffnet die Uhrzeiten der Gänge
 * @param {function(): void} props.onClose
 */
export default function MenueAblauf({ menu, recipes, ablauf, darfPlanen, schmal, verdeckt = false, onZeiten, onClose }) {
  useModalScrollLock();
  const [closing, schliessen] = useFadeOutClose(onClose);
  const dialogRef = useRef(null);
  const inhaltRef = useRef(null);
  const { plan, veraltet, arbeit, offen, fehler, planen } = ablauf;
  const gaenge = gaengeMitUhrzeit(menu);
  const werkzeug = useWerkzeug(menu, recipes, gaenge.length);
  const { t } = werkzeug;
  const jetzt = useJetzt(menu.menuDate);
  const [ansicht, setAnsicht] = useState('naechstes');
  const imKalender = Boolean(plan) && ansicht === 'kalender';
  const [kalenderZustand, setKalenderZustand] = useState(KALENDER_ANFANG);
  const setzeKalender = useCallback((teile) => setKalenderZustand((bisher) => ({ ...bisher, ...teile })), []);
  const kalender = useAblaufKalender({ menuDate: menu.menuDate, ablauf, darfPlanen: darfPlanen && imKalender });
  const [vortagOffen, setVortagOffen] = useState(false);
  const fensterOffen = verdeckt || kalenderZustand.blatt !== null || vortagOffen;

  useEffect(() => { dialogRef.current?.focus(); }, []);
  useEffect(() => {
    if (fensterOffen) return undefined;
    const beiTaste = (event) => { if (event.key === 'Escape') schliessen(); };
    document.addEventListener('keydown', beiTaste);
    return () => document.removeEventListener('keydown', beiTaste);
  }, [schliessen, fensterOffen]);

  const letzterGang = plan ? Math.max(...plan.gaenge.map((gang) => gang.beginn)) : Infinity;
  const vorbei = vortagVorbei(jetzt !== null && jetzt < letzterGang ? jetzt : null);
  const vortagFertig = vorbei && Boolean(plan) && zeilenVomVortag(plan.zeilen).length > 0;
  // Was am Vortag dran war, ist dann getan: Es zählt, was am Tag selbst zuerst kommt
  const begonnen = plan && jetzt !== null && jetzt > (ersterHandgriff(plan, vorbei ? 0 : undefined)?.von ?? Infinity) && jetzt < letzterGang;
  const hinweise = plan ? planHinweise(plan, werkzeug, { imKalender, vortagFertig: vortagFertig && darfPlanen }) : [];
  const warnung = Boolean(arbeit || offen || fehler || (plan && veraltet));

  /** Was dabei herauskommt, steht oben. */
  const planeVonOben = (optionen) => {
    inhaltRef.current.scrollTop = 0;
    planen(optionen);
  };

  const anzahlVortag = ablauf.vortag?.length ?? 0;
  const vortagKnopf = darfPlanen && (vorbei ? vortagFertig : Boolean(plan) || GEHT_NICHT_AUF.includes(fehler)) && (
    <Button fullWidth={schmal} disabled={Boolean(arbeit)} onClick={() => setVortagOffen(true)}>
      {vorbei ? t('vortagErledigt') : anzahlVortag > 0 ? t('vortagAnzahl', { anzahl: anzahlVortag }) : t('vortagKnopf')}
    </Button>
  );

  // Auf dem Handy scrollen Uhrzeiten und Schalter mit, sonst bliebe für den Ablauf kaum Platz
  const einstellungen = (
    <>
      <ul className="menue-ablauf-zeiten" aria-label={t('zeitenJeGang')}>
        {gaenge.map(({ sektionName }) => {
          const name = werkzeug.gangName({ name: sektionName });
          const beginn = zeitFuerSektion(menu, sektionName);
          const kachel = (
            <>
              <span className="menue-ablauf-zeit-uhr">{beginn === null ? '–' : werkzeug.zeit(beginn)}</span>
              <span className="menue-ablauf-zeit-name">{name}</span>
            </>
          );
          return (
            <li key={sektionName}>
              {darfPlanen
                ? <button type="button" className="menue-ablauf-zeit" onClick={onZeiten}>{kachel}</button>
                : <span className="menue-ablauf-zeit">{kachel}</span>}
            </li>
          );
        })}
      </ul>
      {darfPlanen && (plan || GEHT_NICHT_AUF.includes(fehler)) && (
        <div className="menue-ablauf-personen">
          <AuswahlGruppe
            aria-label={t('personen')}
            optionen={[{ wert: 1, label: t('allein') }, { wert: 2, label: t('zuZweit') }]}
            wert={ablauf.personen}
            disabled={Boolean(arbeit)}
            onWaehlen={(personen) => { if (personen !== ablauf.personen) planen({ personen, wieBisher: true }); }}
          />
        </div>
      )}
    </>
  );

  return (
    <div
      ref={dialogRef}
      className={`menue-ablauf${closing ? ' menue-ablauf--closing' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="menue-ablauf-titel"
      tabIndex={-1}
    >
      <header className="menue-ablauf-kopf">
        <div className="menue-ablauf-kopf-text">
          <h2 id="menue-ablauf-titel" className="menue-ablauf-titel">{t('titel')}</h2>
          {menu.menuDate && <p className="menue-ablauf-datum">{werkzeug.tag(0)}</p>}
        </div>
        <RowIconButton label={t('schliessen')} className="menue-ablauf-schliessen" onClick={schliessen}><CloseThinIcon /></RowIconButton>
        {!schmal && einstellungen}
      </header>

      {plan && (
        <div className="menue-ablauf-ansicht">
          <div className="menue-ablauf-ansicht-wahl">
            <AuswahlGruppe
              gleitend
              aria-label={t('ansicht')}
              optionen={[{ wert: 'naechstes', label: t('alsNaechstes') }, { wert: 'kalender', label: t('kalender') }]}
              wert={ansicht}
              onWaehlen={setAnsicht}
            />
          </div>
          {((!schmal && vortagKnopf) || imKalender) && (
            <div className="menue-ablauf-ansicht-rechts">
              {!schmal && vortagKnopf}
              {imKalender && <KalenderWerkzeuge kalender={kalender} zustand={kalenderZustand} setze={setzeKalender} schmal={schmal} darfPlanen={darfPlanen} />}
            </div>
          )}
        </div>
      )}

      {/* Eigener Bereich je Ansicht: Jede beginnt oben, der Kalender scrollt selbst zum nächsten Schritt */}
      <div key={imKalender ? 'kalender' : 'naechstes'} ref={inhaltRef} className={`menue-ablauf-inhalt${imKalender ? ' menue-ablauf-inhalt--kalender' : ''}`}>
        {schmal && einstellungen}
        {schmal && vortagKnopf && <div className="menue-ablauf-vortag">{vortagKnopf}</div>}
        {arbeit && <p className="ablauf-status" role="status">{arbeitsText(arbeit, t)}</p>}
        {!arbeit && fehler && (
          <p className="ablauf-fehler" role="alert">
            {t(FEHLER[fehler] || 'fehlerAllgemein')}
            {plan && fehler !== 'speichern' && ` ${t('bisherigerPlan')}`}
          </p>
        )}
        {!schmal && !plan && vortagKnopf && !arbeit && <div className="ablauf-knoepfe">{vortagKnopf}</div>}
        {!arbeit && offen && <FehlendeAblaeufe ablauf={ablauf} werkzeug={werkzeug} />}
        {!arbeit && !offen && fehler && ![...GEHT_NICHT_AUF, 'speichern'].includes(fehler) && (
          <div className="ablauf-knoepfe"><Button onClick={() => planen()}>{t('neuBerechnen')}</Button></div>
        )}
        {!arbeit && !offen && !fehler && plan && veraltet && (
          <section className="ablauf-meldung">
            <h3 className="ablauf-meldung-titel">{t('veraltetTitel')}</h3>
            <p className="ablauf-meldung-text">{t('veraltetText')}</p>
            {darfPlanen && <div className="ablauf-knoepfe"><Button variant="primary" onClick={() => planen()}>{t('neuBerechnen')}</Button></div>}
          </section>
        )}
        {plan && (
          <>
            {hinweise.length > 0 && (
              <ul className="ablauf-hinweise">
                {hinweise.map((hinweis) => <li key={hinweis}>{hinweis}</li>)}
              </ul>
            )}
            {imKalender ? (
              <AblaufKalender
                plan={plan}
                kalender={kalender}
                jetzt={jetzt}
                schmal={schmal}
                werkzeug={werkzeug}
                darfPlanen={darfPlanen}
                veraltet={veraltet === true}
                obenBleiben={warnung || plan.zuSpaet || ohnePlatz(plan).length > 0}
                zustand={kalenderZustand}
                setze={setzeKalender}
              />
            ) : <Plan plan={plan} jetzt={jetzt} schmal={schmal} werkzeug={werkzeug} />}
            {darfPlanen && begonnen && !veraltet && !plan.zuSpaet && !arbeit && (
              <Button variant="ghost" onClick={() => planeVonOben({ vonVorn: true })}>{t('abJetzt')}</Button>
            )}
            {imKalender && kalender.bereit && !begonnen && plan.fest?.length > 0 && (
              <Button variant="ghost" loading={kalender.rechnet} onClick={kalender.loeseAlle}>{t('alleLoesen')}</Button>
            )}
            <p className="ablauf-stand">
              {standText(plan, werkzeug)}
              {!darfPlanen && plan.personen === 2 && ` ${t('fuerZwei')}.`}
            </p>
          </>
        )}
      </div>
      {vortagOffen && (
        <VortagSheet
          plan={plan}
          vortag={ablauf.vortag ?? []}
          vorbei={vorbei}
          laden={ablauf.ladeVortagAuswahl}
          werkzeug={werkzeug}
          onUebernehmen={(auswahl) => planeVonOben({ ...auswahl, wieBisher: true })}
          onClose={() => setVortagOffen(false)}
        />
      )}
    </div>
  );
}
