import { useEffect, useState } from 'react';
import { ausZeitfeld, Wahl, zeitfeld, ZeitFeld } from './AblaufFelder';
import AblaufSchritt from './AblaufSchritt';
import { DauerFeld, dauerGueltig } from './AblaufDauer';
import Button from './Button';
import UntenSheet from './UntenSheet';
import { grenzeText, terminName } from '../utils/ablauf/kalenderTexte';
import { tagVon } from '../utils/ablauf/planAnsicht';
import { schrittText } from '../utils/ablauf/planTexte';
import './AblaufSheets.css';

/**
 * Das Fenster zu einem Schritt des Plans im Kalender des Ablaufs (AblaufKalender.js); das zu einer eigenen Aufgabe steht in
 * AblaufAufgabe.js. Über die Uhrzeit darin lässt sich alles, was mit dem Finger geht, auch ohne Ziehen erreichen.
 * `worte`: siehe kalenderTexte.js, `bereich`: Zeitraum des Kalenders (kalender.js).
 */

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
