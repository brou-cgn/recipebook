import { canEditRecipes } from '../../utils/userManagement';
import { GEUEBT } from './uebung';

/**
 * Einführung des Kochbuchs: die Schritte, die der Eigentümer am 31.12.2026 genannt hat (.claude/skills/onboarding-videos/regeln.md, R5).
 * Sortieren im Karussell, eine Kachel wischen, das freigelegte Symbol antippen und eine eigene Liste wählen (seit dem 01.01.2027 eine
 * Übung: In die Liste kommt nichts, „Ablaufplan 10“), die Suche öffnen, einen Filter setzen. Vor der Suche steht seit dem 01.01.2027 der Knopf für ein neues Rezept (docs/vorhaben/onboarding-videos.md,
 * „Ablaufplan 5“): Die offene Suche verdeckt ihn. Am Ende schließt das Mitglied die Suche und löst den Filter mit langem Drücken wieder
 * („Ablaufplan 7“, vom selben Tag): So bleibt das Kochbuch nicht gefiltert zurück. Aufbau eines Schritts: SeitenEinfuehrung.js.
 *
 * Die Stellen findet die Einführung über Attribute, die die Seite selbst setzt: `data-sortierung` und `data-leer` (SortCarousel.js),
 * `data-einfuehrung="kachel"` und `data-aufgedeckt` (RecipeCard.js), `data-einfuehrung="neues-rezept"` und `data-einfuehrung="suche"`
 * (RecipeList.js), `data-kulinarik`, `data-speisekategorie` und `data-einfuehrung="suche-daneben"` (MobileSearchOverlay.js).
 */

// So hoch ist die Fläche über der Suche mindestens, damit sie sich hervorheben und antippen lässt
const FREI_MINDESTENS = 64;

/** Steht das Element auf der Seite, oder ist es nur für eine andere Bildschirmbreite da? */
const zuSehen = (el) => el.getClientRects().length > 0;

const finde = (selektor) => [...document.querySelectorAll(selektor)].find(zuSehen) || null;

/** Die erste Kachel, die ganz im Bild steht; sonst die erste überhaupt, die Einführung holt sie dann ins Bild */
function kachel() {
  const kacheln = [...document.querySelectorAll('[data-einfuehrung="kachel"]')].filter(zuSehen);
  const unterKopf = document.querySelector('[data-scrollbalken-leiste="oben"]')?.getBoundingClientRect().bottom || 0;
  const ganzImBild = (el) => {
    const r = el.getBoundingClientRect();
    return r.top >= unterKopf && r.bottom <= window.innerHeight;
  };
  return kacheln.find(ganzImBild) || kacheln[0] || null;
}

/**
 * „Italienische Küche“ als Beispiel des Eigentümers; gibt es sie nicht oder ist sie schon gewählt, die erste freie Kulinarik, sonst die
 * erste freie Speisekategorie. Autoren und Listen stehen in derselben Reihe, zählen aber nicht: Eine Liste öffnete eine andere Ansicht.
 */
function filterPille() {
  const frei = (attribut) => [...document.querySelectorAll(`.mobile-search-overlay [${attribut}][aria-pressed="false"]`)].filter(zuSehen);
  const kulinarik = frei('data-kulinarik');
  return kulinarik.find((pille) => /italien/i.test(pille.dataset.kulinarik)) || kulinarik[0] || frei('data-speisekategorie')[0] || null;
}

/**
 * Die freie Fläche über der Suche, solange dort ein Filter gesetzt ist: Ohne ihn stimmte der Satz nicht, dass er bleibt. Lässt die
 * Tastatur kaum etwas frei, gibt es die Stelle nicht; die Einführung wartet dann, bis das Mitglied die Suche selbst schließt.
 */
function nebenDerSuche() {
  const frei = finde('[data-einfuehrung="suche-daneben"]');
  const gefiltert = finde('.mobile-search-overlay :is([data-kulinarik], [data-speisekategorie])[aria-pressed="true"]');
  return gefiltert && frei && frei.getBoundingClientRect().height >= FREI_MINDESTENS ? frei : null;
}

const SCHRITTE = [
  {
    text: 'kochbuchSortieren',
    wenn: ({ currentUser }) => Boolean(currentUser.sortCarousel),
    // „Neue Rezepte“, das Beispiel des Eigentümers. Kam zuletzt kein Rezept dazu oder ist das Kochbuch schon so sortiert,
    // „Nach Bewertung“: Die Sortierung zeigt immer alle Rezepte, der nächste Schritt hat also eine Kachel.
    ziel: () => finde('[data-sortierung="newest"][aria-selected="false"]:not([data-leer])')
      || finde('[data-sortierung="rating"][aria-selected="false"]')
      || finde('[data-sortierung="alphabetical"][aria-selected="false"]'),
    erledigt: (ziel) => ziel.getAttribute('aria-selected') === 'true',
  },
  {
    text: 'kochbuchWischen',
    geste: 'wischen',
    // Ohne eigene Liste gibt es unter der Kachel nichts aufzudecken
    wenn: ({ listen }) => listen.length > 0,
    ziel: kachel,
    erledigt: (ziel) => ziel.hasAttribute('data-aufgedeckt'),
    rand: 4,
    // Die Kacheln stehen nach dem Sortieren sofort da. Fehlt eine passende, kommt auch keine mehr.
    geduld: 800,
  },
  {
    text: 'kochbuchListe',
    wenn: ({ listen }) => listen.length > 0,
    ziel: () => finde('[data-einfuehrung="kachel"][data-aufgedeckt] .recipe-card-list-reveal-icon'),
    // Über dem Symbol liegt unsichtbar die Auswahl der Listen: Sie bekommt den Tipp
    bedienbar: (ziel) => ziel.parentElement,
    // Eine Übung (regeln.md R12, „Ablaufplan 10“): Die Auswahl geht auf wie immer, die Kachel legt das Rezept aber in keine Liste
    // und meldet die Wahl
    uebung: true,
    ereignis: GEUEBT,
    rund: true,
    rand: 12,
    // Hat der Schritt davor keine Kachel aufgedeckt, wartet dieser nicht lange
    geduld: 600,
  },
  {
    text: 'kochbuchNeuesRezept',
    // Den Knopf hat nur, wer Rezepte anlegen darf
    wenn: ({ currentUser }) => canEditRecipes(currentUser),
    ziel: () => finde('[data-einfuehrung="neues-rezept"]'),
    // Der Tipp zählt nur: Der echte öffnete mitten in der Einführung das Formular (regeln.md R12)
    ereignis: 'click',
    ohneWirkung: true,
    // Der Knopf steht dicht neben der unteren Leiste: Je enger der Rahmen, desto weniger von ihr steht scharf daneben
    rand: 4,
  },
  {
    text: 'kochbuchSuche',
    ziel: () => finde('[data-einfuehrung="suche"]'),
    erledigt: () => Boolean(document.querySelector('.mobile-search-overlay')),
  },
  {
    text: 'kochbuchFilter',
    fenster: '.mobile-search-overlay',
    ziel: filterPille,
    erledigt: (ziel) => ziel.getAttribute('aria-pressed') === 'true',
    // Die Pillen stehen mit dem Fenster da. Hat das Kochbuch keine Kulinarik und keine Speisekategorie, kommt auch keine mehr.
    geduld: 800,
  },
  {
    text: 'kochbuchSucheZu',
    fenster: '.mobile-search-overlay',
    ziel: nebenDerSuche,
    ereignis: 'click',
    // Die Fläche reicht bis an die Kanten des Bildschirms: Der Rahmen steht in ihr
    rand: -10,
    // Suche und Filter stehen hier schon da oder kommen nicht mehr
    geduld: 0,
  },
  {
    text: 'kochbuchFilterLoesen',
    geste: 'halten',
    ziel: () => finde('[data-einfuehrung="suche"].has-active-filters'),
    erledigt: (ziel) => !ziel.classList.contains('has-active-filters'),
    geduld: 0,
  },
];

// `bereich`: Name der Seite in i18n/texte/bereiche.js
export default { bereich: 'kochbuch', schritte: SCHRITTE };
