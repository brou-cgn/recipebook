import { GEUEBT } from './uebung';

/**
 * Einführung des Tagesmenüs im Kochatelier: die Kacheln einer gemeinsamen Liste, die Auswahl „Erzähl, wie war es?“ an einer Kachel,
 * „Zurück zum Swipestapel“ und der Filter. Die Stellen hat der Eigentümer am 02.01.2027 ausgewählt und den Ablauf freigegeben
 * (docs/vorhaben/onboarding-videos.md, „Ablaufplan 15“). Aufbau eines Schritts: SeitenEinfuehrung.js.
 *
 * - Der Tipp auf eine Kachel zählt nur (`ohneWirkung`): Der echte öffnete ihr Rezept und führte mitten in der Einführung weg.
 * - Die Auswahl an der Kachel ist eine Übung (.claude/skills/onboarding-videos/regeln.md, R12): Sie geht auf wie immer, die Antwort
 *   speichert die Kachel nicht (kochatelier/Kachel.js).
 * - Der Tipp auf „Zurück zum Swipestapel“ zählt nur: Das Tagesmenü bleibt stehen.
 * - Der Tipp auf den Filter ist echt: Er öffnet sich, und die Einführung ist zu Ende.
 *
 * Sie beginnt, wenn das Tagesmenü einer gemeinsamen Liste mit mindestens einer Kachel dasteht: Das meldet die Seite selbst
 * (Tagesmenu.js, gemeldet.js). Die Einführung des Ateliers (atelier.js) gilt dem Stapel. Liegt der Filter über dem Tagesmenü,
 * wartet sie, bis er zu ist (`bereit`).
 *
 * Nicht jede Stelle gibt es immer: Die Auswahl fehlt an einem Rezept, das schon in der Zielliste liegt, „Zurück zum Swipestapel“
 * am Ende des Stapels, und der Filter, wenn es dort nichts zu filtern gibt. Ihr Schritt entfällt dann, und der letzte, der bleibt,
 * sagt in einer eigenen Fassung seines Satzes das Ende an.
 *
 * Die Stellen setzt die Seite: `data-einfuehrung="atelier-zurueck"` und `"atelier-filter"` an den runden Knöpfen (AtelierKnopf.js);
 * die Kacheln und ihre Auswahl erkennt die Einführung an der Seite selbst (kochatelier/Kachelgruppe.js, Kachel.js).
 */

/** Steht das Element auf der Seite, oder ist es nur für eine andere Bildschirmbreite da? */
const zuSehen = (el) => el.getClientRects().length > 0;

const finde = (selektor) => [...document.querySelectorAll(selektor)].find(zuSehen) || null;

/** Die Kacheln der gemeinsamen Kandidaten */
const gitter = () => finde('.tagesmenu-results-group--gemeinsame-kandidaten .tagesmenu-results-tiles');

const ersteKachel = () => gitter()?.querySelector('.tagesmenu-results-tile') || null;

/** Die Auswahl „Erzähl, wie war es?“ der ersten Kachel, die eine hat */
const auswahl = () => gitter()?.querySelector('.tagesmenu-kachel-context-select') || null;

const zurueck = () => finde('[data-einfuehrung="atelier-zurueck"]');

const filter = () => finde('[data-einfuehrung="atelier-filter"]');

/** Der Filter liegt über der ganzen Seite (TagesmenuFilterOverlay.js) */
const filterOffen = () => Boolean(document.querySelector('.tagesmenu-filter-overlay'));

// Die runden Knöpfe schweben über den Kacheln: Je enger der Rahmen, desto weniger von ihnen steht scharf neben dem Knopf
const KNOPF_RAND = 4;

// Die Stellen stehen mit dem Tagesmenü da. Fehlt eine, kommt sie auch nicht mehr
const STEHT_DA = 600;

/**
 * Bis wohin der Rahmen um die Kacheln reicht: um alle, bei mehr als zwei Reihen um die ersten zwei. Darunter hat der Satz Platz,
 * sonst läge er am kleinen Handy auf der ersten Reihe. Eine einzelne Kachel steht allein im Rahmen.
 */
function bisKachel(erste) {
  const kacheln = [...erste.parentElement.children];
  if (kacheln.length < 2) return null;
  const jeReihe = kacheln.filter((kachel) => kachel.offsetTop === erste.offsetTop).length;
  // Die zweite Reihe ist voll, wenn es eine dritte gibt. Sonst das ganze Gitter: Die letzte Kachel einer halben Reihe steht links
  return kacheln.length > 2 * jeReihe ? kacheln[2 * jeReihe - 1] : erste.parentElement;
}

const KACHELN = {
  ziel: ersteKachel,
  bis: bisKachel,
  // Jede Kachel im Rahmen nimmt den Tipp
  bedienbar: (ziel) => ziel.parentElement,
  ereignis: 'click',
  ohneWirkung: true,
  // Solange die Kacheln die Stelle sind, nimmt die Auswahl an einer Kachel keinen Tipp (Tagesmenu.css): Er gehört der Kachel
  uebung: true,
};

const WIE_WAR_ES = {
  ziel: () => auswahl()?.closest('.tagesmenu-results-tile') || null,
  // Über dem Symbol liegt unsichtbar die Auswahl des Handys: Sie bekommt den Tipp und trägt den Ring
  bedienbar: (ziel) => ziel.querySelector('.tagesmenu-kachel-context-select'),
  ring: true,
  // Eine Übung: Die Auswahl geht auf wie immer, die Kachel speichert die Antwort nicht und meldet sie
  uebung: true,
  ereignis: GEUEBT,
  geduld: STEHT_DA,
};

const ZURUECK = {
  ziel: zurueck,
  ereignis: 'click',
  // Der Tipp zählt nur: Der echte führte zum Stapel, und das Tagesmenü stünde für den nächsten Schritt nicht mehr da
  ohneWirkung: true,
  rund: true,
  rand: KNOPF_RAND,
  geduld: STEHT_DA,
};

// Was nach einem Schritt noch kommt, steht fest, sobald die Einführung beginnt (`wenn`): Die Seite steht dann da
const nachKacheln = () => Boolean(auswahl() || zurueck() || filter());
const nachWieWarEs = () => Boolean(zurueck() || filter());

const SCHRITTE = [
  { ...KACHELN, text: 'tagesmenueKacheln', wenn: nachKacheln },
  { ...KACHELN, text: 'tagesmenueKachelnEnde', wenn: () => !nachKacheln() },
  { ...WIE_WAR_ES, text: 'tagesmenueWieWarEs', wenn: () => Boolean(auswahl()) && nachWieWarEs() },
  { ...WIE_WAR_ES, text: 'tagesmenueWieWarEsEnde', wenn: () => Boolean(auswahl()) && !nachWieWarEs() },
  { ...ZURUECK, text: 'tagesmenueZurueck', wenn: () => Boolean(zurueck() && filter()) },
  { ...ZURUECK, text: 'tagesmenueZurueckEnde', wenn: () => Boolean(zurueck() && !filter()) },
  {
    text: 'tagesmenueFilter',
    wenn: () => Boolean(filter()),
    ziel: filter,
    ereignis: 'click',
    // Der Tipp öffnet den Filter: Die Einführung ist damit zu Ende und steht ihm nicht im Weg
    verlaesst: true,
    rund: true,
    rand: KNOPF_RAND,
    geduld: STEHT_DA,
  },
];

// `bereich`: Name der Seite in i18n/texte/bereiche.js
export default { bereich: 'tagesmenue', bereit: () => Boolean(ersteKachel()) && !filterOffen(), schritte: SCHRITTE };
