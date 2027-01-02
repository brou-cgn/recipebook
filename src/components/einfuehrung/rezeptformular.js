/**
 * Einführung des Formulars für ein neues Rezept. Die Stellen hat der Eigentümer am 02.01.2027 ausgewählt und den Ablauf freigegeben
 * (docs/vorhaben/onboarding-videos.md, „Ablaufplan 16“). Aufbau eines Schritts: SeitenEinfuehrung.js.
 *
 * - Die Tipps auf die private Liste, auf „Webimport“ und „Fotoscan“ und auf den runden Speichern-Knopf zählen nur (`ohneWirkung`,
 *   .claude/skills/onboarding-videos/regeln.md, R12): Es öffnet sich nichts, und gespeichert wird nichts.
 * - Die Zeile einer Zutat ist am neuen Rezept leer, dort gäbe es nichts zu löschen und nichts zu verlinken. Für ihre Schritte zeigt das
 *   Formular statt der Zutaten eine Beispielzeile (R14, `uebungslauf`, rezeptformular/Beispielzeile.js). Swipe, Tipp und Rezeptsuche
 *   sind echt, im Rezept steht davon nichts. Danach ist das Formular so leer wie zuvor und steht wieder oben.
 *
 * Sie beginnt, wenn das leere Formular eines neuen Rezepts frei dasteht: Das meldet das Formular selbst (RecipeForm.js, gemeldet.js).
 *
 * Nicht jede Stelle gibt es immer: Die Auswahl der Liste fehlt ohne private Liste. Von „Webimport“ und „Fotoscan“ sieht jeder, was seine
 * Rolle hat, mit einem eigenen Satz für nur einen der beiden; ist das Tageslimit erreicht, sind beide aus, und der Schritt entfällt.
 * In einem Kochbuch ohne Rezepte gibt es nichts zu verlinken: Dort entfallen die zwei Schritte mit dem „#“ (R15).
 *
 * Die Knöpfe zum Importieren nennt das Formular: `data-einfuehrung="formular-webimport"` und `"formular-fotoscan"`
 * (rezeptformular/Werkzeugleiste.js). Die übrigen Stellen erkennt die Einführung an der Seite selbst.
 */

const FORMULAR = '.recipe-form-container';
const SUCHE = '.recipe-typeahead-container';

/** Steht das Element auf der Seite, oder ist es nur für eine andere Bildschirmbreite da? */
const zuSehen = (el) => el.getClientRects().length > 0;

const finde = (selektor) => [...document.querySelectorAll(`${FORMULAR} ${selektor}`)].find(zuSehen) || null;

const liste = () => finde('.toolbar-private-list');
const webimport = () => finde('[data-einfuehrung="formular-webimport"]:not(:disabled)');
const fotoscan = () => finde('[data-einfuehrung="formular-fotoscan"]:not(:disabled)');
const beispielzeile = () => finde('.form-list-item.beispiel');
const speichern = () => finde('.save-fab-button');

/** Das Feld trägt die Gesten der Zeile und nimmt den Tipp */
const feld = (zeile) => zeile.querySelector('input');

const IMPORTE = {
  ziel: () => webimport() || fotoscan(),
  // Der Rahmen reicht um beide; einen dritten Knopf (CSV-Import) lässt er draußen
  bis: fotoscan,
  bedienbar: (knopf) => knopf.parentElement,
  ereignis: 'click',
  ohneWirkung: true,
  // Ob das Tageslimit erreicht ist, weiß das Formular erst einen Augenblick später. Dann sind die Knöpfe aus, und dabei bleibt es
  geduld: 600,
};

// Beide Schritte mit dem „#“ sind eine Übung, und ohne ein Rezept im Kochbuch gibt es sie nicht
const VERLINKEN = { uebungslauf: 'rezeptformular-raute', wenn: ({ rezepte }) => rezepte?.length > 0 };

const SCHRITTE = [
  {
    text: 'formularListe',
    wenn: () => Boolean(liste()),
    ziel: liste,
    ereignis: 'click',
    ohneWirkung: true,
    // Solange sie die Stelle ist, nimmt die Auswahl des Handys den Tipp nicht, sonst ginge sie nebenbei auf (RecipeForm.css)
    uebung: true,
  },
  { ...IMPORTE, text: 'formularImporte', wenn: () => Boolean(webimport() && fotoscan()) },
  { ...IMPORTE, text: 'formularWebimport', wenn: () => Boolean(webimport() && !fotoscan()) },
  { ...IMPORTE, text: 'formularFotoscan', wenn: () => Boolean(fotoscan() && !webimport()) },
  {
    text: 'formularZeile',
    uebungslauf: 'rezeptformular-zeile',
    geste: 'wischen',
    richtung: 'links',
    ziel: beispielzeile,
    bedienbar: feld,
    // Der rote Knopf liegt frei
    erledigt: (zeile) => Boolean(zeile.querySelector('.swipe-delete-action')),
    // Länger als sonst: Der Satz spricht vom roten Knopf, und den gibt es erst jetzt zu sehen
    nachklang: 1000,
  },
  {
    ...VERLINKEN,
    text: 'formularRaute',
    ziel: beispielzeile,
    bedienbar: feld,
    erledigt: () => Boolean(finde(SUCHE)),
  },
  {
    ...VERLINKEN,
    text: 'formularVerlinken',
    fenster: SUCHE,
    ziel: () => (finde(`${SUCHE} .recipe-typeahead-item`) ? finde(SUCHE) : null),
    // Bedienen lässt sich die Liste der Rezepte, nicht das Suchfeld und nicht das Kreuz
    bedienbar: (suche) => suche.querySelector('.recipe-typeahead-list'),
    ring: true,
    ereignis: 'click',
    trifft: (element) => Boolean(element.closest('.recipe-typeahead-item')),
    // Die Wahl schließt die Suche. Der Rahmen liegt dann um die Zeile, in der das Rezept steht, lange genug zum Hinsehen
    danach: beispielzeile,
    nachklang: 1400,
    // Das Fenster reicht am Handy fast bis an die Kanten des Bildschirms
    rand: 4,
  },
  {
    text: 'formularSpeichern',
    ziel: speichern,
    ereignis: 'click',
    ohneWirkung: true,
    rund: true,
    // Der Knopf schwebt über dem Formular: Je enger der Rahmen, desto weniger davon steht scharf daneben
    rand: 4,
  },
];

// `bereich`: Name der Seite in i18n/texte/bereiche.js
export default { bereich: 'rezeptformular', bereit: () => Boolean(speichern()), schritte: SCHRITTE };
