/**
 * Verlinkte Rezepte auf der Einkaufsliste (Vorhaben docs/vorhaben/vorrat.md, PR 5).
 *
 * Menü, Liste und Event haben mehrere Rezepte, die dasselbe Rezept verlinken können (neun Pizzen, ein Pizzateig).
 * Hier steht einmal, welche verlinkten Rezepte dazugehören, wie viel davon gebraucht wird und was sie zur Liste
 * beitragen. Der Weg „Rezept“ hat nur ein Rezept und löst seine Verweise an Ort und Stelle auf (RecipeDetail.js).
 *
 * Aufgelöst wird eine Ebene: Zweistufige Verlinkungen soll es nicht geben (Entscheidung vom 22.12.2026).
 *
 * `portionen` ist wie in einkaufPortionen.js { [Schlüssel]: Anzahl }: Rezept-ID oder verlinktSchluessel(ID).
 */
import { decodeRecipeLink } from './recipeLinks';
import { leadingQuantity, quantityInMl } from './ingredientUtils';
import { sammleZutaten } from './einkaufsliste';
import { verlinktSchluessel } from './einkaufPortionen';

/** Portionen, für die ein Rezept geschrieben ist */
export const rezeptPortionen = (recipe) => recipe.portionen || 4;

function verweiseIn(recipe, { nurEingerechnete = false } = {}) {
  return (recipe.ingredients || [])
    .filter((zutat) => zutat?.type !== 'heading' && !(nurEingerechnete && zutat?.includedInCalculation === false))
    .map((zutat) => decodeRecipeLink(typeof zutat === 'string' ? zutat : zutat?.text))
    .filter(Boolean);
}

/**
 * @param {Object[]} rezepte - Rezepte des Menüs, der Liste oder des Events
 * @param {Object[]} alleRezepte - alles, worauf ein Verweis zeigen kann
 * @param {{ nurEingerechnete?: boolean }} [optionen] - wie bei sammleZutaten
 * @returns {Object[]} jedes verlinkte Rezept einmal, in der Reihenfolge der Verweise
 */
export function verlinkteRezepte(rezepte, alleRezepte, optionen) {
  const ids = new Set(rezepte.flatMap((recipe) => verweiseIn(recipe, optionen).map((link) => link.recipeId)));
  return [...ids].map((id) => alleRezepte.find((recipe) => recipe.id === id)).filter(Boolean);
}

/**
 * Wie viele Portionen des verlinkten Rezepts ein Verweis meint. Ist es in ml angelegt („Glühweinsirup, 100 ml“), zählt
 * das Volumen: „2 Teelöffel“ sind 10. Sonst zählt nur die Zahl, denn wie viele Löffel eine Portion hat, weiß die App
 * nicht: „3 Esslöffel“ einer Pizzasauce für 15 Portionen sind 3.
 */
function portionenImVerweis(quantityPrefix, verlinktesRezept) {
  const ml = verlinktesRezept?.portionUnitId === 'ml' ? quantityInMl(quantityPrefix) : null;
  return ml || leadingQuantity(quantityPrefix) || 1;
}

/**
 * Portionen für alle Rezepte und die von ihnen verlinkten. Ohne eigene Auswahl folgt ein verlinktes Rezept der Menge
 * im Verweis, umgerechnet auf die Portionen des verweisenden Rezepts: „1 Teil Pizzateig“ für 4 Portionen sind bei 8
 * Portionen 2 Teile. Ein Verweis ohne Menge zählt 1, Löffel siehe portionenImVerweis.
 *
 * @param {Object[]} rezepte
 * @param {Object[]} alleRezepte
 * @param {Object} [gewaehlt] - eigene Auswahl; was fehlt, wird berechnet
 * @param {{ nurEingerechnete?: boolean }} [optionen]
 * @returns {Object} portionen
 */
export function portionenMitVerlinkten(rezepte, alleRezepte, gewaehlt = {}, optionen) {
  const verlinkte = new Map(verlinkteRezepte(rezepte, alleRezepte, optionen).map((recipe) => [recipe.id, recipe]));
  const portionen = {};
  const bedarf = {};
  for (const recipe of rezepte) {
    portionen[recipe.id] = gewaehlt[recipe.id] ?? rezeptPortionen(recipe);
    const faktor = portionen[recipe.id] / rezeptPortionen(recipe);
    for (const { recipeId, quantityPrefix } of verweiseIn(recipe, optionen)) {
      bedarf[recipeId] = (bedarf[recipeId] || 0) + portionenImVerweis(quantityPrefix, verlinkte.get(recipeId)) * faktor;
    }
  }
  for (const id of verlinkte.keys()) {
    portionen[verlinktSchluessel(id)] = gewaehlt[verlinktSchluessel(id)] ?? bedarf[id];
  }
  return portionen;
}

/**
 * Macht aus gemerkten Portionen wieder eine eigene Auswahl: Ein verlinktes Rezept, das nur dem Bedarf folgt, bleibt
 * draußen, damit es weiter mitgeht, wenn jemand die Portionen des verweisenden Rezepts ändert.
 *
 * @param {Object[]} rezepte
 * @param {Object[]} alleRezepte
 * @param {Object} portionen
 * @param {{ nurEingerechnete?: boolean }} [optionen]
 * @returns {Object}
 */
export function alsEigeneAuswahl(rezepte, alleRezepte, portionen, optionen) {
  const auswahl = Object.fromEntries(rezepte.map(({ id }) => [id, portionen[id]]));
  const bedarf = portionenMitVerlinkten(rezepte, alleRezepte, auswahl, optionen);
  return Object.fromEntries(Object.entries(portionen).filter(([key, anzahl]) => key in auswahl || bedarf[key] !== anzahl));
}

/**
 * Zutaten aller Rezepte, danach die jedes verlinkten Rezepts genau einmal. Ein Verweis auf ein Rezept, das es nicht
 * gibt, wird eine eigene Zeile (sammleZutaten).
 *
 * @param {Object[]} rezepte
 * @param {Object[]} alleRezepte
 * @param {Object} portionen - vollständig, aus portionenMitVerlinkten; 0 lässt ein Rezept weg
 * @param {{ nurEingerechnete?: boolean }} [optionen]
 * @returns {Object[]} wie sammleZutaten
 */
export function sammleMitVerlinkten(rezepte, alleRezepte, portionen, optionen) {
  const zutatenVon = (recipe, key, beiVerweis) => (portionen[key] === 0 ? [] : sammleZutaten(recipe, {
    ...optionen, faktor: portionen[key] / rezeptPortionen(recipe), beiVerweis,
  }));
  const verlinkte = verlinkteRezepte(rezepte, alleRezepte, optionen);
  const gefunden = new Set(verlinkte.map(({ id }) => id));
  return [
    ...rezepte.flatMap((recipe) => zutatenVon(recipe, recipe.id, ({ recipeId }) => (gefunden.has(recipeId) ? [] : null))),
    ...verlinkte.flatMap((recipe) => zutatenVon(recipe, verlinktSchluessel(recipe.id))),
  ];
}
