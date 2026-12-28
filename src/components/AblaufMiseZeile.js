import { useState } from 'react';
import RowIconButton from './RowIconButton';
import PencilIcon from './icons/PencilIcon';
import TrashIcon from './icons/TrashIcon';
import useSwipeToDelete from '../hooks/useSwipeToDelete';
import { ohneZitat, TEXT_HOECHSTENS } from '../utils/ablauf/miseZeilen';
import { isBase64Image } from '../utils/imageUtils';
import { useTexte } from '../contexts/SpracheContext';
import allgemeinTexte from '../i18n/texte/allgemein';
import miseTexte from '../i18n/texte/ablaufMise';
import './DeleteRowButton.css'; // Grundlage der Wischfläche (.swipe-delete-…)

/** Enter und Verlassen des Felds übernehmen, Escape lässt alles, wie es war. Leer heißt: wieder wie von selbst, das steht dann blass im Feld */
function Eingabe({ name, vonSelbst, label, onFertig }) {
  const [text, setText] = useState(name);
  return (
    <input
      type="text"
      className="ablauf-mise-eingabe"
      aria-label={label}
      autoComplete="off"
      autoFocus
      enterKeyHint="done"
      maxLength={TEXT_HOECHSTENS}
      placeholder={vonSelbst}
      value={text}
      onChange={({ target }) => setText(target.value)}
      onBlur={() => onFertig(text)}
      onKeyDown={(event) => {
        if (!['Enter', 'Escape'].includes(event.key) || event.nativeEvent.isComposing) return;
        event.preventDefault();
        event.stopPropagation(); // Escape schließt sonst auch den Ablauf
        onFertig(event.key === 'Enter' ? text : name, true);
      }}
    />
  );
}

/**
 * Eine Zeile der Mise en Place: abhaken, umbenennen, entfernen. Entfernt wird überall durch Wischen nach links, nie mit × (Eigentümer,
 * 28.12.2026, AGENTS.md): mit dem Finger oder mit gedrückter Maustaste, auf der Tastatur mit Entf.
 * @param {object} props
 * @param {string} props.name
 * @param {string} props.vonSelbst - wie sie ohne eigenen Text hieße
 * @param {string|null} [props.stand] - „vorbereitet, im Kühlschrank“
 * @param {{an: boolean, onSchalte: ?function(boolean): void}|null} props.haken - null: ohne Kästchen; ohne `onSchalte` nur zum Ansehen
 * @param {function(string): void|null} props.onBenenne - null: Umbenennen und Entfernen gehen hier nicht
 * @param {function(): void} props.onEntferne
 * @param {string} [props.swipeIcon] - eingerichtetes Symbol (Text oder Bild)
 */
export default function AblaufMiseZeile({ name, vonSelbst, stand = null, haken, onBenenne, onEntferne, swipeIcon }) {
  const t = useTexte(miseTexte);
  const tAllgemein = useTexte(allgemeinTexte);
  const [bearbeitet, setBearbeitet] = useState(false);
  const [mitTaste, setMitTaste] = useState(false); // mit der Tastatur fertig: Der Fokus geht zurück auf den Stift
  const aenderbar = onBenenne !== null;
  const { offset, isDeleteVisible, reset, handlers } = useSwipeToDelete({ disabled: !aenderbar || bearbeitet, mouse: true });

  if (bearbeitet) {
    return (
      <li className="ablauf-mise-zeile">
        <Eingabe
          name={name}
          vonSelbst={vonSelbst}
          label={t('bearbeiten', { name: ohneZitat(name) })}
          onFertig={(text, taste = false) => {
            setBearbeitet(false);
            setMitTaste(taste);
            if (text !== name) onBenenne(text);
          }}
        />
      </li>
    );
  }
  const Worte = haken ? 'label' : 'div';
  return (
    <li className={`ablauf-mise-zeile${haken?.an ? ' ablauf-mise-zeile--erledigt' : ''}${offset < 0 ? ' ablauf-mise-zeile--wischt' : ''}`}>
      {aenderbar && (
        <div className="swipe-delete-background" aria-hidden={!isDeleteVisible}>
          {isDeleteVisible && (
            <button type="button" className="swipe-delete-action" onClick={() => { reset(); onEntferne(); }} aria-label={tAllgemein('nameEntfernen', { name })}>
              {isBase64Image(swipeIcon)
                ? <img src={swipeIcon} alt="" className="swipe-delete-icon-image" draggable="false" />
                : <span className="swipe-delete-icon-text">{swipeIcon || <TrashIcon />}</span>}
            </button>
          )}
        </div>
      )}
      <div
        className={`ablauf-mise-inhalt${aenderbar ? ' delete-row-hover-target' : ''}`}
        style={offset < 0 ? { transform: `translateX(${offset}px)` } : undefined}
        onKeyDown={(event) => {
          // Am Mac heißt die Löschtaste Backspace
          if (!aenderbar || !['Delete', 'Backspace'].includes(event.key)) return;
          event.preventDefault();
          onEntferne();
        }}
        {...handlers}
      >
        <Worte className="ablauf-mise-worte">
          {haken && <input type="checkbox" checked={haken.an} disabled={!haken.onSchalte} onChange={({ target }) => haken.onSchalte(target.checked)} />}
          <span className="ablauf-mise-was">
            <span className="ablauf-mise-name">{name}</span>
            {stand && <>{' '}<span className="ablauf-mise-stand">{stand}</span></>}
          </span>
        </Worte>
        {aenderbar && (
          <RowIconButton autoFocus={mitTaste} label={t('bearbeiten', { name: ohneZitat(name) })} aria-keyshortcuts="Delete" onClick={() => setBearbeitet(true)}>
            <PencilIcon />
          </RowIconButton>
        )}
      </div>
    </li>
  );
}
