import { useEffect, useMemo, useState } from 'react';
import Button from './Button';
import UntenSheet from './UntenSheet';
import { baueSchritte } from '../utils/ablauf/planAnsicht';
import './AblaufSheets.css';

/**
 * „Am Vortag vorbereiten“ (Abendplaner, Tracker docs/vorhaben/abendplaner.md): je Rezept ein Haken, darunter, was dann schon am
 * Vortag gemacht wird. Ist der vorbei, steht dort, was davon als fertig gilt; wer etwas nicht geschafft hat, nimmt den Haken weg.
 *
 * @param {object} props
 * @param {object|null} props.plan
 * @param {string[]} props.vortag - bisherige Auswahl
 * @param {boolean} props.vorbei - lässt sich für den Vortag nichts mehr planen?
 * @param {function(): Promise<Array<object>>} props.laden - ladeVortagAuswahl (useMenueAblauf)
 * @param {object} props.werkzeug - siehe planTexte.js
 * @param {function({vortag: string[], weg: string[]}): void} props.onUebernehmen - nur, wenn sich etwas geändert hat
 * @param {function(): void} props.onClose
 */
export default function VortagSheet({ plan, vortag, vorbei, laden, werkzeug, onUebernehmen, onClose }) {
  const { t, dauer, kurz, titelVon } = werkzeug;
  const amVortag = useMemo(() => {
    const jeRezept = new Map();
    if (vorbei) baueSchritte(plan).filter(({ art, von }) => art === 'arbeit' && von < 0).forEach(({ gericht, abschnitt }) => jeRezept.set(gericht, [...(jeRezept.get(gericht) ?? []), kurz(abschnitt)]));
    return [...jeRezept].map(([id, schritte]) => ({ id, text: schritte.join(', ') }));
  }, [plan, vorbei, kurz]);
  const [auswahl, setAuswahl] = useState(null); // auswahlFuerVortag; null: noch nicht geladen
  const [fehler, setFehler] = useState(false);
  const [gewaehlt, setGewaehlt] = useState(() => new Set(vorbei ? amVortag.map(({ id }) => id) : vortag));

  useEffect(() => {
    let abgebrochen = false;
    if (!vorbei) laden().then((neu) => { if (!abgebrochen) setAuswahl(neu); }, () => { if (!abgebrochen) setFehler(true); });
    return () => { abgebrochen = true; };
  }, [laden, vorbei]);

  const summe = (arbeit) => arbeit.reduce((minuten, schritt) => minuten + schritt.minuten, 0);
  const haeltSich = (auswahl ?? []).filter(({ arbeit }) => arbeit.length > 0);
  const zeilen = vorbei ? amVortag : haeltSich.map(({ id, arbeit }) => (
    { id, text: t('vortagArbeit', { dauer: dauer(summe(arbeit)), schritte: arbeit.map(({ abschnitt }) => kurz(abschnitt)).join(', ') }) }));
  const angehakt = zeilen.map(({ id }) => id).filter((id) => gewaehlt.has(id));
  // Zwei Rezepte können denselben Schritt brauchen, er zählt einmal
  const arbeit = new Map(haeltSich.filter(({ id }) => gewaehlt.has(id)).flatMap((rezept) => rezept.arbeit.map((schritt) => [schritt.kennung, schritt])));
  const spaeter = (auswahl ?? []).filter((rezept) => rezept.arbeit.length === 0).map(({ id }) => titelVon(id)).filter(Boolean);
  const bereit = vorbei || auswahl !== null;

  const schalte = (id) => setGewaehlt((bisher) => {
    const neu = new Set(bisher);
    if (!neu.delete(id)) neu.add(id);
    return neu;
  });
  const uebernehme = () => {
    const vorher = vorbei ? zeilen.map(({ id }) => id) : vortag;
    const weg = vorher.filter((id) => !angehakt.includes(id));
    onClose();
    if (weg.length > 0 || angehakt.some((id) => !vorher.includes(id))) onUebernehmen({ vortag: vorbei ? vortag.filter((id) => !weg.includes(id)) : angehakt, weg });
  };

  return (
    <UntenSheet
      titel={t(vorbei ? 'vortagFertigTitel' : 'vortagKnopf')}
      onClose={onClose}
      className="ablauf-sheet"
      fuss={bereit && zeilen.length > 0 && (
        <div className="ablauf-sheet-knoepfe"><Button variant="primary" onClick={uebernehme}>{t('vortagUebernehmen')}</Button></div>
      )}
    >
      {!bereit && !fehler && <p className="ablauf-sheet-text" role="status">{t('laedt')}</p>}
      {fehler && <p className="ablauf-sheet-fehler" role="alert">{t('fehlerLaden')}</p>}
      {bereit && <p className="ablauf-sheet-text">{t(vorbei ? 'vortagFertigText' : zeilen.length > 0 ? 'vortagText' : 'vortagKeins')}</p>}
      {zeilen.length > 0 && (
        <ul className="ablauf-vortag-liste">
          {zeilen.map(({ id, text }) => (
            <li key={id}>
              <label className="ablauf-feld-haken">
                <input type="checkbox" checked={gewaehlt.has(id)} onChange={() => schalte(id)} />
                <span className="ablauf-feld-haken-text">
                  <span className="ablauf-vortag-rezept">{titelVon(id)}</span>
                  <span className="ablauf-vortag-schritte">{text}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}
      {arbeit.size > 0 && <p className="ablauf-sheet-text ablauf-vortag-summe">{t('vortagSumme', { dauer: dauer(summe([...arbeit.values()])) })}</p>}
      {zeilen.length > 0 && spaeter.length > 0 && <p className="ablauf-feld-hilfe">{t('vortagSpaeter', { liste: spaeter.join(', ') })}</p>}
    </UntenSheet>
  );
}
