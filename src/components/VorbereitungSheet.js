import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Wahl } from './AblaufFelder';
import Button from './Button';
import UntenSheet from './UntenSheet';
import { TAGE_HOECHSTENS, tageUebrig, zeilenVergangenerTage } from '../utils/ablauf/vortag';
import './AblaufSheets.css';

const summe = (arbeit) => arbeit.reduce((minuten, schritt) => minuten + schritt.minuten, 0);
const umgeschaltet = (menge, id) => {
  const neu = new Set(menge);
  if (!neu.delete(id)) neu.add(id);
  return neu;
};

/** Ein Rezept und darunter, was davon wann dran ist. Ohne `onSchalte` gibt es daran nichts zu wählen. */
function Rezept({ titel, zeilen, gewaehlt, onSchalte = null }) {
  const text = (
    <span className="ablauf-feld-haken-text">
      <span className="ablauf-vorbereitung-rezept">{titel}</span>
      {zeilen.map((zeile) => <span key={zeile} className="ablauf-vorbereitung-schritte">{zeile}</span>)}
    </span>
  );
  return (
    <li>
      {onSchalte ? <label className="ablauf-feld-haken"><input type="checkbox" checked={gewaehlt} onChange={onSchalte} />{text}</label> : <p className="ablauf-feld-haken">{text}</p>}
    </li>
  );
}

/**
 * „Vorbereitung“ (Abendplaner, Tracker docs/vorhaben/abendplaner.md): über wie viele Tage vor dem Essen sie geht, wie sich die Handarbeit
 * dann verteilt, und je Rezept ein Haken; ohne ihn bleibt es am Tag selbst. Sind solche Tage schon vorbei, steht darüber, was von dort als
 * fertig gilt; wer etwas nicht geschafft hat, nimmt den Haken weg.
 *
 * @param {object} props
 * @param {object|null} props.plan
 * @param {{tage: number, amTag: string[]}} props.vorbereitung - was gerade gilt (useMenueAblauf)
 * @param {number|null} props.jetzt - in den Minuten des Plans, wie beim Öffnen; null: Der Abend steht noch ganz bevor
 * @param {function(): Promise<function(object): Array<object>>} props.laden - ladeVorschau (useMenueAblauf)
 * @param {object} props.werkzeug - siehe planTexte.js
 * @param {function({vorbereitung: {tage: number, amTag: string[]}, fehlt: string[]}): void} props.onUebernehmen - nur, wenn sich etwas geändert hat
 * @param {function(): void} props.onClose
 */
export default function VorbereitungSheet({ plan, vorbereitung, jetzt: jetztGerade, laden, werkzeug, onUebernehmen, onClose }) {
  const { t, dauer, kurz, titelVon, tagMitDatum } = werkzeug;
  const [jetzt] = useState(jetztGerade); // Solange das Fenster offen ist, stehen dieselben Tage zur Wahl
  const uebrig = tageUebrig(TAGE_HOECHSTENS, jetzt);
  const angezeigt = Math.min(vorbereitung.tage, uebrig);
  const [tage, setTage] = useState(angezeigt);
  const [amTag, setAmTag] = useState(() => new Set(vorbereitung.amTag));
  const [fehlt, setFehlt] = useState(() => new Set());
  const [berechne, setBerechne] = useState(null); // aus `laden`; null: noch nicht da
  const [fehler, setFehler] = useState(false);

  useEffect(() => {
    let abgebrochen = false;
    if (uebrig > 0) laden().then((neu) => { if (!abgebrochen) setBerechne(() => neu); }, () => { if (!abgebrochen) setFehler(true); });
    return () => { abgebrochen = true; };
  }, [laden, uebrig]);

  const fertig = useMemo(() => {
    const jeRezept = new Map();
    for (const { gericht, abschnitt } of zeilenVergangenerTage(plan?.zeilen ?? [], jetzt).filter(({ art }) => art === 'abschnitt')) {
      jeRezept.set(gericht, (jeRezept.get(gericht) ?? new Set()).add(abschnitt));
    }
    return [...jeRezept].map(([id, dort]) => {
      const schritte = [...dort].map((abschnitt) => plan.rezepte[id].abschnitte[abschnitt]);
      const mitHaenden = schritte.filter(({ haende, betreuung }) => haende || betreuung === 'dauernd');
      return { id, schritte: (mitHaenden.length > 0 ? mitHaenden : schritte).map(kurz).join(' · ') };
    });
  }, [plan, jetzt, kurz]);

  // Von den eingestellten Tagen sind vielleicht schon welche vorbei: Wer daran nichts ändert, behält sie alle
  const wahl = useMemo(
    () => ({ vorbereitung: { tage: tage === angezeigt ? vorbereitung.tage : tage, amTag: [...amTag] }, fehlt: [...fehlt] }),
    [tage, angezeigt, vorbereitung.tage, amTag, fehlt],
  );
  // Haken und Zahl springen sofort um, die Rechnung dazu kommt gleich danach
  const gerechnet = useDeferredValue(wahl);
  const vorschau = useMemo(() => berechne?.(gerechnet) ?? [], [berechne, gerechnet]);
  const tageDavor = Math.min(gerechnet.vorbereitung.tage, uebrig);

  const arbeit = vorschau.flatMap((rezept) => rezept.arbeit);
  const ersterTag = Math.min(-tageDavor, ...arbeit.map(({ tag }) => tag));
  const jeTag = Array.from({ length: 1 - ersterTag }, (_, i) => ersterTag + i).map((tag) => ({ tag, minuten: summe(arbeit.filter((x) => x.tag === tag)) }));
  const meiste = Math.max(1, ...jeTag.map(({ minuten }) => minuten));

  const zurWahl = vorschau.some((rezept) => rezept.zurWahl);
  const davor = vorschau.filter((rezept) => rezept.zurWahl || rezept.arbeit.some(({ tag }) => tag < 0));
  const nurAmTag = vorschau.filter((rezept) => rezept.arbeit.length > 0 && !davor.includes(rezept)).map(({ id }) => titelVon(id)).filter(Boolean);
  const zeilenVon = (rezept) => {
    const zeilen = jeTag.filter(({ tag }) => tag < 0).map(({ tag }) => ({ tag, seine: rezept.arbeit.filter((x) => x.tag === tag) })).filter(({ seine }) => seine.length > 0)
      .map(({ tag, seine }) => t('vorbereitungSchritte', { tag: tagMitDatum(tag), schritte: seine.map(({ abschnitt }) => kurz(abschnitt)).join(' · '), dauer: dauer(summe(seine)) }));
    return zeilen.length > 0 ? zeilen : [t('vorbereitungAmTag')];
  };

  const uebernehme = () => {
    const anders = tage !== angezeigt || amTag.size !== vorbereitung.amTag.length || vorbereitung.amTag.some((id) => !amTag.has(id));
    onClose();
    if (anders || fehlt.size > 0) onUebernehmen(wahl);
  };

  return (
    <UntenSheet
      titel={t('vorbereitung')}
      onClose={onClose}
      className="ablauf-sheet"
      fuss={(uebrig > 0 ? berechne !== null : fertig.length > 0) && (
        <div className="ablauf-sheet-knoepfe"><Button variant="primary" onClick={uebernehme}>{t('uebernehmen')}</Button></div>
      )}
    >
      {fertig.length > 0 && (
        <section className="ablauf-feld">
          <h3 className="ablauf-feld-name">{t('vorbereitungFertig')}</h3>
          <p className="ablauf-feld-hilfe">{t('vorbereitungFertigText')}</p>
          <ul className="ablauf-vorbereitung-liste">
            {fertig.map(({ id, schritte }) => <Rezept key={id} titel={titelVon(id)} zeilen={[schritte]} gewaehlt={!fehlt.has(id)} onSchalte={() => setFehlt((bisher) => umgeschaltet(bisher, id))} />)}
          </ul>
        </section>
      )}
      {uebrig > 0 && !berechne && (fehler
        ? <p className="ablauf-sheet-fehler" role="alert">{t('fehlerLaden')}</p>
        : <p className="ablauf-sheet-text" role="status">{t('laedt')}</p>)}
      {berechne && (
        <>
          <Wahl
            name={t('vorbereitungFrage')}
            optionen={Array.from({ length: uebrig + 1 }, (_, anzahl) => ({ wert: anzahl, label: anzahl === 0 ? t('vorbereitungKeinen') : String(anzahl) }))}
            wert={tage}
            onWaehlen={setTage}
          >
            <p className="ablauf-feld-hilfe">{t(tageDavor === 0 ? 'vorbereitungOhne' : zurWahl ? 'vorbereitungText' : 'vorbereitungNichts')}</p>
          </Wahl>
          <section className="ablauf-feld">
            <h3 className="ablauf-feld-name">{t('vorbereitungJeTag')}</h3>
            <ul className="ablauf-vorbereitung-tage">
              {jeTag.map(({ tag, minuten }) => (
                <li key={tag} style={{ '--anteil': minuten / meiste }}>
                  <span>{tag === 0 ? t('amTag') : tagMitDatum(tag)}</span>
                  <span className="ablauf-vorbereitung-dauer">{minuten > 0 ? dauer(minuten) : t('vorbereitungLeer')}</span>
                </li>
              ))}
            </ul>
          </section>
          {davor.length > 0 && (
            <section className="ablauf-feld">
              <h3 className="ablauf-feld-name">{t('vorbereitungRezepte')}</h3>
              <ul className="ablauf-vorbereitung-liste">
                {davor.map((rezept) => (
                  <Rezept
                    key={rezept.id}
                    titel={titelVon(rezept.id)}
                    zeilen={zeilenVon(rezept)}
                    gewaehlt={!amTag.has(rezept.id)}
                    onSchalte={rezept.zurWahl ? () => setAmTag((bisher) => umgeschaltet(bisher, rezept.id)) : null}
                  />
                ))}
              </ul>
              {nurAmTag.length > 0 && <p className="ablauf-feld-hilfe">{t('vorbereitungRest', { liste: nurAmTag.join(', ') })}</p>}
            </section>
          )}
        </>
      )}
    </UntenSheet>
  );
}
