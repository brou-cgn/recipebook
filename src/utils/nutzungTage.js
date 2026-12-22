/**
 * Nutzungszähler im Küchenbetrieb (Fahrplan zum Abendplaner, Paket 5, PR 2): rechnet die
 * Tagesdokumente nutzungTage/{JJJJ-MM-TT} (functions/nutzungZaehler.js) in Spalten für die Tabelle
 * um, je Woche oder je Tag. Ohne Firestore, damit es ohne Mocks testbar ist; geladen wird in
 * nutzungFirestore.js.
 *
 * Die Dokumente enthalten nur Summen über alle Mitglieder, keine Namen und keine IDs.
 */

const TIME_ZONE = 'Europe/Berlin';

/** So viele Tage lädt die Tabelle (zehn Wochen). */
export const NUTZUNG_TAGE_LIMIT = 70;
/** Spalten der Wochenansicht. */
export const WOCHEN_SPALTEN = 8;
/** Spalten der Tagesansicht. */
export const TAGE_SPALTEN = 14;

/**
 * Zeilen der Tabelle in Lesereihenfolge. `pfad` zeigt auf den Zähler im Tagesdokument, `summe` auf
 * mehrere, die zusammengezählt werden. `stand: true` heißt: kein Tageszähler, sondern ein Stand über
 * die 7 Tage bis zum Tag; in der Woche gilt der Wert des letzten Tags.
 */
export const ZEILEN = Object.freeze([
  { gruppe: 'Planen', label: 'Menüs angelegt', pfad: 'menues.neu' },
  { gruppe: 'Planen', label: 'davon für einen späteren Tag', pfad: 'menues.fuerSpaeter', eingerueckt: true },
  { gruppe: 'Planen', label: 'davon mit Event', pfad: 'menues.mitEvent', eingerueckt: true },
  { gruppe: 'Planen', label: 'Abläufe gerechnet', pfad: 'ablaeufe.gerechnet' },
  { gruppe: 'Planen', label: 'Events angelegt', pfad: 'events.neu' },
  { gruppe: 'Kochen', label: 'Abende mit Menü (ab 3 Gerichten)', pfad: 'abende.geplant' },
  { gruppe: 'Kochen', label: 'davon gekocht laut Kochtagebuch', pfad: 'abende.gekocht', eingerueckt: true },
  { gruppe: 'Kochen', label: 'Gerichte dieser Abende', pfad: 'abende.gerichteGeplant' },
  { gruppe: 'Kochen', label: 'davon gekocht', pfad: 'abende.gerichteGekocht', eingerueckt: true },
  { gruppe: 'Kochen', label: 'Kochtagebuch-Einträge', pfad: 'kochtagebuch.neu' },
  { gruppe: 'Kochen', label: 'Kochmodus mit mehreren Rezepten', pfad: 'kochsitzungen.mehrereRezepte' },
  { gruppe: 'Kochen', label: 'Events am Tag', pfad: 'events.amTag' },
  { gruppe: 'Kochen', label: 'davon mit Menü', pfad: 'events.mitMenue', eingerueckt: true },
  { gruppe: 'Rezepte', label: 'Rezepte neu', pfad: 'rezepte.neu' },
  {
    gruppe: 'Rezepte',
    label: 'davon per Link',
    eingerueckt: true,
    summe: ['instagram', 'tiktok', 'youtube', 'pinterest', 'facebook', 'web'].map((q) => `rezepte.perLink.${q}`),
  },
  { gruppe: 'Rezepte', label: 'davon von Instagram', pfad: 'rezepte.perLink.instagram', eingerueckt: true },
  {
    gruppe: 'Rezepte',
    label: 'Importfehler',
    summe: ['instagram', 'tiktok', 'youtube', 'pinterest', 'facebook', 'web', 'ohneLink'].map((q) => `importFehler.${q}`),
  },
  { gruppe: 'Rezepte', label: 'KI-Aufrufe', pfad: 'ki.scanAufrufe' },
  { gruppe: 'Mitglieder', label: 'aktiv in 7 Tagen', pfad: 'personen.aktiv7Tage', stand: true },
  { gruppe: 'Mitglieder', label: 'planend in 7 Tagen', pfad: 'personen.planend7Tage', stand: true },
]);

/** Berliner Kalendertag (JJJJ-MM-TT) eines Zeitpunkts. */
export const berlinTag = (datum) => datum.toLocaleDateString('sv-SE', { timeZone: TIME_ZONE });

const alsUtc = (tag) => {
  const [jahr, monat, tagImMonat] = tag.split('-').map(Number);
  return new Date(Date.UTC(jahr, monat - 1, tagImMonat));
};
const ausUtc = (datum) => datum.toISOString().slice(0, 10);

/** Tag um n Tage verschoben (Kalenderrechnung). */
export function verschiebeTag(tag, tage) {
  const datum = alsUtc(tag);
  datum.setUTCDate(datum.getUTCDate() + tage);
  return ausUtc(datum);
}

/** Montag der Woche eines Tags. */
export function montagVon(tag) {
  const wochentag = (alsUtc(tag).getUTCDay() + 6) % 7; // Montag = 0
  return verschiebeTag(tag, -wochentag);
}

/** Kalenderwoche nach ISO 8601 (die Woche mit dem Donnerstag des Jahres). */
export function kalenderwoche(tag) {
  const donnerstag = alsUtc(verschiebeTag(montagVon(tag), 3));
  const jahresbeginn = new Date(Date.UTC(donnerstag.getUTCFullYear(), 0, 1));
  return 1 + Math.floor((donnerstag - jahresbeginn) / (7 * 24 * 60 * 60 * 1000));
}

const kurz = (tag) => `${tag.slice(8, 10)}.${tag.slice(5, 7)}.`;

/** Zahl an einem Pfad wie 'menues.neu', sonst null. */
function zahlAn(dokument, pfad) {
  const wert = pfad.split('.').reduce((knoten, teil) => (knoten && typeof knoten === 'object' ? knoten[teil] : undefined), dokument);
  return Number.isFinite(wert) ? wert : null;
}

/** Wert einer Zeile für ein Tagesdokument, null ohne Zähler. */
export function wertDerZeile(zeile, dokument) {
  if (!dokument) return null;
  if (zeile.summe) {
    const werte = zeile.summe.map((pfad) => zahlAn(dokument, pfad)).filter((wert) => wert !== null);
    return werte.length > 0 ? werte.reduce((a, b) => a + b, 0) : null;
  }
  return zahlAn(dokument, zeile.pfad);
}

/** Hat der Nachtlauf den Tag gerechnet? Ein Dokument nur mit dem Zähler der Kochsitzungen zählt nicht. */
export const istGerechnet = (dokument) => Boolean(dokument && dokument.berechnetAm);

/**
 * Spalten der Tagesansicht: die letzten `anzahl` Tage bis gestern, neueste zuerst. Heute fehlt, weil der
 * Nachtlauf ihn erst in der nächsten Nacht rechnet.
 * @param {Array<object>} tage - Tagesdokumente (Feld tag)
 * @param {string} heute - JJJJ-MM-TT (Berlin)
 * @param {number} [anzahl]
 * @return {Array<{schluessel, titel, untertitel, dokumente, tageGerechnet, tageGesamt, berechnetAm}>}
 */
export function tagesSpalten(tage, heute, anzahl = TAGE_SPALTEN) {
  const nachTag = new Map((tage || []).map((dokument) => [dokument.tag, dokument]));
  return Array.from({ length: anzahl }, (_, i) => {
    const tag = verschiebeTag(heute, -(i + 1));
    const dokument = nachTag.get(tag) || null;
    return {
      schluessel: tag,
      titel: kurz(tag),
      untertitel: alsUtc(tag).toLocaleDateString('de-DE', { weekday: 'short', timeZone: 'UTC' }),
      dokumente: dokument ? [dokument] : [],
      tageGerechnet: istGerechnet(dokument) ? 1 : 0,
      tageGesamt: 1,
      berechnetAm: dokument?.berechnetAm || null,
    };
  });
}

/**
 * Spalten der Wochenansicht: die letzten `anzahl` Wochen (Montag bis Sonntag) bis zur Woche von gestern,
 * neueste zuerst. Gezählt werden nur Tage bis gestern; die laufende Woche ist also unvollständig.
 */
export function wochenSpalten(tage, heute, anzahl = WOCHEN_SPALTEN) {
  const gestern = verschiebeTag(heute, -1);
  const neuesterMontag = montagVon(gestern);
  return Array.from({ length: anzahl }, (_, i) => {
    const montag = verschiebeTag(neuesterMontag, -7 * i);
    const sonntag = verschiebeTag(montag, 6);
    const bis = sonntag < gestern ? sonntag : gestern;
    const dokumente = (tage || [])
        .filter((dokument) => dokument.tag >= montag && dokument.tag <= bis)
        .sort((a, b) => (a.tag < b.tag ? -1 : 1));
    const tageGesamt = Math.round((alsUtc(bis) - alsUtc(montag)) / (24 * 60 * 60 * 1000)) + 1;
    return {
      schluessel: montag,
      titel: `KW ${kalenderwoche(montag)}`,
      untertitel: `${kurz(montag)}–${kurz(sonntag)}`,
      dokumente,
      tageGerechnet: dokumente.filter(istGerechnet).length,
      tageGesamt,
      berechnetAm: null,
    };
  });
}

/**
 * Wert einer Zeile in einer Spalte: Summe der Tage; bei einem Stand der Wert des letzten gerechneten
 * Tags. null, wenn kein Tag einen Wert hat.
 */
export function wertInSpalte(zeile, spalte) {
  const gerechnet = spalte.dokumente.filter(istGerechnet);
  const quelle = zeile.pfad === 'kochsitzungen.mehrereRezepte' ? spalte.dokumente : gerechnet;
  if (zeile.stand) {
    const letzter = gerechnet[gerechnet.length - 1];
    return letzter ? wertDerZeile(zeile, letzter) : null;
  }
  const werte = quelle.map((dokument) => wertDerZeile(zeile, dokument)).filter((wert) => wert !== null);
  return werte.length > 0 ? werte.reduce((a, b) => a + b, 0) : null;
}
