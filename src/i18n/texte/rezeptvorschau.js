/**
 * Texte der Rezept-Vorschau (langer Druck auf ein Rezept in einer Auswahlliste, z. B. in der
 * Menü-Form, oder auf eine Kachel der Rezeptübersicht) und des Hinweises, der gleichnamige Rezepte unterscheidbar macht
 * („Version 2 · von Anna“). Versionen zählen wie in der Rezeptansicht (getVersionNumbers).
 */
// Geschütztes Leerzeichen: im Französischen vor : ? ! ; und innerhalb von « ».
const NBSP = '\u00a0';

export default {
  de: {
    original: 'Original',
    versionNummer: 'Version {nummer}',
    vonName: 'von {name}',
    portionen: { one: '{anzahl} Portion', other: '{anzahl} Portionen' },
    minuten: '{anzahl} Min.',
    zutaten: 'Zutaten',
    keineZutaten: 'Keine Zutaten aufgelistet',
    weitereZutaten: { one: '+ {anzahl} weitere Zutat', other: '+ {anzahl} weitere Zutaten' },
    zumMenueHinzufuegen: 'Zum Menü hinzufügen',
    rezeptOeffnen: 'Rezept öffnen',
    vorschauSchliessen: 'Vorschau schließen',
    vorschauVon: 'Vorschau: {titel}',
  },
  en: {
    original: 'Original',
    versionNummer: 'Version {nummer}',
    vonName: 'by {name}',
    portionen: { one: '{anzahl} serving', other: '{anzahl} servings' },
    minuten: '{anzahl} min',
    zutaten: 'Ingredients',
    keineZutaten: 'No ingredients listed',
    weitereZutaten: { one: '+ {anzahl} more ingredient', other: '+ {anzahl} more ingredients' },
    zumMenueHinzufuegen: 'Add to menu',
    rezeptOeffnen: 'Open recipe',
    vorschauSchliessen: 'Close preview',
    vorschauVon: 'Preview: {titel}',
  },
  fr: {
    original: 'Original',
    versionNummer: 'Version {nummer}',
    vonName: 'par {name}',
    portionen: { one: '{anzahl} portion', other: '{anzahl} portions' },
    minuten: '{anzahl} min',
    zutaten: 'Ingrédients',
    keineZutaten: 'Aucun ingrédient indiqué',
    weitereZutaten: { one: '+ {anzahl} autre ingrédient', other: '+ {anzahl} autres ingrédients' },
    zumMenueHinzufuegen: 'Ajouter au menu',
    rezeptOeffnen: 'Ouvrir la recette',
    vorschauSchliessen: 'Fermer l’aperçu',
    vorschauVon: `Aperçu${NBSP}: {titel}`,
  },
};
