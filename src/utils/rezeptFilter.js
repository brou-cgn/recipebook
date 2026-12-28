import { expandCuisineSelection } from './customLists';
import { hasHauptsaisonIngredient } from './recipeSortIndex';

const alsListe = (wert) => (Array.isArray(wert) ? wert : [wert]);
const trifftEine = (werte, auswahl) => alsListe(werte).some((wert) => auswahl.includes(wert));

/** Entwürfe sind private Rezepte: 'all' zeigt alles, 'yes' nur sie, 'no' nur die übrigen. */
function passtZuEntwuerfen(rezept, zeige) {
  if (zeige === 'yes') return rezept.isPrivate === true;
  if (zeige === 'no') return !rezept.isPrivate;
  return true;
}

/** Ein Rezept steht in einer Liste, wenn es fest zu ihr gehört (groupId) oder zusätzlich hineingelegt ist (recipeIds). */
function rezepteInListen(listenIds, gruppen) {
  const zusaetzlich = new Set((gruppen || []).filter((g) => listenIds.includes(g.id)).flatMap((g) => (Array.isArray(g.recipeIds) ? g.recipeIds : [])));
  return (rezept) => listenIds.includes(rezept.groupId) || zusaetzlich.has(rezept.id);
}

/**
 * Rezepte, die zu allen gesetzten Filtern passen. Was fehlt oder leer ist, filtert nicht.
 *
 * @param {Array} rezepte
 * @param {Object} filter
 * @param {string} [filter.kategorie] - Speisekategorie der Kochbuch-Ansicht
 * @param {string[]} [filter.kategorien] - Speisekategorien aus der Suche, eine davon genügt
 * @param {string[]} [filter.kulinarik] - Kulinarik oder Obergruppen, die ihre Unterarten mitbringen (kulinarikGruppen)
 * @param {Array} [filter.kulinarikGruppen]
 * @param {string[]} [filter.autoren]
 * @param {string} [filter.liste] - eine Liste
 * @param {string[]} [filter.listen] - Listen aus der Suche, eine davon genügt
 * @param {Array} [filter.gruppen] - alle Listen, für die hineingelegten Rezepte
 * @param {'all'|'yes'|'no'} [filter.entwuerfe]
 * @param {boolean} [filter.nurSaison] - nur Rezepte mit einer Zutat in der Hauptsaison
 * @param {Array} [filter.saisonmatrix]
 * @param {Array} [filter.naehrwertZeilen]
 */
export function filtereRezepte(rezepte, {
  kategorie, kategorien, kulinarik, kulinarikGruppen, autoren, liste, listen, gruppen, entwuerfe, nurSaison, saisonmatrix, naehrwertZeilen,
}) {
  const pruefungen = [];
  if (kategorie) pruefungen.push((r) => trifftEine(r.speisekategorie, [kategorie]));
  if (entwuerfe && entwuerfe !== 'all') pruefungen.push((r) => passtZuEntwuerfen(r, entwuerfe));
  if (kulinarik?.length > 0) {
    const arten = expandCuisineSelection(kulinarik, kulinarikGruppen || []);
    pruefungen.push((r) => trifftEine(r.kulinarik, arten));
  }
  if (kategorien?.length > 0) pruefungen.push((r) => trifftEine(r.speisekategorie, kategorien));
  if (autoren?.length > 0) pruefungen.push((r) => autoren.includes(r.authorId));
  if (liste) pruefungen.push(rezepteInListen([liste], gruppen));
  if (listen?.length > 0) pruefungen.push(rezepteInListen(listen, gruppen));
  if (nurSaison) pruefungen.push((r) => hasHauptsaisonIngredient(r, saisonmatrix, undefined, naehrwertZeilen));
  return pruefungen.length === 0 ? rezepte : rezepte.filter((r) => pruefungen.every((passt) => passt(r)));
}
