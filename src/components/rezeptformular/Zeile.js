import React, { useEffect, useRef, useState } from 'react';
import { useTexte } from '../../contexts/SpracheContext';
import useLangerDruck from '../../hooks/useLangerDruck';
import useSwipeToDelete from '../../hooks/useSwipeToDelete';
import rezeptformularTexte from '../../i18n/texte/rezeptformular';
import { isBase64Image } from '../../utils/imageUtils';
import { decodeRecipeLink } from '../../utils/recipeLinks';
import DeleteRowButton from '../DeleteRowButton';
import TrashIcon from '../icons/TrashIcon';
import { useZiehZeile } from '../ZiehListe';

const TEXTE = {
  ingredient: { name: 'zutat', nummer: 'zutatNummer', loeschen: 'zutatLoeschen', verschieben: 'zutatVerschieben', formatieren: 'alsZutat' },
  step: { name: 'schritt', nummer: 'schrittNummer', loeschen: 'schrittLoeschen', verschieben: 'schrittVerschieben', formatieren: 'alsSchritt' },
};

/** Zwei Gesten auf demselben Feld: Jedes Ereignis geht an beide */
const zusammen = (eine, andere) => ({
  ...eine,
  ...andere,
  ...Object.fromEntries(Object.keys(eine).filter((name) => andere[name]).map((name) => [name, (e) => {
    eine[name](e);
    andere[name](e);
  }])),
});

/**
 * Eine Zutat, ein Schritt oder eine Zwischenüberschrift. Löschen am Rechner mit dem Knopf, auf dem Handy mit Linksswipe; langer Druck oder
 * Rechtsklick macht aus der Zeile eine Überschrift und umgekehrt.
 *
 * @param {object} props
 * @param {string} props.id - für ZiehListe
 * @param {'ingredient'|'step'} props.art
 * @param {object} props.zeile
 * @param {number} props.nummer
 * @param {string} [props.loeschIcon] - statt des Papierkorbs beim Wischen
 * @param {boolean} props.offen - Löschknopf nach dem Wischen zu sehen
 * @param {function(boolean): void} props.onOffen
 * @param {function(string): void} props.onSchreibe
 * @param {function(): void} [props.onTippe] - Die Zeile ist ein Beispiel der Einführung (Beispielzeile.js): Sie lässt sich wischen und
 *   antippen, aber nicht ausfüllen, und ein langer Druck bewirkt nichts
 * @param {function(): void} props.onWechsleArt
 * @param {function(): void} props.onEntferne
 */
export default function Zeile({ id, art, zeile, nummer, loeschIcon, offen, onOffen, onSchreibe, onTippe, onWechsleArt, onEntferne }) {
  const t = useTexte(rezeptformularTexte);
  const texte = TEXTE[art];
  const ueberschrift = zeile.type === 'heading';
  // Statt des gespeicherten Verweises steht der Name des verlinkten Rezepts da
  const link = art === 'ingredient' && !ueberschrift ? decodeRecipeLink(zeile.text) : null;
  const text = link ? [link.quantityPrefix, link.recipeName].filter(Boolean).join(' ') : zeile.text;

  const { ref, style, griff, isDragging } = useZiehZeile(id);
  const { offset, isDeleteVisible, reset, handlers } = useSwipeToDelete({ isDeleteVisible: offen, onDeleteVisibleChange: onOffen });
  const [menue, setMenue] = useState(null); // Lage des Felds, solange das Menü daneben offen ist
  const { binden } = useLangerDruck((_, { rect }) => setMenue(rect));
  // Am Beispiel bekommt das Feld auch nach einem Tipp keinen Fokus: Es gibt nichts zu schreiben
  const gesten = onTippe
    ? { ...handlers, readOnly: true, onMouseDown: (e) => e.preventDefault(), onClick: onTippe }
    : zusammen(binden(zeile), handlers);

  // Schritte wachsen mit ihrem Text
  const feld = useRef(null);
  const Feld = art === 'step' ? 'textarea' : 'input';
  useEffect(() => {
    if (art !== 'step') return;
    feld.current.style.height = 'auto';
    feld.current.style.height = `${feld.current.scrollHeight}px`;
  }, [art, text]);

  const klasse = [
    'form-list-item', isDragging && 'dragging', ueberschrift && 'heading-item', offset < 0 && 'swipe-delete-active', onTippe && 'beispiel',
  ];
  return (
    <div ref={ref} style={style} className={klasse.filter(Boolean).join(' ')}>
      <div className="swipe-delete-background" aria-hidden={!isDeleteVisible}>
        {isDeleteVisible && (
          <button
            type="button"
            className="swipe-delete-action"
            onClick={() => {
              reset();
              onEntferne();
            }}
            aria-label={t(ueberschrift ? 'ueberschriftLoeschen' : texte.loeschen)}
          >
            {isBase64Image(loeschIcon) ? (
              <img src={loeschIcon} alt="" className="swipe-delete-icon-image" draggable="false" />
            ) : (
              <span className="swipe-delete-icon-text">{loeschIcon || <TrashIcon />}</span>
            )}
          </button>
        )}
      </div>
      <div
        className="input-wrapper has-drag-handle"
        style={{ transform: `translateX(${offset}px)`, transition: isDragging ? style.transition : 'transform 0.15s ease' }}
      >
        <Feld
          ref={feld}
          {...(art === 'step' ? { rows: ueberschrift ? 1 : 2 } : { type: 'text', readOnly: Boolean(link) })}
          value={text}
          onChange={(e) => onSchreibe(e.target.value)}
          placeholder={ueberschrift ? t('zwischenueberschrift') : t(texte.nummer, { nummer })}
          className={[ueberschrift && 'heading-input', link && 'recipe-link-input'].filter(Boolean).join(' ')}
          title={link ? t('verlinktesRezept', { name: link.recipeName }) : undefined}
          {...gesten}
        />
        <button type="button" className="drag-handle" {...griff} aria-label={t(texte.verschieben)}>⋮⋮</button>
      </div>
      <div className="form-list-item-delete-col">
        <DeleteRowButton itemName={text || t(ueberschrift ? 'ueberschrift' : texte.name)} onClick={onEntferne} />
      </div>
      {menue && (
        <>
          <div className="context-menu-backdrop" onClick={() => setMenue(null)} />
          <div className="ingredient-context-menu" style={{ top: menue.top, right: window.innerWidth - menue.right }}>
            <button
              type="button"
              onClick={() => {
                onWechsleArt();
                setMenue(null);
              }}
            >
              {t(ueberschrift ? texte.formatieren : 'alsUeberschrift')}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
