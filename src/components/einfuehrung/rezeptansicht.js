/**
 * Einführung der Rezeptansicht. Die Stellen hat der Eigentümer am 01.01.2027 ausgewählt und den Ablauf freigegeben
 * (docs/vorhaben/onboarding-videos.md, „Ablaufplan 3“). Aufbau eines Schritts: SeitenEinfuehrung.js.
 *
 * Neun Stellen sind für eine kurze Einführung zu viele, und eine gibt es nur an manchem Rezept. Deshalb drei Folgen, jede an einem
 * anderen geöffneten Rezept (app/useSeitenEinfuehrung.js):
 * - `rezeptansicht`, vor dem Kochen: Favorit, Portionen, Einkaufsliste, Kochmodus.
 * - `rezeptansicht-danach`, nach dem Kochen: Kochtagebuch, Bewerten, Teilen, Bearbeiten oder eigene Version. Wer keinen der
 *   beiden runden Knöpfe hat, endet bei Teilen: Dafür gibt es den Schritt mit dem Satz für das Ende (R12).
 * - `rezeptansicht-veroeffentlichen`: das Schloss am eigenen Rezept, das noch nicht alle sehen.
 *
 * Ein Fenster der App öffnet sich echt, und der Schritt danach zeigt es und schließt es über sein Kreuz
 * (.claude/skills/onboarding-videos/regeln.md, R12). Wo der echte Tipp veröffentlichte, etwas aus der App herausgäbe oder mitten in der Einführung wegführte (Schloss, Teilen,
 * Bearbeiten, eigene Version), zählt er nur (`ohneWirkung`). Echt bleiben Favorit und Portionen, sie lassen sich mit einem Tipp
 * zurücknehmen, und der Kochmodus am Ende der ersten Folge.
 *
 * Welche Schritte es gibt, liest `wenn` an der Seite ab: ob das Rezept schon Favorit ist, ob es Portionen hat, welchen runden Knopf
 * die Rolle hat. Das geht, weil jede Folge wartet, bis die Seite dasteht (`bereit`).
 *
 * Die Stellen setzt die Seite mit `data-einfuehrung`: `rezept-aktionen` an der Zeile der Knöpfe, sobald die Favoriten gelesen sind
 * (rezeptansicht/Aktionszeile.js), darin `rezept-veroeffentlichen`, `rezept-favorit` (mit `aria-pressed`), `rezept-einkaufsliste`,
 * `rezept-kochtagebuch`, `rezept-teilen` und `rezept-bewerten` (RecipeRating.js); `rezept-portionen` (rezeptansicht/Portionswahl.js),
 * `rezept-kochmodus` (rezeptansicht/Rezeptbilder.js), `rezept-bearbeiten` und `rezept-version` (rezeptansicht/RundeKnoepfe.js).
 * Ein Fenster erkennt sie an seiner Karte, das Kreuz an seinem Platz im Kopf des Fensters (unten `EINKAUF`, `KOCHTAGEBUCH`,
 * `BEWERTUNG`): rezeptansicht/EinkaufsDialoge.js und ShoppingListModal.js, CookDateModal.js, RatingModal.js.
 */

const ANSICHT = '.recipe-detail-container';

/**
 * Steht das Element auf der Seite, und ist es zu sehen? Die Knöpfe der Rezeptansicht stehen schon im Dokument, bevor ihre Symbole
 * geladen sind, bis dahin unsichtbar.
 */
const zuSehen = (el) => Boolean(el) && el.getClientRects().length > 0 && window.getComputedStyle(el).visibility !== 'hidden';

const finde = (selektor) => [...document.querySelectorAll(selektor)].find(zuSehen) || null;

const stelle = (name) => () => finde(`${ANSICHT} [data-einfuehrung="rezept-${name}"]`);
const gibtEs = (name) => () => Boolean(stelle(name)());

const favorit = stelle('favorit');
const portionen = stelle('portionen');

/** Ein Knopf, den nur drücken kann, wer es darf und wenn gerade nichts läuft */
const frei = (name) => () => finde(`${ANSICHT} button[data-einfuehrung="rezept-${name}"]:not(:disabled)`);

const teilen = frei('teilen');
/** Bearbeiten am Rezept, das man ändern darf, sonst die eigene Version; wer nur liest oder kommentiert, hat keinen von beiden */
const runderKnopf = () => stelle('bearbeiten')() || stelle('version')();

// Verlinkt das Rezept andere, fragt die Einkaufsliste zuerst nach deren Portionen: Dann steht dieses Fenster da
const EINKAUF = {
  karte: '.portion-selector-modal, .shopping-list-modal',
  kreuz: '.portion-selector-header .row-icon-button, .shopping-list-header .row-icon-button',
};
const KOCHTAGEBUCH = { karte: '.cook-date-modal', kreuz: '.cook-date-modal-header .row-icon-button' };
const BEWERTUNG = { karte: '.rating-modal', kreuz: '.rating-modal-header .row-icon-button' };

// Die Knöpfe stehen dicht nebeneinander: Je enger der Rahmen, desto weniger vom Nachbarn steht scharf daneben
const KNOPF_RAND = 4;

// So viele Zutaten stehen bei den Portionen mit im Rahmen: genug, um zu sehen, was der Tipp umrechnet. Die ganze Liste reichte bei
// einem langen Rezept bis unter die runden Knöpfe am unteren Rand, und die stünden dann scharf mitten im Rahmen
const ZUTATEN_IM_RAHMEN = 4;

/** Ein Knopf der Zeile öffnet sein Fenster: Der Tipp ist echt, erledigt ist der Schritt, sobald das Fenster dasteht */
const oeffnet = (text, name, fenster) => ({
  text,
  wenn: gibtEs(name),
  ziel: stelle(name),
  erledigt: () => Boolean(document.querySelector(fenster.karte)),
  rand: KNOPF_RAND,
});

/**
 * Das Fenster steht hell und scharf im Rahmen, der Satz daneben (R12). Bedienen lässt sich darin nur das Kreuz in seinem Kopf, es
 * trägt den Ring und schließt das Fenster; gespeichert wird dabei nichts. Ohne den Knopf `name` gibt es kein Fenster.
 */
const schliesst = (text, name, fenster) => ({
  text,
  wenn: gibtEs(name),
  fenster: fenster.karte,
  ziel: () => finde(fenster.karte),
  bedienbar: () => finde(fenster.kreuz),
  ring: true,
  ereignis: 'click',
  ohneNachklang: true,
  rand: KNOPF_RAND,
});

/** Der Tipp zählt nur: Der echte gäbe das Rezept heraus, veröffentlichte es oder führte aus der Rezeptansicht weg */
const zaehltNur = (text, ziel) => ({ text, wenn: () => Boolean(ziel()), ziel, ereignis: 'click', ohneWirkung: true, rand: KNOPF_RAND });

// Vor dem Kochen, am ersten geöffneten Rezept
const SCHRITTE = [
  {
    text: 'rezeptFavorit',
    // Ist das Rezept schon Favorit, nähme der Tipp es wieder heraus
    wenn: () => favorit()?.getAttribute('aria-pressed') === 'false',
    ziel: favorit,
    erledigt: (ziel) => ziel.getAttribute('aria-pressed') === 'true',
    rand: KNOPF_RAND,
  },
  {
    text: 'rezeptPortionen',
    wenn: gibtEs('portionen'),
    // Hervorgehoben ist die Kopfzeile „Zutaten für …“ in ihrer ganzen Breite, bedienen lässt sich darin die Wahl der Portionen
    ziel: () => portionen()?.closest('.section-header') || null,
    bedienbar: () => portionen(),
    // Der Rahmen reicht bis zur vierten Zutat: Dort sieht man, was der Tipp umgerechnet hat
    bis: (ziel) => {
      const zutaten = ziel.closest('.recipe-section')?.querySelectorAll('.ingredients-list > li') || [];
      return zutaten[Math.min(zutaten.length, ZUTATEN_IM_RAHMEN) - 1] || null;
    },
    ereignis: 'click',
    trifft: (element) => Boolean(element.closest('button')),
  },
  oeffnet('rezeptEinkauf', 'einkaufsliste', EINKAUF),
  schliesst('rezeptEinkaufZu', 'einkaufsliste', EINKAUF),
  {
    text: 'rezeptKochmodus',
    wenn: gibtEs('kochmodus'),
    ziel: stelle('kochmodus'),
    // Der Tipp öffnet den Kochmodus: Danach steht die Rezeptansicht nicht mehr da, an der die Einführung es ablesen könnte
    ereignis: 'click',
    verlaesst: true,
    rand: KNOPF_RAND,
  },
];

// Nach dem Kochen, am nächsten geöffneten Rezept. Teilen und einen der beiden runden Knöpfe hat nur, wessen Rolle es darf
const DANACH = [
  oeffnet('rezeptKochtagebuch', 'kochtagebuch', KOCHTAGEBUCH),
  schliesst('rezeptKochtagebuchZu', 'kochtagebuch', KOCHTAGEBUCH),
  oeffnet('rezeptBewerten', 'bewerten', BEWERTUNG),
  schliesst('rezeptBewertenZu', 'bewerten', BEWERTUNG),
  // Teilen gibt es einmal: mit „… es geht weiter“, wenn ein runder Knopf folgt, sonst als letzten Schritt mit „… zu Ende“
  zaehltNur('rezeptTeilen', () => (runderKnopf() ? teilen() : null)),
  zaehltNur('rezeptTeilenEnde', () => (runderKnopf() ? null : teilen())),
  zaehltNur('rezeptBearbeiten', stelle('bearbeiten')),
  zaehltNur('rezeptEigeneVersion', stelle('version')),
];

// Am ersten eigenen Rezept, das noch nicht alle sehen und das er veröffentlichen darf
const VEROEFFENTLICHEN = [zaehltNur('rezeptVeroeffentlichen', frei('veroeffentlichen'))];

export default {
  // `bereich`: Name der Seite in i18n/texte/bereiche.js
  bereich: 'rezeptansicht',
  bereit: gibtEs('aktionen'),
  schritte: SCHRITTE,
  folgen: { 'rezeptansicht-danach': DANACH, 'rezeptansicht-veroeffentlichen': VEROEFFENTLICHEN },
};
