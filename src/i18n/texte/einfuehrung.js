/**
 * Texte der Einführung einer Seite (src/components/einfuehrung/SeitenEinfuehrung.js): der Rahmen aller Einführungen und je Seite ein Satz
 * je Schritt (kueche.js, kochbuch.js). Aufbau und Regeln: src/i18n/texte.js.
 *
 * Ein Satz sagt, was zu tun ist und was dann geschieht, in höchstens zwei Zeilen. `{name}` ist die Beschriftung der hervorgehobenen Stelle,
 * wie die Seite sie gerade zeigt („Neue Rezepte“, „Italienische Küche“).
 *
 * Das sind die Vorgaben: In Einstellungen › Allgemein lässt sich jeder Satz je Sprache durch einen eigenen ersetzen
 * (components/einstellungen/EinfuehrungTexte.js).
 */
// Geschütztes Leerzeichen: im Französischen vor : ? ! ; und innerhalb von « ».
const NBSP = '\u00a0';

export default {
  de: {
    name: 'Einführung',
    fortschritt: 'Schritt {schritt} von {gesamt}',
    ueberspringen: 'Überspringen',
    // Küche, die Startseite (kueche.js)
    kuecheKarussell: 'Wische nach links, um mehr Rezepte zu sehen.',
    kuecheLeiste: 'Unten wechselst du zwischen den Bereichen. Tippe auf einen davon.',
    // Kochbuch (kochbuch.js)
    kochbuchSortieren: 'Tippe auf „{name}“, um das Kochbuch neu zu sortieren.',
    kochbuchWischen: 'Wische die Kachel nach rechts.',
    kochbuchListe: 'Tippe auf das Symbol und wähle eine deiner Listen für das Rezept.',
    kochbuchSuche: 'Tippe auf das Such-Symbol, um zu suchen und zu filtern.',
    kochbuchFilter: 'Tippe auf „{name}“, um nur diese Rezepte zu sehen.',
  },
  en: {
    name: 'Introduction',
    fortschritt: 'Step {schritt} of {gesamt}',
    ueberspringen: 'Skip',
    kuecheKarussell: 'Swipe left to see more recipes.',
    kuecheLeiste: 'Down here you switch between the areas. Tap one of them.',
    kochbuchSortieren: 'Tap “{name}” to sort the cookbook differently.',
    kochbuchWischen: 'Swipe the tile to the right.',
    kochbuchListe: 'Tap the icon and choose one of your lists for the recipe.',
    kochbuchSuche: 'Tap the search icon to search and filter.',
    kochbuchFilter: 'Tap “{name}” to see only these recipes.',
  },
  fr: {
    name: 'Introduction',
    fortschritt: 'Étape {schritt} sur {gesamt}',
    ueberspringen: 'Passer',
    kuecheKarussell: 'Balaie vers la gauche pour voir plus de recettes.',
    kuecheLeiste: 'En bas, tu passes d’un espace à l’autre. Touche l’un d’eux.',
    kochbuchSortieren: `Touche «${NBSP}{name}${NBSP}» pour trier les recettes autrement.`,
    kochbuchWischen: 'Balaie la vignette vers la droite.',
    kochbuchListe: 'Touche le symbole et choisis une de tes listes pour la recette.',
    kochbuchSuche: 'Touche le symbole de recherche pour chercher et filtrer.',
    kochbuchFilter: `Touche «${NBSP}{name}${NBSP}» pour ne voir que ces recettes.`,
  },
};
