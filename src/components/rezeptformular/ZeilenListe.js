import React, { useState } from 'react';
import { useTexte } from '../../contexts/SpracheContext';
import useButtonIcons from '../../hooks/useButtonIcons';
import rezeptformularTexte from '../../i18n/texte/rezeptformular';
import Button from '../Button';
import KnopfSymbol from '../icons/KnopfSymbol';
import ZiehListe from '../ZiehListe';
import Zeile from './Zeile';

const TEXTE = {
  ingredient: { titel: 'zutaten', emojis: 'emojisAusZutaten', hinzufuegen: 'zutatHinzufuegen' },
  step: { titel: 'zubereitungsschritte', emojis: 'emojisAusSchritten', hinzufuegen: 'schrittHinzufuegen' },
};

/**
 * Die Zutaten oder die Schritte, zum Ausfüllen, Umsortieren und Löschen.
 *
 * @param {object} props
 * @param {'ingredient'|'step'} props.art
 * @param {Array<object>} props.zeilen
 * @param {Array<number>} [props.nummern] - je Zeile; ohne zählt jede
 * @param {object} props.aktionen - aus zeilenAktionen
 * @param {function(number, string): void} [props.onSchreibe]
 * @param {function(): void} [props.onTippe] - nur am Beispiel der Einführung (Beispielzeile.js), siehe Zeile.js
 * @param {React.ReactNode} [props.fehler] - Meldung, wenn nichts ausgefüllt ist
 * @param {React.ReactNode} [props.children] - weitere Knöpfe neben der Überschrift
 */
export default function ZeilenListe({ art, zeilen, nummern, aktionen, onSchreibe = aktionen.schreibe, onTippe, fehler, children }) {
  const t = useTexte(rezeptformularTexte);
  const { icon } = useButtonIcons();
  const [offeneZeile, setOffeneZeile] = useState(null); // die Zeile, die nach dem Wischen ihren Löschknopf zeigt
  const texte = TEXTE[art];
  const ids = zeilen.map((_, index) => `${art}-${index}`);

  return (
    <div className="form-section">
      <div className="section-header">
        <h3>{t(texte.titel)}</h3>
        <div className="section-header-actions">
          {children}
          {aktionen.hatEmojis && <Button onClick={aktionen.entferneEmojis} title={t(texte.emojis)}>{t('emojisEntfernen')}</Button>}
        </div>
      </div>
      {fehler}
      <ZiehListe ids={ids} onVerschiebe={(gezogen, ziel) => aktionen.verschiebe(ids.indexOf(gezogen), ids.indexOf(ziel))} fingerHaelt>
        {zeilen.map((zeile, index) => (
          <Zeile
            key={ids[index]}
            id={ids[index]}
            art={art}
            zeile={zeile}
            nummer={nummern ? nummern[index] : index + 1}
            loeschIcon={icon('swipeDelete')}
            offen={zeile === offeneZeile}
            onOffen={(sichtbar) => setOffeneZeile((jetzt) => (jetzt === zeile || sichtbar ? sichtbar && zeile : jetzt))}
            onSchreibe={(text) => onSchreibe(index, text)}
            onTippe={onTippe}
            onWechsleArt={() => aktionen.wechsleArt(index)}
            onEntferne={() => aktionen.entferne(zeile)}
          />
        ))}
      </ZiehListe>
      <button
        type="button"
        className="add-item-button"
        onClick={aktionen.ergaenze}
        title={t(texte.hinzufuegen)}
        aria-label={t(texte.hinzufuegen)}
      >
        <KnopfSymbol icon={icon('addIngredient')} alt={t(texte.hinzufuegen)} className="button-icon-image" draggable="false" />
      </button>
    </div>
  );
}
