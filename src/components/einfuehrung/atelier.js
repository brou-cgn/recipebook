/**
 * Einführung des Kochateliers. Der Eigentümer hat für diese Seite keine Schritte genannt, sie sind ein Vorschlag
 * (docs/vorhaben/onboarding-videos.md): die oberste Karte des Stapels wischen, „Meine Auswahl“ öffnen und wieder schließen, den Filter
 * öffnen. Aufbau eines Schritts: SeitenEinfuehrung.js.
 *
 * Die Abstimmung ist echt: Das gewischte Rezept ist danach geparkt, archiviert oder ein Kandidat, und es steht in „Meine Auswahl“.
 *
 * Die Stellen setzt die Seite: `data-einfuehrung="stapel"` mit `data-gestimmt` und `data-einfuehrung="stapel-karte"` (Stapel.js),
 * `data-einfuehrung="atelier-auswahl"` und `"atelier-filter"` an den runden Knöpfen (AtelierKnopf.js),
 * `data-einfuehrung="atelier-auswahl-offen"` an der offenen Auswahl (Tagesmenu.js).
 */

/** Steht das Element auf der Seite, oder ist es nur für eine andere Bildschirmbreite da? */
const zuSehen = (el) => el.getClientRects().length > 0;

const finde = (selektor) => [...document.querySelectorAll(selektor)].find(zuSehen) || null;

const auswahlOffen = () => Boolean(finde('[data-einfuehrung="atelier-auswahl-offen"]'));

/** Die runden Knöpfe tragen nur ein Symbol: Ihr Name steht in der Beschriftung für Hilfsmittel */
const beschriftung = (ziel) => ziel.getAttribute('aria-label') || '';

// Wie oft im Stapel schon abgestimmt war, als die Einführung ihn zum ersten Mal sah
const anfang = new WeakMap();

/**
 * Der Platz der obersten Karte, soweit sie über der unteren Leiste zu sehen ist: Die Karte selbst bewegt sich beim Wischen, der
 * Rahmen soll stehen bleiben. Ohne Karte gibt es nichts zu wischen.
 */
function kartenplatz() {
  const platz = finde('[data-einfuehrung="stapel-karte"]');
  const stapel = platz?.parentElement;
  if (!stapel?.querySelector('.tagesmenu-card-top')) return null;
  if (!anfang.has(stapel)) anfang.set(stapel, stapel.dataset.gestimmt);
  return platz;
}

// Die runden Knöpfe schweben über dem Rezept: Je enger der Rahmen, desto weniger von dessen Text steht scharf neben dem Knopf
const KNOPF_RAND = 4;

// „Meine Auswahl“ hat nur, wessen Rolle die Funktion „Testmodus Tagesmenü“ hat (Tagesmenu.js)
const mitAuswahl = ({ currentUser }) => currentUser.tagesmenuTestmode !== false;

const SCHRITTE = [
  {
    text: 'atelierStapel',
    geste: 'wischen',
    ziel: kartenplatz,
    // Die Berührung gehört dem Stapel, in dem die Karte liegt
    bedienbar: (ziel) => ziel.parentElement,
    erledigt: (ziel) => ziel.parentElement.dataset.gestimmt !== anfang.get(ziel.parentElement),
    rand: 4,
  },
  {
    text: 'atelierAuswahl',
    wenn: mitAuswahl,
    ziel: () => (auswahlOffen() ? null : finde('[data-einfuehrung="atelier-auswahl"]')),
    erledigt: auswahlOffen,
    name: beschriftung,
    rund: true,
    rand: KNOPF_RAND,
    // Die Knöpfe stehen mit dem Stapel da. Fehlt einer, kommt er auch nicht mehr.
    geduld: 600,
  },
  {
    text: 'atelierZurueck',
    wenn: mitAuswahl,
    ziel: () => (auswahlOffen() ? finde('[data-einfuehrung="atelier-auswahl"]') : null),
    erledigt: () => !auswahlOffen(),
    name: beschriftung,
    rund: true,
    rand: KNOPF_RAND,
    geduld: 600,
  },
  {
    text: 'atelierFilter',
    // Ohne Rezepte im Atelier (leere Liste) erklärte die Einführung sonst nur den Filter und gälte danach als gesehen
    ziel: () => (finde('[data-einfuehrung="stapel"], [data-einfuehrung="atelier-auswahl"]') ? finde('[data-einfuehrung="atelier-filter"]') : null),
    ereignis: 'click',
    // Der Tipp öffnet den Filter: Die Einführung ist damit zu Ende und steht ihm nicht im Weg
    verlaesst: true,
    rund: true,
    rand: KNOPF_RAND,
    geduld: 600,
  },
];

// `bereich`: Name der Seite in i18n/texte/bereiche.js, die lange Form wie im Menü
export default { bereich: 'kochatelier', schritte: SCHRITTE };
