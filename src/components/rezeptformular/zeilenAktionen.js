import { arrayMove } from '@dnd-kit/sortable';
import { containsEmojis, removeEmojis } from '../../utils/emojiUtils';
import { hatText, leereZeile } from './formularWerte';

/**
 * Was sich mit den Zutaten oder Schritten im Formular tun lässt. Alles ändert den Stand, wie er dann ist, nicht den von vorhin: Während die
 * KI umformuliert oder „Rückgängig“ noch offen steht, schreibt jemand weiter.
 *
 * @param {object} props
 * @param {'ingredient'|'step'} props.art
 * @param {Array<object>} props.zeilen
 * @param {function(function(Array): Array): void} props.aendere
 * @param {object} props.undo - aus useUndoableDelete
 * @param {string} props.geloescht - Text neben „Rückgängig“
 */
export default function zeilenAktionen({ art, zeilen, aendere, undo, geloescht }) {
  return {
    ergaenze: () => aendere((jetzt) => [...jetzt, leereZeile(art)]),
    schreibe: (index, text) => aendere((jetzt) => jetzt.with(index, { ...jetzt[index], text })),
    /** Zutat oder Schritt wird zur Zwischenüberschrift und umgekehrt */
    wechsleArt: (index) => aendere((jetzt) => jetzt.with(index, { ...jetzt[index], type: jetzt[index].type === 'heading' ? art : 'heading' })),
    verschiebe: (von, nach) => aendere((jetzt) => arrayMove(jetzt, von, nach)),
    hatEmojis: zeilen.some((zeile) => containsEmojis(zeile.text)),
    entferneEmojis: () => aendere((jetzt) => jetzt.map((zeile) => (
      containsEmojis(zeile.text) ? { ...zeile, text: removeEmojis(zeile.text) } : zeile
    ))),

    entferne: (zeile) => {
      const index = zeilen.indexOf(zeile);
      const platzhalter = zeilen.length === 1 ? leereZeile(art) : null; // Eine Zeile zum Ausfüllen bleibt immer stehen
      aendere((jetzt) => (platzhalter ? [platzhalter] : jetzt.filter((andere) => andere !== zeile)));
      if (!hatText(zeile)) return; // Es gibt nichts zurückzuholen
      undo.scheduleDelete({
        key: `${art}-${index}`,
        message: geloescht,
        onConfirm: () => {},
        onUndo: () => aendere((jetzt) => {
          const platz = jetzt.indexOf(platzhalter);
          return platz === -1 ? jetzt.toSpliced(index, 0, zeile) : jetzt.with(platz, zeile);
        }),
      });
    },
  };
}
