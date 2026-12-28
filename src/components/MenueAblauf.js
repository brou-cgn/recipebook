import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AufgabeKnopf } from './AblaufAufgabe';
import AblaufKalender, { KalenderWerkzeuge } from './AblaufKalender';
import AblaufNaechstes from './AblaufNaechstes';
import { gangFarbe, KALENDER_ANFANG } from './AblaufSteuerung';
import AblaufTag from './AblaufTag';
import AuswahlGruppe from './AuswahlGruppe';
import Button from './Button';
import MenueKopfKnopf from './MenueKopfKnopf';
import RowIconButton from './RowIconButton';
import UndoSnackbar from './UndoSnackbar';
import VorbereitungSheet from './VorbereitungSheet';
import CloseThinIcon from './icons/CloseThinIcon';
import useAblaufHaken from '../hooks/useAblaufHaken';
import useAblaufKalender from '../hooks/useAblaufKalender';
import useFadeOutClose from '../hooks/useFadeOutClose';
import useMiseZeilen from '../hooks/useMiseZeilen';
import useModalScrollLock from '../hooks/useModalScrollLock';
import { useAblaufFormat } from '../hooks/useTabletOrientation';
import { ergebnisText, kurzText, schaetzenFehlertext } from '../utils/ablaufprofil/anzeige';
import { ohnePlatz, zeileVonEreignis } from '../utils/ablauf/eigenes';
import { gaengeMitUhrzeit, zeitFuerSektion } from '../utils/ablauf/gangZeiten';
import { minutenAmEssenstag, nachAelterenRegeln } from '../utils/ablauf/menuePlan';
import { bereitZurMise } from '../utils/ablauf/miseListe';
import { baueSchritte, ersterHandgriff, ohneHakenDavor, tagVon } from '../utils/ablauf/planAnsicht';
import { hinweisText, mengenText } from '../utils/ablauf/planTexte';
import { planbarAb, tageUebrig, zeilenVergangenerTage } from '../utils/ablauf/vortag';
import { abschnittAnzeige } from '../utils/menuSections';
import { formatiereDatum, formatiereDauer, formatiereUhrzeit, formatiereZahl } from '../i18n/format';
import { useRezeptTitel, useSprache, useTexte } from '../contexts/SpracheContext';
import ablaufTexte from '../i18n/texte/ablauf';
import ablaufplanTexte from '../i18n/texte/ablaufplan';
import festtafelTexte from '../i18n/texte/festtafel';
import miseTexte from '../i18n/texte/ablaufMise';
import menueAblaufTexte from '../i18n/texte/menueAblauf';
import './MenueAblauf.css';

/**
 * Ablauf des Abends am Menü (Abendplaner Paket 10, Tracker docs/vorhaben/abendplaner.md) mit zwei Ansichten: „Als Nächstes“
 * (AblaufNaechstes.js) und Kalender (AblaufKalender.js, auf Tablet und Handy AblaufTag.js mit eigenem Kopf). Gerechnet und gespeichert
 * wird in useMenueAblauf, abgehakt in useAblaufHaken; hier steht nur die Anzeige.
 */

const MINUTE_MS = 60000;
const UHR_TAKT_MS = 30000;
const FEHLER = {
  laden: 'fehlerLaden', speichern: 'fehlerSpeichern', konflikt: 'fehlerKonflikt', vortag: 'fehlerVortag', verlinkt_im_kreis: 'fehlerKreis', kein_gericht: 'fehlerKeinGericht',
};
/** Hier hilft eine andere Einstellung, kein neuer Versuch. */
const GEHT_NICHT_AUF = ['konflikt', 'vortag'];

/** Knopf in der Kopfleiste der Menüansicht: planen, oder den vorhandenen Plan ansehen. `icon`: Button-Icon `menueAblauf`. */
export function MenueAblaufKnopf({ ablauf, darfPlanen, icon, onOeffnen }) {
  const t = useTexte(ablaufplanTexte);
  if (!ablauf.plan && !darfPlanen) return null;
  return <MenueKopfKnopf name={t(ablauf.plan ? 'ansehen' : 'planen')} icon={icon} onClick={onOeffnen} />;
}

/** Satz unter dem Kopf des Menüs, wenn der Plan nicht mehr zu ihm passt. */
export function MenueAblaufHinweis({ ablauf }) {
  const t = useTexte(ablaufplanTexte);
  return ablauf.plan && ablauf.veraltet ? <p className="menue-ablauf-passt-nicht">{t('passtNicht')}</p> : null;
}

function useJetzt(menuDate) {
  const [jetzt, setJetzt] = useState(() => minutenAmEssenstag(menuDate, new Date()));
  useEffect(() => {
    let takt;
    const stelle = () => {
      setJetzt(minutenAmEssenstag(menuDate, new Date()));
      // Zur vollen Minute, sonst ginge die große Uhr auf dem Tablet bis zu einer halben nach
      takt = setTimeout(stelle, Math.min(UHR_TAKT_MS, Math.max(MINUTE_MS - (Date.now() % MINUTE_MS), 250)));
    };
    stelle();
    return () => clearTimeout(takt);
  }, [menuDate]);
  return jetzt;
}

/** Alles, was aus Zahlen und Kennungen des Plans Wörter macht (planTexte.js). `mise`: siehe AblaufMiseListe */
function useWerkzeug(menu, recipes, plan, anzahlGaenge, { rezepte, ...mise }) {
  const t = useTexte(ablaufplanTexte);
  const tProfil = useTexte(ablaufTexte);
  const tUhr = useTexte(menueAblaufTexte);
  const tFesttafel = useTexte(festtafelTexte);
  const { sprache, inhalteUebersetzen } = useSprache();
  const zeigeTitel = useRezeptTitel();
  const worte = useMemo(() => {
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
    const titelVon = (id) => (titel.has(id) ? zeigeTitel(titel.get(id)) : null);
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
      titelVon,
      kurz: (abschnitt) => kurzText(abschnitt, sprache, inhalteUebersetzen),
      ergebnis: (abschnitt, gericht) => ergebnisText(abschnitt, sprache, inhalteUebersetzen, titelVon(gericht)),
      gangName: (gang) => abschnittAnzeige(gang.name, tFesttafel),
      tag: (nr) => (jahr ? formatiereDatum(datum(nr), sprache, { weekday: 'long', day: 'numeric', month: 'long' }) : ohneDatum(nr)),
      tagMitJahr: (nr) => (jahr ? [{ weekday: 'long' }, { day: 'numeric', month: 'short', year: 'numeric' }].map((teile) => formatiereDatum(datum(nr), sprache, teile)).join(' – ') : ohneDatum(nr)),
      tagKurz: (nr) => (jahr ? formatiereDatum(datum(nr), sprache, { weekday: 'short' }) : nr !== 0 && ohneDatum(nr)),
      tagMitDatum,
    };
  }, [menu.menuDate, recipes, anzahlGaenge, t, tProfil, tUhr, tFesttafel, sprache, inhalteUebersetzen, zeigeTitel]);
  const bereit = useCallback((ereignis) => bereitZurMise(plan, rezepte, ereignis), [plan, rezepte]);
  return { ...worte, bereitZurMise: bereit, mise };
}

/** Meldung zu einer Zeile der Mise en Place. Steht über allem, weil die Zeile auch in einem Fenster stehen kann */
function MiseMeldung({ meldung }) {
  const t = useTexte(miseTexte);
  const tPlan = useTexte(ablaufplanTexte);
  if (!meldung) return null;
  return (
    <div className="ablauf-mise-meldung">
      {meldung.fehler
        ? <UndoSnackbar mehrzeilig message={t('fehler')} actionLabel={tPlan('nochEinmal')} onUndo={meldung.nochEinmal} />
        : <UndoSnackbar key={meldung.id} mehrzeilig message={meldung.text} onUndo={meldung.zurueck} />}
    </div>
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

/**
 * Was man über den ganzen Plan wissen muss, bevor man sich auf ihn verlässt. `ab`: planbarAb; `davor`: War an Tagen, die schon vorbei sind,
 * etwas dran, dann { ohneHaken, knopf }: ohneHakenDavor, und wie der Knopf heißt, unter dem sich etwas nachtragen lässt
 */
function planHinweise(plan, werkzeug, { imKalender, ab, davor }) {
  const { t, titelVon, tag, uhr, uhrMitTag, dauer, kurz } = werkzeug;
  const fehlend = (plan.ohne || []).map(titelVon).filter(Boolean).join(', ');
  const geschaetzt = unbestaetigte(plan).length;
  const beginn = (ersterHandgriff(plan, ab) ?? ersterHandgriff(plan)).von;
  const wartend = ohnePlatz(plan).map(({ name }) => name || t('ereignis')).join(', ');
  const geloest = (plan.geloest || []).filter(({ von }) => von !== undefined);
  const geloesteDauern = (plan.geloest || []).filter(({ minuten }) => minuten !== undefined);
  // Was dabei keinen Platz mehr hat, steht schon in `wartend`
  const ohneBezug = (plan.ereignisse || []).filter(({ id, von }) => von !== null && zeileVonEreignis(plan, id) && (plan.geloest || []).some(({ ereignis }) => ereignis === id));
  const mitDauer = (liste) => ({ anzahl: liste.length, liste: liste.map((x) => t('eigeneDauer', { schritt: kurz(x), dauer: dauer(x.minuten) })).join(', ') });
  const eigene = (plan.dauern || []).flatMap(({ gericht, abschnitt, minuten }) => {
    const schritt = plan.rezepte[gericht]?.abschnitte?.[abschnitt];
    return schritt ? [{ ...schritt, minuten }] : [];
  });
  const ausPlan = (art) => plan.hinweise.filter((hinweis) => hinweis.art === art).map((hinweis) => hinweisText(hinweis, werkzeug));
  return [
    plan.zuSpaet && t('zuSpaet', { tag: tag(tagVon(beginn)), zeit: uhr(beginn) }),
    davor && (davor.ohneHaken === null ? t('vorbereitungGilt', davor) : davor.ohneHaken > 0 && t('vorbereitungNichtAbgehakt', { anzahl: davor.ohneHaken, knopf: davor.knopf })),
    plan.wenigerVorher && t('vorbereitungWeniger'),
    fehlend && t('nichtImPlan', { liste: fehlend }),
    ...ausPlan('vorarbeit_fertig'),
    // Im Kalender stehen sie darüber zum Antippen
    wartend && !imKalender && t('nichtEingeplant', { liste: wartend }),
    geloest.length > 0 && t('geloesteZeiten', { anzahl: geloest.length, liste: geloest.map((x) => t('geloesteZeit', { schritt: kurz(x), zeit: uhrMitTag(x.von) })).join(', ') }),
    ohneBezug.length > 0 && t('geloesteBezuege', {
      anzahl: ohneBezug.length, liste: ohneBezug.map(({ name, von }) => t('geloesteZeit', { schritt: name || t('ereignis'), zeit: uhrMitTag(von) })).join(', '),
    }),
    geloesteDauern.length > 0 && t('geloesteDauern', mitDauer(geloesteDauern)),
    eigene.length > 0 && t('eigeneDauern', mitDauer(eigene)),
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

/**
 * Ansicht „Ablauf“ über der ganzen App.
 * @param {object} props
 * @param {Object} props.menu
 * @param {Array<Object>} props.recipes
 * @param {object} props.ablauf - useMenueAblauf
 * @param {object} [props.ablaufHaken] - `menus/{id}.ablaufHaken`, laufender Stand
 * @param {boolean} props.darfPlanen
 * @param {function(string): boolean} [props.darfMerken] - darf dieser Mensch Dauern und die Zeilen der Mise en Place in diesem Rezept
 *   festhalten? Nur Autor und Admin
 * @param {string} [props.swipeIcon] - eingerichtetes Symbol fürs Löschen mit dem Finger
 * @param {boolean} props.schmal - Handy: Blöcke zum Aufklappen statt Spalten
 * @param {boolean} props.verdeckt - liegt ein Sheet darüber? Dann schließt Escape nur dieses
 * @param {object|null} [props.stand] - zurück aus dem Kochmodus: wie „Als Nächstes“ davor stand (AblaufNaechstes), oder als `kalender`,
 *   wie die Tagesansicht stand (AblaufTag)
 * @param {function(): void} props.onZeiten - öffnet die Uhrzeiten der Gänge
 * @param {function(object, object): void} [props.onKochmodus] - siehe AblaufNaechstes; fehlt, wo es keinen Kochmodus gibt
 * @param {function(): void} props.onClose
 */
export default function MenueAblauf({ menu, recipes, ablauf, ablaufHaken, darfPlanen, darfMerken = () => false, swipeIcon, schmal, verdeckt = false, stand = null, onZeiten, onKochmodus = null, onClose }) {
  useModalScrollLock();
  const [closing, schliessen] = useFadeOutClose(onClose);
  const dialogRef = useRef(null);
  const inhaltRef = useRef(null);
  const { plan, veraltet, arbeit, offen, fehler, planen } = ablauf;
  const gaenge = gaengeMitUhrzeit(menu);
  const { meldung: miseMeldung, ...miseZeilen } = useMiseZeilen({ menuId: menu.id, menuDate: menu.menuDate, ablaufHaken, recipes });
  const werkzeug = useWerkzeug(menu, recipes, plan, gaenge.length, { ...miseZeilen, darfHaken: darfPlanen, darfAendern: darfMerken, swipeIcon });
  const { t } = werkzeug;
  const jetzt = useJetzt(menu.menuDate);
  const [ansicht, setAnsicht] = useState(stand?.kalender ? 'kalender' : 'naechstes');
  const imKalender = Boolean(plan) && ansicht === 'kalender';
  const format = useAblaufFormat();
  const inTagesansicht = format !== null && imKalender;
  const amTablet = inTagesansicht && ['quer', 'hoch'].includes(format);
  const [kalenderZustand, setKalenderZustand] = useState(() => ({ ...KALENDER_ANFANG, ...stand?.kalender }));
  const setzeKalender = useCallback((teile) => setKalenderZustand((bisher) => ({ ...bisher, ...teile })), []);
  const haken = useAblaufHaken({ menuId: menu.id, menuDate: menu.menuDate, gespeichert: ablaufHaken });
  const kalender = useAblaufKalender({ menuDate: menu.menuDate, ablauf, darfPlanen, erledigt: haken.erledigt });
  const [vorbereitungOffen, setVorbereitungOffen] = useState(false);
  const fensterOffen = verdeckt || kalenderZustand.blatt !== null || vorbereitungOffen;
  const etwasOffen = inTagesansicht && (kalenderZustand.auswahl !== null || kalenderZustand.jetztOffen);

  useEffect(() => { dialogRef.current?.focus({ preventScroll: true }); }, []);
  // Zurück aus dem Kochmodus: Die Zeile mit dem angetippten Topf steht wieder da, wo sie stand, und ganz im Bild, auch wenn jemand das
  // Gerät gedreht hat. Ob der Plan noch passt, klärt sich erst danach, und die Meldung dazu schiebt alles nach unten: dann noch einmal,
  // außer jemand hat inzwischen selbst gescrollt
  const rueckwegRef = useRef(stand?.kalender ? null : stand);
  useLayoutEffect(() => {
    const ziel = rueckwegRef.current;
    const rolle = inhaltRef.current;
    if (!ziel || (ziel.gesetzt ?? rolle.scrollTop) !== rolle.scrollTop) return;
    const zeile = [...rolle.querySelectorAll('.ablauf-spalte [data-kennung]')].find(({ dataset }) => dataset.kennung === ziel.kennung);
    if (zeile) {
      const { top, height } = zeile.getBoundingClientRect();
      const rahmen = rolle.getBoundingClientRect();
      rolle.scrollTop += top - Math.max(rahmen.top, Math.min(ziel.oben, rahmen.bottom - height));
    } else rolle.scrollTop = ziel.scrollTop;
    rueckwegRef.current = veraltet === null ? { ...ziel, gesetzt: rolle.scrollTop } : null;
  }, [veraltet]);
  useEffect(() => {
    if (fensterOffen) return undefined;
    // Auch ein Fenster zur Dauer (AblaufDauer.js) schließt sich mit Escape zuerst selbst
    const beiTaste = (event) => {
      if (event.key !== 'Escape' || dialogRef.current.querySelector('[role="dialog"]')) return;
      if (etwasOffen) setzeKalender({ auswahl: null, jetztOffen: false });
      else schliessen();
    };
    document.addEventListener('keydown', beiTaste);
    return () => document.removeEventListener('keydown', beiTaste);
  }, [schliessen, fensterOffen, etwasOffen, setzeKalender]);

  const letzterGang = plan ? Math.max(...plan.gaenge.map((gang) => gang.beginn)) : Infinity;
  /** Die Uhr, solange der Abend nicht vorbei ist */
  const uhrzeit = jetzt !== null && jetzt < letzterGang ? jetzt : null;
  // Was an den Tagen davor dran war, ist getan: Es zählt, was danach zuerst kommt
  const ab = planbarAb(uhrzeit);
  const davorFertig = Boolean(plan) && zeilenVergangenerTage(plan.zeilen, uhrzeit).length > 0;
  const begonnen = plan && uhrzeit !== null && uhrzeit > (ersterHandgriff(plan, ab)?.von ?? Infinity);
  const schritte = useMemo(() => (plan ? baueSchritte(plan) : []), [plan]);
  const heuteAbgehakt = jetzt !== null && schritte.some(({ kennung, von }) => haken.erledigt.has(kennung) && tagVon(von) === tagVon(jetzt));
  const tageNoch = Math.min(ablauf.vorbereitung.tage, tageUebrig(Infinity, uhrzeit));
  const vorbereitungName = ab >= 0 ? t('vorbereitungErledigt') : tageNoch > 0 ? t('vorbereitungTage', { anzahl: tageNoch }) : t('vorbereitungKnopf');
  const davor = davorFertig && darfPlanen ? { ohneHaken: ohneHakenDavor(schritte, haken.erledigt, ab), knopf: vorbereitungName } : null;
  const hinweise = plan ? planHinweise(plan, werkzeug, { imKalender, ab, davor }) : [];
  // Ein Angebot, kein Fehler: Wer schon kocht, soll dafür nicht alles umwerfen
  const aeltereRegeln = darfPlanen && Boolean(plan) && !veraltet && !plan.zuSpaet && !begonnen && nachAelterenRegeln(plan);
  const warnung = Boolean(arbeit || offen || fehler || (plan && veraltet) || aeltereRegeln);

  /** Was dabei herauskommt, steht oben. */
  const planeVonOben = (optionen) => {
    if (inhaltRef.current) inhaltRef.current.scrollTop = 0; // die Tagesansicht zeigt es von selbst
    planen(optionen);
  };

  const vorbereitungKnopf = darfPlanen && (ab >= 0 ? davorFertig : Boolean(plan) || GEHT_NICHT_AUF.includes(fehler)) && (
    <Button variant={amTablet ? 'ghost' : 'secondary'} fullWidth={inTagesansicht ? !amTablet : schmal} disabled={Boolean(arbeit)} onClick={() => setVorbereitungOffen(true)}>
      {vorbereitungName}
    </Button>
  );

  const zeiten = (
    <ul className="menue-ablauf-zeiten" aria-label={t('zeitenJeGang')}>
      {gaenge.map(({ sektionName }, i) => {
        const name = werkzeug.gangName({ name: sektionName });
        const beginn = zeitFuerSektion(menu, sektionName);
        const kachel = (
          <>
            <span className="menue-ablauf-zeit-uhr">{beginn === null ? '–' : werkzeug.zeit(beginn)}</span>
            <span className="menue-ablauf-zeit-name">{name}</span>
          </>
        );
        return (
          <li key={sektionName} style={{ '--farbe': gangFarbe(i) }}>
            {darfPlanen
              ? <button type="button" className="menue-ablauf-zeit" onClick={onZeiten}>{kachel}</button>
              : <span className="menue-ablauf-zeit">{kachel}</span>}
          </li>
        );
      })}
    </ul>
  );
  const personenWahl = darfPlanen && (plan || GEHT_NICHT_AUF.includes(fehler)) && (
    <div className="menue-ablauf-personen">
      <AuswahlGruppe
        aria-label={t('personen')}
        optionen={[{ wert: 1, label: t('allein') }, { wert: 2, label: t('zuZweit') }]}
        wert={ablauf.personen}
        disabled={Boolean(arbeit)}
        onWaehlen={(personen) => { if (personen !== ablauf.personen) planen({ personen, wieBisher: true }); }}
      />
    </div>
  );
  // Auf dem Handy scrollen Uhrzeiten und Schalter mit, sonst bliebe für den Ablauf kaum Platz
  const einstellungen = <>{zeiten}{personenWahl}</>;
  const schliessenKnopf = <RowIconButton label={t('schliessen')} className="menue-ablauf-schliessen" onClick={schliessen}><CloseThinIcon /></RowIconButton>;

  const passtNicht = !arbeit && !offen && !fehler && Boolean(plan) && (veraltet || aeltereRegeln);
  const mitMeldung = Boolean(arbeit || fehler || offen || passtNicht);
  /** Was vor dem Plan zu sagen ist, bevor sich jemand auf ihn verlässt */
  const meldungen = (
    <>
      {arbeit && <p className="ablauf-status" role="status">{arbeitsText(arbeit, t)}</p>}
      {!arbeit && fehler && (
        <p className="ablauf-fehler" role="alert">
          {t(FEHLER[fehler] || 'fehlerAllgemein')}
          {fehler === 'vortag' && davor && ` ${t('vorbereitungNeu', davor)}`}
          {plan && fehler !== 'speichern' && ` ${t('bisherigerPlan')}`}
        </p>
      )}
      {!schmal && !plan && vorbereitungKnopf && !arbeit && <div className="ablauf-knoepfe">{vorbereitungKnopf}</div>}
      {!arbeit && offen && <FehlendeAblaeufe ablauf={ablauf} werkzeug={werkzeug} />}
      {!arbeit && !offen && fehler && ![...GEHT_NICHT_AUF, 'speichern'].includes(fehler) && (
        <div className="ablauf-knoepfe"><Button onClick={() => planen()}>{t('neuBerechnen')}</Button></div>
      )}
      {passtNicht && (
        <section className="ablauf-meldung">
          <h3 className="ablauf-meldung-titel">{t(veraltet ? 'veraltetTitel' : 'aeltereRegelnTitel')}</h3>
          <p className="ablauf-meldung-text">
            {t(veraltet ? 'veraltetText' : 'aeltereRegelnText')}
            {/* Was an den Tagen davor dran war, bleibt beim Rechnen stehen, was am Tag des Essens getan ist, noch nicht */}
            {darfPlanen && heuteAbgehakt && jetzt >= 0 && ` ${t('veraltetErledigt')}`}
          </p>
          {darfPlanen && <div className="ablauf-knoepfe"><Button variant="primary" onClick={() => planen()}>{t('neuBerechnen')}</Button></div>}
        </section>
      )}
    </>
  );
  const hinweisListe = hinweise.length > 0 && <ul className="ablauf-hinweise">{hinweise.map((hinweis) => <li key={hinweis}>{hinweis}</li>)}</ul>;
  /** Unter dem Plan: noch einmal anders rechnen, Stand und Portionen */
  const fuss = plan && (
    <>
      {darfPlanen && begonnen && !heuteAbgehakt && !veraltet && !plan.zuSpaet && !arbeit && (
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
  );

  return (
    <div
      ref={dialogRef}
      className={`menue-ablauf${stand ? ' menue-ablauf--zurueck' : ''}${closing ? ' menue-ablauf--closing' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="menue-ablauf-titel"
      tabIndex={-1}
    >
      {inTagesansicht ? (
        <AblaufTag
          format={format}
          menu={menu}
          plan={plan}
          kalender={kalender}
          haken={haken}
          jetzt={jetzt}
          werkzeug={werkzeug}
          darfPlanen={darfPlanen}
          darfMerken={darfMerken}
          veraltet={veraltet === true}
          zustand={kalenderZustand}
          setze={setzeKalender}
          titelId="menue-ablauf-titel"
          personenWahl={personenWahl}
          schliessen={schliessenKnopf}
          vorbereitungKnopf={vorbereitungKnopf}
          meldungen={(mitMeldung || plan.zuSpaet) && <>{meldungen}{plan.zuSpaet && <p className="ablauf-status">{hinweise[0]}</p>}</>}
          zeiten={zeiten}
          hinweise={{ anzahl: hinweise.length, inhalt: <>{hinweisListe}{fuss}</> }}
          onAlleSchritte={() => setAnsicht('naechstes')}
          onKochmodus={onKochmodus}
        />
      ) : (
        <>
          <header className="menue-ablauf-kopf">
            <div className="menue-ablauf-kopf-text">
              <h2 id="menue-ablauf-titel" className="menue-ablauf-titel">{t('titel')}</h2>
              {menu.menuDate && <p className="menue-ablauf-datum">{werkzeug.tag(0)}</p>}
            </div>
            {schliessenKnopf}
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
              {(darfPlanen || imKalender) && (
                <div className="menue-ablauf-ansicht-rechts">
                  {!schmal && vorbereitungKnopf}
                  {imKalender
                    ? <KalenderWerkzeuge kalender={kalender} zustand={kalenderZustand} setze={setzeKalender} darfPlanen={darfPlanen} />
                    : <AufgabeKnopf onClick={() => setzeKalender({ blatt: { neu: true } })} />}
                </div>
              )}
            </div>
          )}

          {/* Eigener Bereich je Ansicht: Jede beginnt oben, der Kalender scrollt selbst zum nächsten Schritt */}
          <div key={imKalender ? 'kalender' : 'naechstes'} ref={inhaltRef} className={`menue-ablauf-inhalt${imKalender ? ' menue-ablauf-inhalt--kalender' : ''}`}>
            {schmal && einstellungen}
            {schmal && vorbereitungKnopf && <div className="menue-ablauf-vorbereitung">{vorbereitungKnopf}</div>}
            {meldungen}
            {plan && (
              <>
                {hinweisListe}
                {imKalender ? (
                  <AblaufKalender
                    plan={plan}
                    kalender={kalender}
                    jetzt={jetzt}
                    werkzeug={werkzeug}
                    darfPlanen={darfPlanen}
                    darfMerken={darfMerken}
                    veraltet={veraltet === true}
                    obenBleiben={warnung || plan.zuSpaet || ohnePlatz(plan).length > 0}
                    zustand={kalenderZustand}
                    setze={setzeKalender}
                  />
                ) : (
                  <AblaufNaechstes
                    plan={plan}
                    jetzt={jetzt}
                    schmal={schmal}
                    werkzeug={werkzeug}
                    haken={haken}
                    kalender={kalender}
                    darfHaken={darfPlanen}
                    darfMerken={darfMerken}
                    veraltet={veraltet === true}
                    neueAufgabe={kalenderZustand.blatt !== null}
                    onAufgabeZu={() => setzeKalender({ blatt: null })}
                    hauptknopf={!offen && !(veraltet && darfPlanen) && !aeltereRegeln}
                    rolleRef={inhaltRef}
                    stand={stand}
                    onKochmodus={onKochmodus}
                  />
                )}
                {fuss}
              </>
            )}
          </div>
        </>
      )}
      {vorbereitungOffen && (
        <VorbereitungSheet
          plan={plan}
          vorbereitung={ablauf.vorbereitung}
          jetzt={uhrzeit}
          laden={ablauf.ladeVorschau}
          werkzeug={werkzeug}
          onUebernehmen={(auswahl) => planeVonOben({ ...auswahl, wieBisher: true })}
          onClose={() => setVorbereitungOffen(false)}
        />
      )}
      <MiseMeldung meldung={miseMeldung} />
    </div>
  );
}
