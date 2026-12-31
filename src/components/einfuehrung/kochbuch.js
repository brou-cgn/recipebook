/**
 * Einführung des Kochbuchs: die Schritte, die der Eigentümer am 31.12.2026 genannt hat (.claude/skills/onboarding-videos/regeln.md, R5).
 * Sortieren im Karussell, eine Kachel wischen, das freigelegte Symbol antippen und eine eigene Liste wählen, die Suche öffnen, einen
 * Filter setzen. Aufbau eines Schritts: SeitenEinfuehrung.js.
 *
 * Die Stellen findet die Einführung über Attribute, die die Seite selbst setzt: `data-sortierung` und `data-leer` (SortCarousel.js),
 * `data-einfuehrung="kachel"` und `data-aufgedeckt` (RecipeCard.js), `data-einfuehrung="suche"` (RecipeList.js), `data-kulinarik`
 * und `data-speisekategorie` (MobileSearchOverlay.js).
 */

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
    ereignis: 'change',
    rund: true,
    rand: 12,
    // Hat der Schritt davor keine Kachel aufgedeckt, wartet dieser nicht lange
    geduld: 600,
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
];

/**
 * @param {object} kontext
 * @param {object} kontext.currentUser - mit den Rechten seiner Rolle
 * @param {Array} kontext.listen - Listen, in die er Rezepte legen darf (assignableLists)
 * @returns {Array<object>} die Schritte, die es für ihn gibt: Was seine Rolle nicht hat, kommt nicht vor
 */
export default function kochbuchSchritte(kontext) {
  return SCHRITTE.filter((schritt) => !schritt.wenn || schritt.wenn(kontext));
}
