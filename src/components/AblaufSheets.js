import { useEffect, useId, useRef, useState } from 'react';
import AblaufSchritt from './AblaufSchritt';
import { DauerFeld, dauerGueltig } from './AblaufDauer';
import AuswahlGruppe from './AuswahlGruppe';
import Button from './Button';
import DeleteRowButton from './DeleteRowButton';
import UntenSheet from './UntenSheet';
import MinusIcon from './icons/MinusIcon';
import PlusIcon from './icons/PlusIcon';
import RowIconButton from './RowIconButton';
import { zeileVonEreignis } from '../utils/ablauf/eigenes';
import { minutenAusUhrzeit, uhrzeitAusMinuten } from '../utils/ablauf/gangZeiten';
import { tagDerUhrzeit } from '../utils/ablauf/kalender';
import { grenzeText, grundText, terminName } from '../utils/ablauf/kalenderTexte';
import { tagVon } from '../utils/ablauf/planAnsicht';
import { schrittText } from '../utils/ablauf/planTexte';
import './AblaufSheets.css';

/**
 * Die beiden Fenster zum Kalender im Ablauf (AblaufKalender.js): eines zu einem Schritt des Plans, eines zu einem eigenen
 * Ereignis. Über die Uhrzeit darin lässt sich alles, was mit dem Finger geht, auch ohne Ziehen erreichen.
 * `worte`: siehe kalenderTexte.js, `bereich`: Zeitraum des Kalenders (kalender.js).
 */

const TAG = 1440;
const MINUTEN_SCHRITT = 5;
const MINUTEN_HOECHSTENS = 240;
const NAME_HOECHSTENS = 60;

const zeitfeld = (minuten) => ({ tag: tagVon(minuten), text: uhrzeitAusMinuten(minuten - tagVon(minuten) * TAG) });
/** Minuten im Plan, null ohne Uhrzeit im Feld */
const ausZeitfeld = ({ tag, text }) => {
  const minuten = minutenAusUhrzeit(text);
  return minuten === null ? null : tag * TAG + minuten;
};

/** Uhrzeit, dazu der Tag, wenn der Kalender über mehrere geht oder sie nicht am Tag des Essens liegt */
function ZeitFeld({ name, wert, tage, bereich, worte, onAendern }) {
  const id = useId();
  const zurWahl = tage.includes(wert.tag) ? tage : [...tage, wert.tag].sort((a, b) => a - b);
  const beimTippen = (text) => {
    const minuten = minutenAusUhrzeit(text);
    // Wer den Vortag gewählt hat, bleibt dort
    onAendern({ text, tag: (minuten === null || wert.tag < 0 ? null : tagDerUhrzeit(bereich, minuten)) ?? wert.tag });
  };
  return (
    <div className="ablauf-feld">
      <label className="ablauf-feld-name" htmlFor={id}>{name}</label>
      <div className="ablauf-feld-zeile">
        {zurWahl.length > 1 && (
          <select value={wert.tag} aria-label={worte.tKalender('tag')} onChange={(event) => onAendern({ ...wert, tag: Number(event.target.value) })}>
            {zurWahl.map((tag) => <option key={tag} value={tag}>{worte.tagMitDatum(tag)}</option>)}
          </select>
        )}
        <input id={id} type="time" value={wert.text} onChange={(event) => beimTippen(event.target.value)} />
      </div>
    </div>
  );
}

function Wahl({ name, optionen, wert, onWaehlen }) {
  const id = useId();
  return (
    <div className="ablauf-feld">
      <p id={id} className="ablauf-feld-name">{name}</p>
      <AuswahlGruppe aria-labelledby={id} optionen={optionen} wert={wert} onWaehlen={onWaehlen} />
    </div>
  );
}

/**
 * @param {object} props
 * @param {object} props.eintrag - baueEintraege
 * @param {Array<object>} props.schritte - was dazugehört (baueSchritte)
 * @param {number|null} props.person - 0 oder 1, wenn zwei kochen und einer davon es macht
 * @param {number[]} props.tage - Tage zur Wahl
 * @param {{von: number, bis: number}} props.bereich
 * @param {boolean} props.aenderbar
 * @param {string|null} props.hinweis - warum es sich gerade nicht ändern lässt
 * @param {{minuten: number, laeuftSeit: number}|null} props.stand - dauerStand (AblaufDauer.js). Läuft der Schritt schon, bleibt sein
 *   Beginn stehen, und nur die Dauer ist noch zu ändern; null: auch die nicht
 * @param {object|null} props.berechnet - useAblaufKalender
 * @param {boolean} props.darfMerken - siehe DauerFeld
 * @param {function(object): Promise<object|null>} props.spielraum - useAblaufKalender
 * @param {function({von: number, person: number|null, minuten: number|null, merken: boolean}): void} props.onUebernehmen
 * @param {function(): void} props.onLoesen
 * @param {function(): void} props.onClose
 */
export function SchrittSheet({ eintrag, schritte, person, tage, bereich, aenderbar, hinweis, stand, berechnet, darfMerken, spielraum, worte, onUebernehmen, onLoesen, onClose }) {
  const { tKalender: t, zeit, uhrMitTag, dauer, titelVon, kurz } = worte;
  const { wen, zeile, gericht } = eintrag;
  const [beginn, setBeginn] = useState(() => zeitfeld(eintrag.von));
  const [wer, setWer] = useState(person);
  const [dauerWert, setDauerWert] = useState({ minuten: stand?.minuten ?? null, merken: false });
  const [spanne, setSpanne] = useState(null);
  const [fehler, setFehler] = useState(null);
  const von = ausZeitfeld(beginn);
  const laeuft = stand?.laeuftSeit > 0;

  useEffect(() => {
    let abgebrochen = false;
    if (aenderbar && !laeuft) spielraum(wen).then((neu) => { if (!abgebrochen) setSpanne(neu); });
    return () => { abgebrochen = true; };
  }, [aenderbar, laeuft, spielraum, wen]);

  const uebernehme = () => {
    // Wie weit er rücken kann, gilt nur für die bisherige Dauer
    const andereDauer = dauerWert.minuten !== (stand?.minuten ?? null);
    if (spanne && !andereDauer && von !== eintrag.von && (von < spanne.ab || von > spanne.bis)) setFehler(grenzeText(spanne, von < spanne.ab ? 'ab' : 'bis', worte, beginn.tag));
    else onUebernehmen({ von, person: wer, ...dauerWert });
  };
  // Name und Gericht stehen schon oben im Fenster
  const werkzeug = { ...worte, titelVon: (id) => (id === gericht ? null : titelVon(id)) };
  const moeglich = ({ ab, bis }) => {
    const fruehestens = Math.max(ab, bereich.von);
    return t('moeglich', { von: tagVon(fruehestens) === tagVon(bis) ? zeit(fruehestens) : uhrMitTag(fruehestens), bis: uhrMitTag(bis, beginn.tag) });
  };
  const eigener = schritte.find((schritt) => schritt.von === eintrag.von && (schritt.art === 'vorheizen') === (eintrag.art === 'vorheizen'));
  const text = eigener && schrittText(eigener, werkzeug);
  const weitere = schritte.filter((schritt) => schritt !== eigener);

  return (
    <UntenSheet
      titel={terminName(eintrag, worte)}
      onClose={onClose}
      className="ablauf-sheet"
      fuss={aenderbar && (
        <div className="ablauf-sheet-knoepfe">
          {eintrag.fest && !laeuft && <Button onClick={onLoesen}>{t('loesen')}</Button>}
          <Button variant="primary" disabled={von === null || (stand !== null && !dauerGueltig(dauerWert, stand.laeuftSeit))} onClick={uebernehme}>{t('uebernehmen')}</Button>
        </div>
      )}
    >
      {titelVon(gericht) && <p className="ablauf-sheet-gericht">{titelVon(gericht)}</p>}
      {eintrag.art !== 'schritt' && <p className="ablauf-sheet-text">{t('gehoertZu', { schritt: kurz(eintrag.abschnitt) })}</p>}
      {text && <p className="ablauf-sheet-text">{[text.dauer ?? t('vonBis', { von: zeit(eintrag.von), bis: uhrMitTag(eintrag.bis) }), ...text.details].join(' · ')}</p>}
      {zeile.puffer > 0 && <p className="ablauf-sheet-text">{t('reserve', { dauer: dauer(zeile.puffer) })}</p>}
      {text?.hinweise.map((satz) => <p key={satz} className="ablauf-sheet-text ablauf-sheet-wichtig">{satz}</p>)}
      {aenderbar && stand && (
        <DauerFeld
          wert={dauerWert}
          onAendern={(teile) => { setDauerWert((bisher) => ({ ...bisher, ...teile })); setFehler(null); }}
          berechnet={berechnet}
          laeuftSeit={stand.laeuftSeit}
          darfMerken={darfMerken}
        />
      )}
      {aenderbar && !laeuft && (
        <>
          <ZeitFeld name={t('beginn')} wert={beginn} tage={tage} bereich={bereich} worte={worte} onAendern={(neu) => { setBeginn(neu); setFehler(null); }} />
          {fehler
            ? <p className="ablauf-sheet-fehler" role="alert">{fehler}</p>
            : spanne && <p className="ablauf-feld-hilfe">{moeglich(spanne)}</p>}
          {eintrag.fest && <p className="ablauf-feld-hilfe">{t('festText')}</p>}
          {person !== null && (
            <Wahl name={t('wer')} optionen={[0, 1].map((nr) => ({ wert: nr, label: t('person', { nr: nr + 1 }) }))} wert={wer} onWaehlen={setWer} />
          )}
        </>
      )}
      {hinweis && <p className="ablauf-sheet-text">{hinweis}</p>}
      {weitere.length > 0 && (
        <ol className="ablauf-schritte ablauf-sheet-schritte">
          {weitere.map((schritt) => <AblaufSchritt key={schritt.id} schritt={schritt} werkzeug={werkzeug} />)}
        </ol>
      )}
    </UntenSheet>
  );
}

/** Beginn für ein Ereignis zwischen zwei Gängen: nach dem, auf den die längste Pause folgt, sonst nach dem letzten. */
function zwischenDenGaengen(gaenge, minuten) {
  const pausen = gaenge.map(({ tischBis }, i) => ({ ab: tischBis, dauer: (gaenge[i + 1]?.beginn ?? tischBis) - tischBis }));
  const laengste = [...pausen].sort((a, b) => b.dauer - a.dauer)[0];
  const { ab } = laengste.dauer >= minuten + 20 ? laengste : pausen[pausen.length - 1];
  return Math.ceil((ab + 10) / MINUTEN_SCHRITT) * MINUTEN_SCHRITT;
}

/** Vorschläge, passend zu den Uhrzeiten des Menüs. `fertig`: Der Planer sucht davor eine Lücke. */
function vorlagen(gaenge) {
  const erster = gaenge[0].beginn;
  return [
    { name: 'tischDecken', minuten: 20, personen: 1, unterbrechbar: true, fertig: erster - 30 },
    { name: 'getraenke', minuten: 10, personen: 1, unterbrechbar: true, fertig: erster - 150 },
    { name: 'duschen', minuten: 30, personen: 1, unterbrechbar: false, fertig: erster - 30 },
    { name: 'gaeste', minuten: 15, personen: 0, unterbrechbar: false, beginn: erster - 30 },
    { name: 'geschenke', minuten: 45, personen: 2, unterbrechbar: false, beginn: zwischenDenGaengen(gaenge, 45) },
  ];
}

const neueKennung = () => `x${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/**
 * @param {object} props
 * @param {object|null} props.ereignis - null: ein neues
 * @param {number} [props.von] - Beginn für ein neues, wenn jemand dafür in den Kalender getippt hat
 * @param {object} props.plan
 * @param {Array<object>} props.eintraege - baueEintraege
 * @param {number[]} props.tage
 * @param {{von: number, bis: number}} props.bereich
 * @param {boolean} props.aenderbar
 * @param {string|null} props.hinweis
 * @param {boolean} props.rechnet
 * @param {function(object): Promise<object|null>} props.onUebernehmen - Antwort wie `verschiebe` in useAblaufKalender
 * @param {function(object, object): void} props.onFertig - nach einer anderen Uhrzeit, die der Planer angeboten hat
 * @param {function(object): void} props.onLoeschen
 * @param {function(): void} props.onClose
 */
export function EreignisSheet({ ereignis, von: getippt, plan, eintraege, tage, bereich, aenderbar, hinweis, rechnet, worte, onUebernehmen, onFertig, onLoeschen, onClose }) {
  const { t, tKalender, uhrMitTag, dauer } = worte;
  const nameId = useId();
  const fertigRef = useRef(null);
  const gaenge = [...plan.gaenge].sort((a, b) => a.beginn - b.beginn);
  const [werte, setWerte] = useState(() => {
    const { name = '', minuten = 20, personen = 1, unterbrechbar = false } = ereignis || {};
    const fertig = ereignis?.bis ?? gaenge[0].beginn - 30;
    const beginn = ereignis ? ereignis.von ?? zeileVonEreignis(plan, ereignis.id)?.von : getippt;
    return {
      name, minuten, personen, unterbrechbar,
      sucht: ereignis ? ereignis.von === null : getippt === undefined,
      beginn: zeitfeld(beginn ?? fertig - minuten),
      fertig: zeitfeld(fertig),
    };
  });
  const [absage, setAbsage] = useState(null); // { text, nimm }
  const aendere = (teile) => { setWerte((bisher) => ({ ...bisher, ...teile })); setAbsage(null); };

  const zuZweit = plan.personen === 2;
  const sucht = werte.sucht && werte.personen > 0;
  const zeitpunkt = ausZeitfeld(sucht ? werte.fertig : werte.beginn);
  const titel = ereignis ? ereignis.name || t('ereignis') : tKalender('neuesEreignis');
  const vergeben = new Set((plan.ereignisse || []).map(({ name }) => name));

  const nimmVorlage = ({ name, minuten, personen, unterbrechbar, beginn, fertig }) => {
    aendere({
      name: tKalender(name), minuten, personen: zuZweit ? personen : Math.min(personen, 1), unterbrechbar,
      ...(getippt === undefined ? {
        sucht: fertig !== undefined,
        ...(fertig === undefined ? { beginn: zeitfeld(beginn) } : { fertig: zeitfeld(fertig) }),
      } : {}),
    });
    // Die Vorschläge verschwinden, sobald etwas dasteht; meist passt dann alles
    fertigRef.current?.focus({ preventScroll: true });
  };

  const sende = async (event) => {
    event.preventDefault();
    if (zeitpunkt === null || rechnet) return;
    const { minuten, personen } = werte;
    const neu = {
      id: ereignis?.id ?? neueKennung(), name: werte.name.trim(), minuten, personen, unterbrechbar: personen > 0 && werte.unterbrechbar,
      von: sucht ? null : zeitpunkt, bis: sucht ? zeitpunkt : null,
    };
    const inzwischen = () => setAbsage({ text: tKalender('inzwischen'), nimm: [] });
    const antwort = await onUebernehmen(neu);
    if (!antwort) {
      inzwischen();
      return;
    }
    if (antwort.ok) return;
    const eintrag = { id: `e|${neu.id}`, art: 'ereignis', ereignis: neu, von: zeitpunkt, bis: zeitpunkt + minuten };
    setAbsage({
      text: sucht
        ? tKalender('keineLuecke', { zeit: uhrMitTag(zeitpunkt), dauer: dauer(minuten) })
        : tKalender('umDieseZeit', { zeit: uhrMitTag(zeitpunkt), grund: grundText(antwort.grund, { eintrag, von: zeitpunkt, eintraege }, worte) }),
      nimm: antwort.nimm.map((statt) => ({
        von: statt.von,
        tun: () => {
          const getan = statt.uebernimm();
          if (getan) onFertig(neu, getan);
          else inzwischen();
        },
      })),
    });
  };

  const formular = `${nameId}-formular`;
  return (
    <UntenSheet
      titel={titel}
      onClose={onClose}
      className="ablauf-sheet"
      fuss={aenderbar && (
        <div className="ablauf-sheet-knoepfe">
          <Button ref={fertigRef} variant="primary" type="submit" form={formular} loading={rechnet} disabled={zeitpunkt === null}>
            {rechnet ? t('rechnet') : tKalender(ereignis ? 'uebernehmen' : 'hinzufuegen')}
          </Button>
        </div>
      )}
    >
      {hinweis && <p className="ablauf-sheet-text">{hinweis}</p>}
      {aenderbar && (
        <form id={formular} noValidate onSubmit={sende}>
          <div className="ablauf-feld">
            <label className="ablauf-feld-name" htmlFor={nameId}>{tKalender('was')}</label>
            <div className="ablauf-feld-zeile">
              <input id={nameId} type="text" autoComplete="off" maxLength={NAME_HOECHSTENS} value={werte.name} onChange={(event) => aendere({ name: event.target.value })} />
              {ereignis && <DeleteRowButton itemName={titel} onClick={() => onLoeschen(ereignis)} />}
            </div>
          </div>
          {!ereignis && werte.name === '' && (
            <ul className="ablauf-vorschlaege" aria-label={tKalender('vorschlaege')}>
              {vorlagen(gaenge).filter(({ name }) => !vergeben.has(tKalender(name))).map((vorlage) => (
                <li key={vorlage.name}>
                  <button type="button" className="ablauf-vorschlag" onClick={() => nimmVorlage(vorlage)}>{tKalender(vorlage.name)}</button>
                </li>
              ))}
            </ul>
          )}
          <div className="ablauf-feld">
            <p className="ablauf-feld-name">{tKalender('wieLange')}</p>
            <div className="ablauf-feld-dauer">
              <RowIconButton label={tKalender('kuerzer')} disabled={werte.minuten <= MINUTEN_SCHRITT} onClick={() => aendere({ minuten: Math.max(MINUTEN_SCHRITT, werte.minuten - MINUTEN_SCHRITT) })}><MinusIcon /></RowIconButton>
              <output className="ablauf-feld-minuten">{dauer(werte.minuten)}</output>
              <RowIconButton label={tKalender('laenger')} disabled={werte.minuten >= MINUTEN_HOECHSTENS} onClick={() => aendere({ minuten: Math.min(MINUTEN_HOECHSTENS, werte.minuten + MINUTEN_SCHRITT) })}><PlusIcon /></RowIconButton>
            </div>
          </div>
          <Wahl
            name={tKalender('wer')}
            optionen={[{ wert: 1, label: tKalender('einePerson') }, ...(zuZweit ? [{ wert: 2, label: tKalender('beide') }] : []), { wert: 0, label: tKalender('niemand') }]}
            wert={zuZweit ? werte.personen : Math.min(werte.personen, 1)}
            onWaehlen={(personen) => aendere({ personen })}
          />
          {werte.personen > 0 && (
            <Wahl
              name={tKalender('wann')}
              optionen={[{ wert: true, label: tKalender('lueckeSuchen') }, { wert: false, label: tKalender('festeUhrzeit') }]}
              wert={werte.sucht}
              onWaehlen={(neu) => aendere({ sucht: neu })}
            />
          )}
          <ZeitFeld
            name={tKalender(sucht ? 'fertigBis' : 'beginn')}
            wert={sucht ? werte.fertig : werte.beginn}
            tage={tage}
            bereich={bereich}
            worte={worte}
            onAendern={(neu) => aendere(sucht ? { fertig: neu } : { beginn: neu })}
          />
          {sucht && <p className="ablauf-feld-hilfe">{tKalender('lueckeHilfe')}</p>}
          {werte.personen > 0 && (
            <label className="ablauf-feld-haken">
              <input type="checkbox" checked={werte.unterbrechbar} onChange={(event) => aendere({ unterbrechbar: event.target.checked })} />
              <span className="ablauf-feld-haken-text">{tKalender('unterbrechen')}</span>
            </label>
          )}
          {absage && (
            <div className="ablauf-sheet-fehler" role="alert">
              <p className="ablauf-sheet-absage">{absage.text}</p>
              {absage.nimm.length > 0 && (
                <div className="ablauf-knoepfe">
                  {absage.nimm.map(({ von, tun }) => <Button key={von} onClick={tun}>{tKalender('nehmen', { zeit: uhrMitTag(von) })}</Button>)}
                </div>
              )}
            </div>
          )}
        </form>
      )}
    </UntenSheet>
  );
}
