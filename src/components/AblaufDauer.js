import { useId, useState } from 'react';
import Button from './Button';
import UntenSheet from './UntenSheet';
import ChevronRightIcon from './icons/ChevronRightIcon';
import { terminName } from '../utils/ablauf/kalenderTexte';
import { schluesselVon } from '../utils/ablauf/schluessel';
import { bestaetigenFehler } from '../utils/ablaufprofil/anzeige';
import { minutenFuersRezept } from '../utils/ablaufprofil/schema';
import { useTexte } from '../contexts/SpracheContext';
import dauerTexte from '../i18n/texte/ablaufDauer';
import './AblaufSheets.css';
import './AblaufDauer.css';

/**
 * Die Dauer eines Schritts im Ablauf ändern (Abendplaner, Tracker docs/vorhaben/abendplaner.md): auf der Karte in „Als Nächstes“
 * (DauerPille, DauerWahl), im Fenster zum Schritt (DauerFeld, DauerSheet) und, wenn es zu knapp wird, die Auswege (useDauer).
 * Gerechnet wird in dauer.js, gespeichert in useAblaufKalender. `worte`: siehe kalenderTexte.js, `eintrag`: baueEintraege.
 */

/** Ein ganzer Tag, mehr hält der Plan nicht fest (eigenes.js) */
export const DAUER_HOECHSTENS = 1440;
const RASTER = 5;
const KALT = ['kuehlschrank', 'gefrierschrank'];

const nurZiffern = (text) => text.replace(/\D/g, '').replace(/^0+/, '').slice(0, 4);

/**
 * Wie lange dauert der Schritt laut Plan, und was geht noch? Ist seine Zeit schon um und er nicht fertig, zählt, was seither vergangen ist.
 * @param {number|null} jetzt - in den Minuten des Plans; null: Der Abend steht noch bevor oder ist vorbei
 * @returns {{minuten: number, laeuftSeit: number}} `laeuftSeit`: 0, wenn er noch nicht begonnen hat
 */
export function dauerStand(eintrag, geplant, jetzt) {
  const vergangen = jetzt === null ? 0 : Math.max(0, jetzt - eintrag.von);
  if (jetzt !== null && jetzt >= eintrag.bis) return { minuten: vergangen, laeuftSeit: vergangen };
  return { minuten: geplant, laeuftSeit: Math.min(vergangen, geplant - 1) };
}

/** Das Ende des Schritts als Knopf; aufgeklappt steht darunter die DauerWahl. */
export function DauerPille({ text, name, offen, rechnet, onOffen }) {
  const t = useTexte(dauerTexte);
  return (
    <button type="button" className="ablauf-dauer-pille" aria-expanded={offen} aria-label={t('aendern', { name, ende: text })} disabled={rechnet} onClick={onOffen}>
      {rechnet ? t('rechnet') : text}
      {!rechnet && <ChevronRightIcon />}
    </button>
  );
}

/** @param {function(number): boolean} props.geht - lässt sich die Dauer um so viele Minuten ändern? */
export function DauerWahl({ name, geht, onAendere, onAndere }) {
  const t = useTexte(dauerTexte);
  return (
    <div className="ablauf-dauer-wahl" role="group" aria-label={t('dauerVon', { name })}>
      {[-RASTER, RASTER, 2 * RASTER].map((um) => (
        <Button key={um} disabled={!geht(um)} aria-label={t(um < 0 ? 'kuerzer' : 'laenger', { minuten: t('minuten', { anzahl: Math.abs(um) }) })} onClick={() => onAendere(um)}>
          {um < 0 ? `−${-um}` : `+${um}`}
        </Button>
      ))}
      <Button onClick={onAndere}>{t('andere')}</Button>
    </div>
  );
}

/** Ob etwas gar, fest oder fertig geruht ist, kann der Planer nicht wissen. Kürzer als im Rezept geht deshalb, aber mit einem Hinweis. */
function zuKurzText(berechnet, minuten, t) {
  if (!berechnet || minuten >= berechnet.minuten) return null;
  const { haende, betreuung, geraet } = berechnet.abschnitt;
  if (haende || betreuung === 'dauernd') return null;
  const satz = KALT.includes(geraet) ? 'kuerzerGekuehlt' : geraet === 'keins' ? 'kuerzerGeruht' : 'kuerzerGegart';
  return t(satz, { minuten: t('minuten', { anzahl: berechnet.minuten }) });
}

/** Wird die Arbeit mit den Portionen mehr? */
const waechstMit = ({ haende, nurGeraet }) => haende && !nurGeraet;

/** Was sich das Rezept merkt: „25 Minuten für 4 Portionen“, bei allem, was nicht mit den Portionen wächst, ohne diese */
function fuersRezept({ abschnitt, portionen, basis }, minuten, t) {
  const dauer = t('minuten', { anzahl: minutenFuersRezept(abschnitt, minuten, portionen, basis) });
  return waechstMit(abschnitt) ? t('jePortionen', { minuten: dauer, anzahl: basis }) : dauer;
}

/**
 * @param {object} props
 * @param {{minuten: number|null, merken: boolean}} props.wert - `minuten` null: Feld gerade leer
 * @param {function(object): void} props.onAendern - Teile von `wert`
 * @param {object|null} props.berechnet - siehe useAblaufKalender; null für ein eigenes Ereignis
 * @param {number} props.laeuftSeit - Minuten, 0: noch nicht begonnen
 * @param {boolean} props.darfMerken - für das Rezept, nur Autor und Admin
 */
export function DauerFeld({ wert: { minuten, merken }, onAendern, berechnet, laeuftSeit = 0, darfMerken = false }) {
  const t = useTexte(dauerTexte);
  const id = useId();
  const inMinuten = (anzahl) => t('minuten', { anzahl });
  const aendere = (um) => onAendern({ minuten: Math.min(DAUER_HOECHSTENS, Math.max(laeuftSeit + 1, (minuten ?? 0) + um)) });
  const geaendert = Boolean(berechnet) && minuten !== null && minuten !== berechnet.minuten;
  const zuKurz = minuten !== null && zuKurzText(berechnet, minuten, t);
  return (
    <div className="ablauf-feld">
      <label className="ablauf-feld-name" htmlFor={id}>{t('dauer')}</label>
      <div className="ablauf-dauer-feld">
        <Button disabled={minuten !== null && minuten <= laeuftSeit + 1} aria-label={t('kuerzer', { minuten: inMinuten(RASTER) })} onClick={() => aendere(-RASTER)}>{`−${RASTER}`}</Button>
        <div className="ablauf-dauer-eingabe">
          <input
            id={id}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={minuten ?? ''}
            onFocus={(event) => event.target.select()}
            onChange={(event) => {
              const text = nurZiffern(event.target.value);
              onAendern({ minuten: text === '' ? null : Math.min(DAUER_HOECHSTENS, Number(text)) });
            }}
          />
          <span className="ablauf-dauer-einheit" aria-hidden="true">{t('min')}</span>
        </div>
        {[RASTER, 2 * RASTER].map((um) => (
          <Button key={um} aria-label={t('laenger', { minuten: inMinuten(um) })} onClick={() => aendere(um)}>{`+${um}`}</Button>
        ))}
      </div>
      {laeuftSeit > 0 && <p className="ablauf-feld-hilfe">{t('laeuftSeit', { minuten: inMinuten(laeuftSeit) })}</p>}
      {geaendert ? (
        <p className="ablauf-feld-hilfe">
          {t('berechnetWaren', { anzahl: berechnet.minuten })}{' '}
          {berechnet.minuten > laeuftSeit && (
            <Button variant="ghost" className="ablauf-dauer-zurueck" onClick={() => onAendern({ minuten: berechnet.minuten })}>{t('zurueck')}</Button>
          )}
        </p>
      ) : berechnet && waechstMit(berechnet.abschnitt) && <p className="ablauf-feld-hilfe">{t('fuerPortionen', { anzahl: Math.round(berechnet.portionen * 10) / 10 })}</p>}
      {zuKurz && <p className="ablauf-dauer-hinweis" role="status">{zuKurz}</p>}
      {geaendert && darfMerken && (
        <label className="ablauf-feld-haken">
          <input type="checkbox" checked={merken} onChange={(event) => onAendern({ merken: event.target.checked })} />
          <span className="ablauf-feld-haken-text">{t('merken', { dauer: fuersRezept(berechnet, minuten, t) })}</span>
        </label>
      )}
    </div>
  );
}

/** Taugt die Eingabe? Der Schritt kann nicht enden, bevor er so lange läuft wie jetzt schon. */
export const dauerGueltig = ({ minuten }, laeuftSeit = 0) => minuten !== null && minuten > laeuftSeit;

/** Fenster nur für die Dauer, aus „Als Nächstes“; im Kalender steht das Feld im Fenster zum Schritt (AblaufSheets.js). */
export function DauerSheet({ eintrag, stand: { minuten, laeuftSeit }, berechnet, darfMerken, worte, onUebernehmen, onClose }) {
  const t = useTexte(dauerTexte);
  const [wert, setWert] = useState({ minuten, merken: false });
  const gericht = eintrag.gericht && worte.titelVon(eintrag.gericht);
  return (
    <UntenSheet
      titel={terminName(eintrag, worte)}
      onClose={onClose}
      className="ablauf-sheet"
      fuss={(
        <div className="ablauf-sheet-knoepfe">
          <Button variant="primary" disabled={!dauerGueltig(wert, laeuftSeit)} onClick={() => onUebernehmen(wert)}>{t('uebernehmen')}</Button>
        </div>
      )}
    >
      {gericht && <p className="ablauf-sheet-gericht">{gericht}</p>}
      <DauerFeld wert={wert} onAendern={(teile) => setWert((bisher) => ({ ...bisher, ...teile }))} berechnet={berechnet} laeuftSeit={laeuftSeit} darfMerken={darfMerken} />
    </UntenSheet>
  );
}

/** Die neue Dauer passt nicht: den Gang später servieren, oder was schon fertig ist, etwas länger warten lassen */
function ZuKnappSheet({ frage: { statt, name, minuten }, plan, worte, onNimm, onClose }) {
  const t = useTexte(dauerTexte);
  const { uhr, gangName, kurz } = worte;
  const inMinuten = (anzahl) => t('minuten', { anzahl });
  const gang = statt.length > 0 && plan.gaenge.find(({ id }) => id === statt[0].gang);
  const folgen = ({ um, laenger }) => [
    ...(um > 0 ? plan.gaenge.filter(({ beginn }) => beginn > gang.beginn).map((x) => t('ruecktMit', { gang: gangName(x), zeit: uhr(x.beginn + um) })) : []),
    ...laenger.map(({ gericht, abschnitt, minuten: wartet, profil }) => t(profil > 0 ? 'wartetLaenger' : 'wartetStattSofort', {
      name: kurz(plan.rezepte[gericht].abschnitte[abschnitt]), dauer: inMinuten(wartet), hoechstens: inMinuten(profil),
    })),
    laenger.length > 0 && t('nochSicher'),
  ].filter(Boolean).join(' ');
  return (
    <UntenSheet
      titel={gang ? t('zuKnapp', { zeit: uhr(gang.beginn) }) : t('gehtNichtAuf')}
      onClose={onClose}
      className="ablauf-sheet"
      fuss={(
        <div className="ablauf-sheet-knoepfe">
          <Button variant={gang ? 'ghost' : 'primary'} onClick={onClose}>{t(gang ? 'dochNicht' : 'verstanden')}</Button>
        </div>
      )}
    >
      <p className="ablauf-sheet-text">
        {gang ? t('zuKnappText', { name, minuten: inMinuten(minuten), gang: gangName(gang), zeit: uhr(gang.beginn) }) : t('keinAusweg', { name, minuten: inMinuten(minuten) })}
      </p>
      <ul className="ablauf-auswege">
        {statt.map((weg, i) => {
          const text = folgen(weg);
          return (
            <li key={weg.um}>
              <p className="ablauf-ausweg-titel">
                {weg.um > 0 ? t('gangSpaeter', { gang: gangName(gang), minuten: inMinuten(weg.um) }) : t('gangBleibt', { gang: gangName(gang), zeit: uhr(gang.beginn) })}
              </p>
              {text && <p className="ablauf-ausweg-text">{text}</p>}
              <Button variant={i === 0 ? 'primary' : 'secondary'} fullWidth onClick={() => onNimm(weg)}>
                {weg.um > 0 ? t('umServieren', { zeit: uhr(weg.beginn) }) : t('soUebernehmen')}
              </Button>
            </li>
          );
        })}
      </ul>
    </UntenSheet>
  );
}

/**
 * Ändert eine Dauer, fragt bei Bedarf nach einem Ausweg und merkt sie auf Wunsch fürs Rezept.
 * @param {object} parameter
 * @param {object} parameter.plan
 * @param {object} parameter.kalender - useAblaufKalender
 * @param {object} parameter.worte - siehe kalenderTexte.js
 * @param {function(object|null, string=): void} parameter.melde - Antwort aus useAblaufKalender (null: Es gilt schon ein neuerer Plan)
 *   und der Satz dazu; mit `plan` darin lässt sie sich rückgängig machen
 * @returns {{aendere: function(object, object, object=): Promise<void>, rechnetFuer: string|null, fenster: React.ReactNode}} `aendere`
 *   nimmt den Eintrag, `{ minuten, merken }` aus DauerFeld und optional `{ von, wunsch, ereignis }`; `rechnetFuer`: für diesen Eintrag
 */
export function useDauer({ plan, kalender, worte, melde }) {
  const t = useTexte(dauerTexte);
  const [frage, setFrage] = useState(null);
  const [rechnetFuer, setRechnetFuer] = useState(null);
  const { tKalender, tProfil, dauer, gangName, uhr, uhrMitTag } = worte;

  const satz = ({ name, minuten, berechnet, wen, war }, { plan: neu, bewegt }, gang = null) => {
    const { von } = neu.zeilen.find((zeile) => ['abschnitt', 'ereignis'].includes(zeile.art) && schluesselVon(zeile) === schluesselVon(wen));
    const weit = Math.max(0, ...[...bewegt.values()].map(Math.abs));
    return [
      t('dauertJetzt', { name, minuten: t('minuten', { anzahl: minuten }) }),
      war !== null && von !== war && t('beginntJetzt', { zeit: uhrMitTag(von) }),
      gang,
      bewegt.size > 0 ? tKalender('rueckenMit', { anzahl: bewegt.size, dauer: dauer(weit) }) : !gang && tKalender('sonstBleibt'),
      zuKurzText(berechnet, minuten, t),
    ].filter(Boolean).join(' ');
  };

  /** Erst nach dem Ändern des Plans, und nie statt dessen: Am Herd zählt der Ablauf. */
  const merke = async ({ name, wen, minuten, berechnet }) => {
    try {
      await kalender.merke(wen, minuten);
      melde({}, t('gemerkt', { name, dauer: fuersRezept(berechnet, minuten, t) }));
    } catch (error) {
      console.error('Error remembering duration for recipe:', error);
      melde({}, t('nichtGemerkt', { grund: bestaetigenFehler(error, tProfil).text }));
    }
  };

  const aendere = async (eintrag, { minuten, merken: gewuenscht = false }, { von = null, wunsch, ereignis } = {}) => {
    const { wen, id } = eintrag;
    const berechnet = kalender.berechnet(wen);
    const merken = gewuenscht && Boolean(berechnet) && minuten !== berechnet.minuten; // sonst steht es schon so im Rezept
    const aenderung = { name: terminName(eintrag, worte), wen, minuten, merken, berechnet, war: von === null ? eintrag.von : null };
    if (minuten === kalender.minutenVon(wen) && von === null) {
      if (merken) await merke(aenderung);
      return;
    }
    setRechnetFuer(id);
    const antwort = await kalender.aendereDauer(wen, minuten, von, { wunsch, ereignis });
    setRechnetFuer(null);
    if (antwort && !antwort.ok) {
      setFrage({ ...aenderung, statt: antwort.statt });
      return;
    }
    melde(antwort, antwort && satz(aenderung, antwort));
    if (antwort && merken) await merke(aenderung);
  };

  const nimm = async (weg) => {
    const getan = weg.uebernimm();
    const gang = plan.gaenge.find(({ id }) => id === weg.gang);
    setFrage(null);
    melde(getan, getan && satz(frage, getan, weg.um > 0 ? t('gangJetztUm', { gang: gangName(gang), zeit: uhr(weg.beginn) }) : null));
    if (getan && frage.merken) await merke(frage);
  };

  return { aendere, rechnetFuer, fenster: frage && <ZuKnappSheet frage={frage} plan={plan} worte={worte} onNimm={nimm} onClose={() => setFrage(null)} /> };
}
