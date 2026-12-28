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
    bereitFertig: 'Das muss bereitstehen ({fertig} von {anzahl})',
    ohneTitel: 'Weiteres Gericht',
    ergebnisVon: 'Ergebnis von „{schritt}“',
    vorbereitet: 'vorbereitet',
    vorbereitetKuehl: 'vorbereitet, im Kühlschrank',
    rest: '{zutat} (Rest)',
    offen: 'Vielleicht auch, kein Schritt nennt es:',
    unlesbar: 'Die Zutaten siehst du nicht, weil dieses Rezept nicht mit dir geteilt ist.',
    herkunft: 'Aus den Rezepttexten abgeleitet. Schau im Zweifel ins Rezept.',
    gemerkt: 'Zum Entfernen eine Zeile nach links wischen, am Rechner mit gedrückter Maustaste. Was du hier änderst oder entfernst, gilt auch in jedem künftigen Ablauf. Das Rezept bleibt, wie es ist.',
    bearbeiten: '„{name}“ bearbeiten',
    zurueckholen: { one: '{anzahl} entfernte Zeile zurückholen', other: '{anzahl} entfernte Zeilen zurückholen' },
    fehler: 'Die Änderung an der Mise en Place ließ sich nicht speichern.',
  },
  en: {
    bereit: 'Have this ready',
    bereitAnzahl: 'Have this ready ({anzahl})',
    bereitFertig: 'Have this ready ({fertig} of {anzahl})',
    ohneTitel: 'Another dish',
    ergebnisVon: 'Result of “{schritt}”',
    vorbereitet: 'prepared',
    vorbereitetKuehl: 'prepared, in the fridge',
    rest: '{zutat} (the rest)',
    offen: 'Maybe also, no step mentions it:',
    unlesbar: 'You can’t see the ingredients because this recipe isn’t shared with you.',
    herkunft: 'Worked out from the recipe texts. If in doubt, check the recipe.',
    gemerkt: 'To remove a line, swipe it to the left, or drag it with the mouse on a computer. Anything you change or remove here stays that way in every future plan. The recipe itself doesn’t change.',
    bearbeiten: 'Edit “{name}”',
    zurueckholen: { one: 'Bring back {anzahl} removed line', other: 'Bring back {anzahl} removed lines' },
    fehler: 'The change to the mise en place couldn’t be saved.',
  },
  fr: {
    bereit: 'À avoir sous la main',
    bereitAnzahl: 'À avoir sous la main ({anzahl})',
    bereitFertig: 'À avoir sous la main ({fertig} sur {anzahl})',
    ohneTitel: 'Autre plat',
    ergebnisVon: `Résultat de «${NBSP}{schritt}${NBSP}»`,
    vorbereitet: 'préparé',
    vorbereitetKuehl: 'préparé, au réfrigérateur',
    rest: '{zutat} (le reste)',
    offen: `Peut-être aussi, aucune étape ne le mentionne${NBSP}:`,
    unlesbar: 'Tu ne vois pas les ingrédients, car cette recette n’est pas partagée avec toi.',
    herkunft: 'Déduit du texte des recettes. En cas de doute, regarde la recette.',
    gemerkt: 'Pour retirer une ligne, fais-la glisser vers la gauche, avec le bouton de la souris enfoncé sur un ordinateur. Ce que tu modifies ou retires ici vaut aussi pour tous les prochains déroulés. La recette elle-même ne change pas.',
    bearbeiten: `Modifier «${NBSP}{name}${NBSP}»`,
    zurueckholen: { one: 'Rétablir {anzahl} ligne retirée', other: 'Rétablir {anzahl} lignes retirées' },
    fehler: 'La modification de la mise en place n’a pas pu être enregistrée.',
  },
};
