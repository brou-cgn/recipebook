import { useId } from 'react';
import AuswahlGruppe from './AuswahlGruppe';
import { minutenAusUhrzeit, uhrzeitAusMinuten } from '../utils/ablauf/gangZeiten';
import { tagDerUhrzeit } from '../utils/ablauf/kalender';
import { tagVon } from '../utils/ablauf/planAnsicht';
import './AblaufSheets.css';

/** Felder, die in mehreren Fenstern zum Ablauf stehen (AblaufSheets.js, AblaufAufgabe.js). `worte`: siehe kalenderTexte.js */

const TAG = 1440;

/** Aus Minuten im Plan, was in einem ZeitFeld steht */
export const zeitfeld = (minuten) => ({ tag: tagVon(minuten), text: uhrzeitAusMinuten(minuten - tagVon(minuten) * TAG) });
/** Minuten im Plan, null ohne Uhrzeit im Feld */
export const ausZeitfeld = ({ tag, text }) => {
  const minuten = minutenAusUhrzeit(text);
  return minuten === null ? null : tag * TAG + minuten;
};

/**
 * Uhrzeit, dazu der Tag, wenn der Kalender über mehrere geht oder sie nicht am Tag des Essens liegt.
 * @param {object} props
 * @param {string} props.name
 * @param {boolean} [props.nurFeld] - der Name steht nicht darüber, nur für Screenreader da
 * @param {{tag: number, text: string}} props.wert
 * @param {number[]} props.tage - Tage zur Wahl
 * @param {{von: number, bis: number}} props.bereich - Zeitraum des Kalenders (kalender.js)
 */
export function ZeitFeld({ name, nurFeld = false, wert, tage, bereich, worte, onAendern }) {
  const id = useId();
  const zurWahl = tage.includes(wert.tag) ? tage : [...tage, wert.tag].sort((a, b) => a - b);
  const beimTippen = (text) => {
    const minuten = minutenAusUhrzeit(text);
    // Wer einen Tag davor gewählt hat, bleibt dort
    onAendern({ text, tag: (minuten === null || wert.tag < 0 ? null : tagDerUhrzeit(bereich, minuten)) ?? wert.tag });
  };
  const feld = (
    <div className="ablauf-feld-zeile">
      {zurWahl.length > 1 && (
        <select value={wert.tag} aria-label={worte.tKalender('tag')} onChange={(event) => onAendern({ ...wert, tag: Number(event.target.value) })}>
          {zurWahl.map((tag) => <option key={tag} value={tag}>{worte.tagMitDatum(tag)}</option>)}
        </select>
      )}
      <input id={id} type="time" aria-label={nurFeld ? name : undefined} value={wert.text} onChange={(event) => beimTippen(event.target.value)} />
    </div>
  );
  if (nurFeld) return feld;
  return (
    <div className="ablauf-feld">
      <label className="ablauf-feld-name" htmlFor={id}>{name}</label>
      {feld}
    </div>
  );
}

/** Eine Auswahl nebeneinander mit ihrem Namen darüber. `children` stehen darunter. */
export function Wahl({ name, optionen, wert, onWaehlen, children }) {
  const id = useId();
  return (
    <div className="ablauf-feld">
      <p id={id} className="ablauf-feld-name">{name}</p>
      <AuswahlGruppe aria-labelledby={id} optionen={optionen} wert={wert} onWaehlen={onWaehlen} />
      {children}
    </div>
  );
}
