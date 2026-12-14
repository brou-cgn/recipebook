import { useCallback, useMemo } from 'react';
import { useTexte } from '../contexts/SpracheContext';
import { getVersionNumbers } from '../utils/recipeVersioning';
import rezeptvorschauTexte from '../i18n/texte/rezeptvorschau';

/**
 * Hinweis, der gleichnamige Rezepte in einer Auswahlliste unterscheidbar macht, etwa
 * „Original · von Anna“ und „Version 2 · von Benjamin“.
 *
 * - Rezepte einer Versionsgruppe bekommen „Original“ bzw. „Version n“ – gezählt wie in der
 *   Rezeptansicht (getVersionNumbers), damit die Nummer dort wiederzufinden ist – und den
 *   Vornamen des Autors.
 * - Andere Rezepte bekommen nur auf Wunsch (`autorImmer`, etwa weil ein zweites Rezept in der
 *   Liste gleich heißt) den Autor, sonst keinen Hinweis.
 *
 * @param {Array} rezepte - alle Rezepte, unter denen Versionen gesucht werden
 * @param {Array} benutzer - Benutzer mit `id` und `vorname` (allUsers)
 * @returns {(rezept: Object, optionen?: {autorImmer?: boolean}) => (string|null)}
 */
export default function useRezeptHinweis(rezepte, benutzer) {
  const t = useTexte(rezeptvorschauTexte);
  const nummern = useMemo(() => getVersionNumbers(rezepte), [rezepte]);
  const vornamen = useMemo(
    () => new Map((benutzer || []).filter((b) => b?.id && b.vorname).map((b) => [b.id, b.vorname])),
    [benutzer]
  );

  return useCallback((rezept, { autorImmer = false } = {}) => {
    if (!rezept) return null;
    const teile = [];
    const nummer = nummern.get(rezept.id);
    if (nummer === 0) teile.push(t('original'));
    else if (nummer > 0) teile.push(t('versionNummer', { nummer }));
    const name = vornamen.get(rezept.authorId);
    if (name && (teile.length > 0 || autorImmer)) teile.push(t('vonName', { name }));
    return teile.length > 0 ? teile.join(' · ') : null;
  }, [nummern, vornamen, t]);
}

/**
 * Ids der Rezepte, deren angezeigter Titel in `rezepte` mehrfach vorkommt (ohne Groß-/Kleinschreibung
 * und Leerzeichen am Rand). Für sie zeigt eine Auswahlliste auch ohne Versionsgruppe den Autor.
 * @param {Array} rezepte
 * @param {(rezept: Object) => string} zeigeTitel
 * @returns {Set<string>}
 */
export function doppelteTitelIds(rezepte, zeigeTitel) {
  const nachTitel = new Map();
  (rezepte || []).forEach((rezept) => {
    const schluessel = String(zeigeTitel(rezept) || '').trim().toLocaleLowerCase();
    if (!nachTitel.has(schluessel)) nachTitel.set(schluessel, []);
    nachTitel.get(schluessel).push(rezept.id);
  });
  const ids = new Set();
  nachTitel.forEach((gruppe) => {
    if (gruppe.length > 1) gruppe.forEach((id) => ids.add(id));
  });
  return ids;
}
