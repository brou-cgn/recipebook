/**
 * Texte zur Liste der Mise en Place im Ablauf (Abendplaner, Tracker docs/vorhaben/abendplaner.md): was bereitstehen muss
 * (src/components/AblaufMiseListe.js). Aufbau und Regeln: src/i18n/texte.js.
 */
// Geschütztes Leerzeichen: im Französischen vor : ? ! ; und innerhalb von « ».
const NBSP = '\u00a0';

export default {
  de: {
    bereit: 'Das muss bereitstehen',
    bereitAnzahl: 'Das muss bereitstehen ({anzahl})',
    ohneTitel: 'Weiteres Gericht',
    ergebnisVon: 'Ergebnis von „{schritt}“',
    vorbereitet: 'vorbereitet',
    vorbereitetKuehl: 'vorbereitet, im Kühlschrank',
    rest: '{zutat} (Rest)',
    offen: 'Vielleicht auch, kein Schritt nennt es: {liste}',
    unlesbar: 'Die Zutaten siehst du nicht, weil dieses Rezept nicht mit dir geteilt ist.',
    herkunft: 'Aus den Rezepttexten abgeleitet. Schau im Zweifel ins Rezept.',
  },
  en: {
    bereit: 'Have this ready',
    bereitAnzahl: 'Have this ready ({anzahl})',
    ohneTitel: 'Another dish',
    ergebnisVon: 'Result of “{schritt}”',
    vorbereitet: 'prepared',
    vorbereitetKuehl: 'prepared, in the fridge',
    rest: '{zutat} (the rest)',
    offen: 'Maybe also, no step mentions it: {liste}',
    unlesbar: 'You can’t see the ingredients because this recipe isn’t shared with you.',
    herkunft: 'Worked out from the recipe texts. If in doubt, check the recipe.',
  },
  fr: {
    bereit: 'À avoir sous la main',
    bereitAnzahl: 'À avoir sous la main ({anzahl})',
    ohneTitel: 'Autre plat',
    ergebnisVon: `Résultat de «${NBSP}{schritt}${NBSP}»`,
    vorbereitet: 'préparé',
    vorbereitetKuehl: 'préparé, au réfrigérateur',
    rest: '{zutat} (le reste)',
    offen: `Peut-être aussi, aucune étape ne le mentionne${NBSP}: {liste}`,
    unlesbar: 'Tu ne vois pas les ingrédients, car cette recette n’est pas partagée avec toi.',
    herkunft: 'Déduit du texte des recettes. En cas de doute, regarde la recette.',
  },
};
