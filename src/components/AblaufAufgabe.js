import { useEffect, useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { dauerStand } from './AblaufDauer';
import { ausZeitfeld, Wahl, zeitfeld, ZeitFeld } from './AblaufFelder';
import AblaufMiseListe from './AblaufMiseListe';
import Button from './Button';
import DeleteRowButton from './DeleteRowButton';
import RowIconButton from './RowIconButton';
import UntenSheet from './UntenSheet';
import PlusIcon from './icons/PlusIcon';
import { ankerVon, haengenAn } from '../utils/ablauf/bezug';
import { woran, zeileVonEreignis } from '../utils/ablauf/eigenes';
import { tageZurWahl } from '../utils/ablauf/kalender';
import { grundText, terminName } from '../utils/ablauf/kalenderTexte';
import { tagVon } from '../utils/ablauf/planAnsicht';
import { zielName } from '../utils/ablauf/planTexte';
import { schluesselVon } from '../utils/ablauf/schluessel';
import { useTexte } from '../contexts/SpracheContext';
import allgemeinTexte from '../i18n/texte/allgemein';
import aufgabeTexte from '../i18n/texte/ablaufAufgabe';
import dauerTexte from '../i18n/texte/ablaufDauer';
import './AblaufSheets.css';
import './AblaufAufgabe.css';

/**
 * Eigene Aufgaben im Ablauf (Abendplaner, Tracker docs/vorhaben/abendplaner.md): der Knopf „+ Aufgabe“ und das Fenster dazu, in „Als
 * Nächstes“ und im Kalender dasselbe. Statt eine Uhrzeit auszurechnen, wählt man „vor der Vorspeise“ und tippt eine freie Zeit an
 * (aufgabe.js). Gespeichert wird in useAblaufKalender. `worte`: siehe kalenderTexte.js.
 */

const MINUTEN = [5, 10, 15, 20, 30, 45, 60];
const MINUTEN_HOECHSTENS = 480;
const NAME_HOECHSTENS = 60;
const RASTER = 5;
const ZEITEN_HOECHSTENS = 3;
/** So weit auseinander, dass sich ein Vorschlag neben der bisherigen Zeit lohnt */
const AUSEINANDER = 20;
/** Erst wenn so lange niemand weiter tippt, sucht der Planer */
const WARTE_MS = 200;
const DAUERT_NOCH_MINUTEN = 30;

const neueKennung = () => `x${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const nurZiffern = (text) => text.replace(/\D/g, '').replace(/^0+/, '').slice(0, 3);
const aufRaster = (minuten) => Math.ceil(minuten / RASTER) * RASTER;

/** Woran eine Aufgabe hängt, als Wert im Auswahlfeld */
function zielWert({ gang = null, gericht, abschnitt, ereignis, kochbeginn }) {
  if (kochbeginn) return JSON.stringify({ kochbeginn });
  return JSON.stringify(ereignis ? { ereignis } : gericht ? { gang, gericht, abschnitt } : { gang });
}
const beginnDesAbends = (plan) => ankerVon(plan, { kochbeginn: true }).von;

/** @param {boolean} props.nurSymbol - auf dem Handy, wo daneben wenig Platz ist */
export function AufgabeKnopf({ nurSymbol = false, onClick }) {
  const t = useTexte(aufgabeTexte);
  if (nurSymbol) return <RowIconButton label={t('aufgabeHinzufuegen')} onClick={onClick}><PlusIcon /></RowIconButton>;
  return <Button className="ablauf-plus-aufgabe" icon={<PlusIcon size={14} />} aria-label={t('aufgabeHinzufuegen')} onClick={onClick}>{t('aufgabe')}</Button>;
}

/** Der Gang, nach dem am meisten Zeit ist; reicht sie nirgends, der letzte. */
function gangVorDerPause(gaenge, minuten) {
  const pausen = gaenge.map((gang, i) => ({ gang, dauer: (gaenge[i + 1]?.beginn ?? gang.tischBis) - gang.tischBis }));
  const laengste = [...pausen].sort((a, b) => b.dauer - a.dauer)[0];
  return laengste.dauer >= minuten ? laengste.gang : gaenge[gaenge.length - 1];
}

/**
 * Vorschläge, passend zu den Uhrzeiten des Menüs.
 * @param {object} naechster - vor diesen Gang gehört, was jetzt noch dazukommt
 * @param {boolean} mitMise - kommen die letzten Schritte erst noch?
 */
function vorlagen(gaenge, naechster, mitMise) {
  const erster = gaenge[0].beginn;
  return [
    ...(mitMise ? [{ name: 'miseEnPlace', minuten: 15, personen: 2, unterbrechbar: true, wann: 'vor', ziel: zielWert({ kochbeginn: true }) }] : []),
    { name: 'tischDecken', minuten: 15, personen: 1, unterbrechbar: true, wann: 'vor', ziel: zielWert({ gang: naechster.id }) },
    { name: 'getraenke', minuten: 10, personen: 1, unterbrechbar: true, wann: 'bis', zeit: erster - 150 },
    { name: 'duschen', minuten: 30, personen: 1, unterbrechbar: false, wann: 'bis', zeit: erster - 30 },
    { name: 'gaeste', minuten: 15, personen: 0, unterbrechbar: false, wann: 'um', zeit: erster - 30 },
    { name: 'geschenke', minuten: 30, personen: 2, unterbrechbar: false, wann: 'nach', ziel: zielWert({ gang: gangVorDerPause(gaenge, 30).id }) },
  ];
}

/** Woran die Aufgabe hängen kann, nach Gängen, Aufgaben und Schritten. Was schon vorbei ist, fehlt, außer sie hängt gerade daran. */
function ziele({ plan, eintraege, id, lage, gewaehlt, jetzt }, worte, t) {
  const { zeit, tagKurz, kurz } = worte;
  const davor = lage === 'vor';
  const mitTag = (minuten) => [tagVon(minuten) !== 0 && tagKurz(tagVon(minuten)), zeit(minuten)].filter(Boolean).join(' ');
  const gesperrt = haengenAn(plan.ereignisse || [], id);
  const gruppe = (name, liste) => ({ name, liste: liste.filter(({ wert, von, bis }) => jetzt === null || (davor ? von : bis) > jetzt || wert === gewaehlt) });
  const kochbeginn = beginnDesAbends(plan);
  return [
    gruppe(t('gaenge'), [...plan.gaenge].sort((a, b) => a.beginn - b.beginn).map((gang) => ({
      wert: zielWert({ gang: gang.id }), von: gang.beginn, bis: gang.tischBis,
      text: t(davor ? 'zielMitZeit' : 'zielAmTisch', { name: worte.gangName(gang), zeit: zeit(davor ? gang.beginn : gang.tischBis) }),
    }))),
    gruppe(t('eigene'), eintraege.filter(({ ereignis }) => ereignis && !gesperrt.has(ereignis.id)).map((eintrag) => ({
      wert: zielWert(eintrag.wen), von: eintrag.von, bis: eintrag.bis, text: t('zielMitZeit', { name: terminName(eintrag, worte), zeit: mitTag(eintrag.von) }),
    }))),
    gruppe(t('schritte'), [
      ...(davor ? [{ wert: zielWert({ kochbeginn: true }), von: kochbeginn, bis: kochbeginn, text: t('zielMitZeit', { name: worte.t('kochbeginn'), zeit: mitTag(kochbeginn) }) }] : []),
      ...eintraege.filter(({ art }) => art === 'schritt').map((eintrag) => ({
        wert: zielWert(eintrag.wen), von: eintrag.von, bis: eintrag.bis, reserve: eintrag.zeile.puffer ?? 0, text: `${mitTag(eintrag.von)} ${kurz(eintrag.abschnitt)}`,
      })),
    ]),
  ].filter(({ liste }) => liste.length > 0);
}

/**
 * @param {object} props
 * @param {object|null} props.ereignis - null: eine neue
 * @param {number} [props.von] - Beginn für eine neue, wenn jemand dafür in den Kalender getippt hat
 * @param {object} props.plan
 * @param {Array<object>} props.eintraege - baueEintraege
 * @param {{von: number, bis: number}} props.bereich - Zeitraum des Kalenders (kalender.js)
 * @param {number|null} props.jetzt - in den Minuten des Plans; null: Der Abend steht noch bevor oder ist vorbei
 * @param {object} props.kalender - useAblaufKalender
 * @param {object} props.dauer - useDauer (AblaufDauer.js)
 * @param {boolean} props.aenderbar
 * @param {string|null} props.hinweis - warum sich gerade nichts ändern lässt
 * @param {function(object, number, object): void} props.onErfolg - eingeplant: Eintrag wie in baueEintraege, Beginn und Antwort aus useAblaufKalender
 * @param {function(object|null, string): void} props.onGeloescht - Antwort aus useAblaufKalender und der Satz dazu
 * @param {function(): void} props.onClose
 */
export function AufgabeSheet({ ereignis, von: getippt, plan, eintraege, bereich, jetzt, kalender, dauer, aenderbar, hinweis, worte, onErfolg, onGeloescht, onClose }) {
  const { t: tPlan, tKalender, uhrMitTag, zeit } = worte;
  const t = useTexte(aufgabeTexte);
  const tDauer = useTexte(dauerTexte);
  const tAllgemein = useTexte(allgemeinTexte);
  const feld = useId();
  const dauerRef = useRef(null);
  const andereRef = useRef(null);
  const [kennung] = useState(() => ereignis?.id ?? neueKennung());

  const gaenge = [...plan.gaenge].sort((a, b) => a.beginn - b.beginn);
  const naechster = gaenge.find(({ beginn }) => jetzt === null || beginn > jetzt) ?? gaenge[gaenge.length - 1];
  const zeile = ereignis ? zeileVonEreignis(plan, ereignis.id) : null;
  const laeuftSeit = zeile ? dauerStand(zeile, ereignis.minuten, jetzt).laeuftSeit : 0;
  const vorbei = Boolean(zeile) && jetzt !== null && zeile.bis + (kalender.fertig.has(schluesselVon({ ereignis: kennung })) ? 0 : DAUERT_NOCH_MINUTEN) <= jetzt;
  // Was begonnen hat, bleibt stehen, nur sein Ende nicht
  const verschiebbar = laeuftSeit === 0 && !vorbei;

  const [anfangs] = useState(() => {
    const { name = '', minuten = 15, personen = 1, unterbrechbar = false, bezug = null, von = null, bis = null } = ereignis || {};
    const uhrzeit = bis ?? von ?? zeile?.von ?? getippt ?? Math.max(naechster.beginn - 60, jetzt === null ? -Infinity : aufRaster(jetzt));
    const wann = () => {
      if (bezug) return bezug.lage;
      if (von !== null || getippt !== undefined) return 'um';
      return bis === null ? 'vor' : 'bis';
    };
    return { name, minuten, personen, unterbrechbar, wann: wann(), ziel: zielWert(bezug ?? { gang: naechster.id }), zeit: zeitfeld(uhrzeit), rundum: uhrzeit };
  });
  const [werte, setWerte] = useState(anfangs);
  const [andere, setAndere] = useState(!MINUTEN.includes(anfangs.minuten));
  const [frei, setFrei] = useState(null); // { auftrag, zeiten }: was der Planer zuletzt gefunden hat
  const [angetippt, setAngetippt] = useState(null); // Beginn der gewählten freien Zeit
  const [absage, setAbsage] = useState(null);
  const aendere = (teile) => { setWerte((bisher) => ({ ...bisher, ...teile })); setAbsage(null); };

  const { minuten, wann, personen } = werte;
  const zuZweit = plan.personen === 2;
  const haengt = wann === 'vor' || wann === 'nach';
  const gruppen = haengt ? ziele({ plan, eintraege, id: kennung, lage: wann, gewaehlt: anfangs.ziel, jetzt }, worte, t) : [];
  const alleZiele = gruppen.flatMap(({ liste }) => liste);
  const { wert: ziel, reserve = 0 } = alleZiele.find(({ wert }) => wert === werte.ziel) ?? alleZiele[0] ?? {};
  const zeitpunkt = ausZeitfeld(werte.zeit);
  const vollstaendig = minuten !== null && minuten > laeuftSeit && (haengt ? ziel !== undefined : zeitpunkt !== null);

  const baue = (abstand = 0) => ({
    id: kennung,
    name: werte.name.trim(),
    minuten,
    personen,
    unterbrechbar: personen > 0 && werte.unterbrechbar,
    von: wann === 'um' ? zeitpunkt : null,
    bis: wann === 'bis' ? zeitpunkt : null,
    ...(haengt ? { bezug: { lage: wann, abstand, ...JSON.parse(ziel) } } : {}),
  });

  // Wer zu einer festen Uhrzeit kommt, braucht keine Lücke
  const sucheFrei = aenderbar && verschiebbar && vollstaendig && !(wann === 'um' && personen === 0);
  const auftrag = sucheFrei ? JSON.stringify([{ ...baue(), name: '', von: null }, wann === 'um' ? werte.rundum : null, plan.berechnetAm]) : null;
  const { zeiten: findeZeiten } = kalender;
  useEffect(() => {
    if (auftrag === null) return undefined;
    let abgebrochen = false;
    const [aufgabe, um] = JSON.parse(auftrag);
    const warte = setTimeout(async () => {
      const zeiten = await findeZeiten(aufgabe, um);
      if (!abgebrochen) setFrei({ auftrag, zeiten });
    }, WARTE_MS);
    return () => { abgebrochen = true; clearTimeout(warte); };
  }, [auftrag, findeZeiten]);
  const sucht = auftrag !== null && frei?.auftrag !== auftrag;

  // Solange es dieselbe Aufgabe am selben Ort ist, steht zuerst da, wo sie jetzt liegt
  const amSelbenOrt = Boolean(zeile) && wann === anfangs.wann && personen === anfangs.personen && werte.unterbrechbar === anfangs.unterbrechbar
    && (haengt ? ziel === anfangs.ziel : zeitpunkt === ausZeitfeld(anfangs.zeit));
  const bisher = () => {
    const laenge = minuten + zeile.bis - zeile.von - ereignis.minuten; // samt dem, was sie wegen des Ofens länger dauert
    const mitEndeWieJetzt = zeile.bis - laenge;
    const von = wann === 'nach' || (jetzt !== null && mitEndeWieJetzt < jetzt) ? zeile.von : mitEndeWieJetzt;
    return { von, bis: von + laenge, bisher: true };
  };
  const jetzige = amSelbenOrt && wann !== 'um' && vollstaendig ? bisher() : null;
  const zeiten = !sucheFrei ? [] : [
    ...(jetzige ? [jetzige] : []),
    ...(frei?.zeiten ?? []).filter(({ von }) => !jetzige || Math.abs(von - jetzige.von) >= AUSEINANDER),
  ].slice(0, ZEITEN_HOECHSTENS);
  const gewaehlt = wann === 'um' ? zeiten.find(({ von }) => von === zeitpunkt) : zeiten.find(({ von }) => von === angetippt) ?? zeiten[0];
  const bereit = vorbei || (vollstaendig && (!verschiebbar || wann === 'um' || Boolean(gewaehlt && (gewaehlt.bisher || !sucht))));

  const lageText = ({ bisher: wieBisher, laenger, abstand, anzahl, weit }) => {
    if (wieBisher) return t('wieBisher');
    const davor = wann === 'vor';
    // Nach einem Schritt zählt der Planer ab dem Ende seiner Reserve, zu sehen ist nur das Ende davor
    const dazwischen = davor ? abstand - laenger : abstand + reserve;
    const lage = () => (dazwischen === 0 ? t(davor ? 'direktDavor' : 'direktDanach') : t(davor ? 'davor' : 'danach', { dauer: worte.dauer(dazwischen) }));
    return [abstand !== null && lage(), anzahl === 0 ? t('nichtsRueckt') : t('rueckt', { anzahl, dauer: worte.dauer(weit) })].filter(Boolean).join(', ');
  };

  const titel = ereignis ? ereignis.name || tPlan('ereignis') : t('neueAufgabe');
  const vergeben = new Set((plan.ereignisse || []).map(({ name }) => name));
  const passende = ereignis || werte.name !== '' ? [] : vorlagen(gaenge, naechster, jetzt === null || beginnDesAbends(plan) > jetzt)
    .filter((vorlage) => !vergeben.has(t(vorlage.name)) && (jetzt === null || vorlage.zeit === undefined || vorlage.zeit - vorlage.minuten >= jetzt));
  const nimmVorlage = ({ name, wann: wannDann, ziel: woranDann = werte.ziel, zeit: uhrzeit, ...rest }) => {
    // Wer in den Kalender getippt hat, will sie dort
    const ort = getippt === undefined ? { wann: wannDann, ziel: woranDann, ...(uhrzeit === undefined ? {} : { zeit: zeitfeld(uhrzeit), rundum: uhrzeit }) } : {};
    flushSync(() => {
      setAndere(false);
      aendere({ ...rest, ...ort, name: t(name), personen: zuZweit ? rest.personen : Math.min(rest.personen, 1) });
    });
    // Die Vorschläge verschwinden, sobald etwas dasteht
    dauerRef.current?.querySelector('input:checked')?.focus({ preventScroll: true });
  };

  const eintragFuer = (aufgabe, von) => ({
    id: schluesselVon({ ereignis: kennung }), wen: { ereignis: kennung }, art: 'ereignis', ereignis: aufgabe, haende: personen > 0, von, bis: von + aufgabe.minuten,
  });
  /** Name und Dauer, der Ort bleibt */
  const uebernimmHier = async () => {
    const neu = { ...ereignis, name: werte.name.trim() };
    if (vorbei || minuten === ereignis.minuten) {
      if (neu.name !== ereignis.name && !kalender.benenne(neu)) setAbsage(tKalender('inzwischen'));
      else onClose();
      return;
    }
    onClose();
    await dauer.aendere(eintragFuer(neu, zeile.von), { minuten }, { ereignis: neu });
  };
  const sende = async (event) => {
    event.preventDefault();
    if (!bereit || kalender.rechnet) return;
    if (!verschiebbar || gewaehlt?.bisher || (wann === 'um' && amSelbenOrt)) {
      await uebernimmHier();
      return;
    }
    const neu = baue(gewaehlt?.abstand ?? 0);
    const von = wann === 'um' ? zeitpunkt : gewaehlt.von;
    const antwort = await (wann === 'um' ? kalender.verschiebe({ ereignis: kennung }, von, { ereignis: neu }) : kalender.trageEin(neu, von));
    if (antwort?.ok) {
      onClose();
      onErfolg(eintragFuer(neu, von), von, antwort);
    } else if (antwort) {
      const grund = grundText(antwort.grund, { eintrag: eintragFuer(neu, von), von, eintraege }, worte);
      setAbsage([t('umDieseZeit', { zeit: uhrMitTag(von), grund }), zeiten.length > 0 && t('nimmFreie')].filter(Boolean).join(' '));
    } else setAbsage(tKalender('inzwischen'));
  };
  const loesche = async () => {
    const hing = eintraege.filter((x) => x.ereignis?.bezug?.ereignis === kennung).map((x) => tKalender('zitat', { name: terminName(x, worte) }));
    onClose();
    const satz = tAllgemein('entfernt', { name: titel });
    onGeloescht(await kalender.loesche(kennung), hing.length > 0 ? `${satz}. ${t('bleibtLiegen', { anzahl: hing.length, liste: hing.join(', ') })}` : satz);
  };

  const formular = `${feld}-formular`;
  return (
    <UntenSheet
      titel={titel}
      onClose={onClose}
      className="ablauf-sheet"
      fuss={aenderbar && (
        <div className="ablauf-sheet-knoepfe">
          <Button variant="primary" type="submit" form={formular} loading={kalender.rechnet} disabled={!bereit}>
            {kalender.rechnet ? tPlan('rechnet') : ereignis ? tKalender('uebernehmen') : t('hinzufuegen')}
          </Button>
        </div>
      )}
    >
      {hinweis && <p className="ablauf-sheet-text">{hinweis}</p>}
      <AblaufMiseListe klappbar={aenderbar} ereignis={ereignis} werkzeug={worte} />
      {aenderbar && (
        <form id={formular} noValidate onSubmit={sende}>
          <div className="ablauf-feld">
            <label className="ablauf-feld-name" htmlFor={feld}>{t('was')}</label>
            <div className="ablauf-feld-zeile">
              <input id={feld} type="text" autoComplete="off" maxLength={NAME_HOECHSTENS} value={werte.name} onChange={(event) => aendere({ name: event.target.value })} />
              {ereignis && <DeleteRowButton itemName={titel} onClick={loesche} />}
            </div>
          </div>
          {passende.length > 0 && (
            <ul className="ablauf-vorschlaege" aria-label={t('vorschlaege')}>
              {passende.map((vorlage) => (
                <li key={vorlage.name}><button type="button" className="ablauf-vorschlag" onClick={() => nimmVorlage(vorlage)}>{t(vorlage.name)}</button></li>
              ))}
            </ul>
          )}
          {vorbei ? <p className="ablauf-feld-hilfe">{tDauer('schonVorbei')}</p> : (
            <div className="ablauf-feld">
              <p id={`${feld}-dauer`} className="ablauf-feld-name">{t('wieLange')} <span className="ablauf-feld-klein">{t('inMinuten')}</span></p>
              <div ref={dauerRef} className="ablauf-minuten" role="radiogroup" aria-labelledby={`${feld}-dauer`}>
                {MINUTEN.map((anzahl) => (
                  <label key={anzahl} className="ablauf-minute">
                    <input
                      type="radio"
                      name={`${feld}-minuten`}
                      aria-label={tDauer('minuten', { anzahl })}
                      checked={!andere && minuten === anzahl}
                      disabled={anzahl <= laeuftSeit}
                      onChange={() => { setAndere(false); aendere({ minuten: anzahl }); }}
                    />
                    <span className="ablauf-minute-text" aria-hidden="true">{anzahl}</span>
                  </label>
                ))}
                {andere ? (
                  <input
                    ref={andereRef}
                    className="ablauf-minuten-andere"
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    aria-label={t('andereDauer')}
                    value={minuten ?? ''}
                    onFocus={(event) => event.target.select()}
                    onChange={(event) => {
                      const text = nurZiffern(event.target.value);
                      aendere({ minuten: text === '' ? null : Math.min(MINUTEN_HOECHSTENS, Number(text)) });
                    }}
                  />
                ) : (
                  <label className="ablauf-minute">
                    <input
                      type="radio"
                      name={`${feld}-minuten`}
                      checked={false}
                      onChange={() => { flushSync(() => setAndere(true)); andereRef.current.focus(); }}
                    />
                    <span className="ablauf-minute-text">{tDauer('andere')}</span>
                  </label>
                )}
              </div>
              {laeuftSeit > 0 && <p className="ablauf-feld-hilfe">{tDauer('laeuftSeit', { minuten: tDauer('minuten', { anzahl: laeuftSeit }) })}</p>}
            </div>
          )}
          {verschiebbar && (
            <>
              <Wahl name={t('wann')} optionen={['vor', 'nach', 'bis', 'um'].map((wert) => ({ wert, label: t(wert) }))} wert={wann} onWaehlen={(neu) => aendere({ wann: neu })}>
                <div className="ablauf-wann">
                  {haengt ? (
                    <div className="ablauf-feld-zeile">
                      <select aria-label={t(wann === 'vor' ? 'wovor' : 'wonach')} value={ziel} onChange={(event) => aendere({ ziel: event.target.value })}>
                        {gruppen.map(({ name, liste }) => (
                          <optgroup key={name} label={name}>{liste.map(({ wert, text }) => <option key={wert} value={wert}>{text}</option>)}</optgroup>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <ZeitFeld
                      name={t(wann === 'bis' ? 'fertigBis' : 'beginn')}
                      nurFeld
                      wert={werte.zeit}
                      tage={tageZurWahl(bereich)}
                      bereich={bereich}
                      worte={worte}
                      onAendern={(neu) => aendere({ zeit: neu, rundum: ausZeitfeld(neu) ?? werte.rundum })}
                    />
                  )}
                </div>
                <p className="ablauf-feld-hilfe">
                  {haengt
                    ? ziel && t('wandertMit', { name: zielName(woran(plan, { lage: wann, ...JSON.parse(ziel) }), worte) })
                    : t(wann === 'bis' ? 'irgendwann' : 'genauDann')}
                </p>
                {zeiten.length > 0 && (
                  <div className={`ablauf-freie-zeiten${sucht ? ' ablauf-freie-zeiten--sucht' : ''}`} role="radiogroup" aria-label={t('freieZeiten')} aria-busy={sucht}>
                    {zeiten.map((x) => (
                      <label key={x.von} className="ablauf-freie-zeit">
                        <input
                          type="radio"
                          name={`${feld}-zeit`}
                          checked={x === gewaehlt}
                          disabled={sucht && !x.bisher}
                          onChange={() => (wann === 'um' ? aendere({ zeit: zeitfeld(x.von) }) : setAngetippt(x.von))}
                        />
                        <span className="ablauf-freie-zeit-uhr">{t('vonBis', { von: zeit(x.von), bis: uhrMitTag(x.bis) })}</span>
                        <span className="ablauf-freie-zeit-text">{lageText(x)}</span>
                      </label>
                    ))}
                  </div>
                )}
                {sucht && zeiten.length === 0 && <p className="ablauf-feld-hilfe" role="status">{t('suchtZeiten')}</p>}
                {sucheFrei && !sucht && zeiten.length === 0 && wann !== 'um' && <p className="ablauf-dauer-hinweis" role="status">{t('keinPlatz')}</p>}
              </Wahl>
              <Wahl
                name={tKalender('wer')}
                optionen={[{ wert: 1, label: t('einePerson') }, ...(zuZweit ? [{ wert: 2, label: t('beide') }] : []), { wert: 0, label: t('niemand') }]}
                wert={zuZweit ? personen : Math.min(personen, 1)}
                onWaehlen={(neu) => aendere({ personen: neu })}
              />
              {personen > 0 && (
                <label className="ablauf-feld-haken">
                  <input type="checkbox" checked={werte.unterbrechbar} onChange={(event) => aendere({ unterbrechbar: event.target.checked })} />
                  <span className="ablauf-feld-haken-text">{t('unterbrechen')}</span>
                </label>
              )}
            </>
          )}
          {absage && <p className="ablauf-sheet-fehler" role="alert">{absage}</p>}
        </form>
      )}
    </UntenSheet>
  );
}
