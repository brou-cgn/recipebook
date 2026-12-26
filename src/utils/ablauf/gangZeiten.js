/**
 * Uhrzeit je Gang eines Menüs (Abendplaner Paket 10, Tracker docs/vorhaben/abendplaner.md).
 *
 * Gespeichert am Menü als `gangZeiten: [{sektionName, beginn}]`, `beginn` in Minuten seit Mitternacht am Tag des
 * Essens wie im Planer (19:30 Uhr ist 1170, 0:15 Uhr nach dem Essen ist 1455). Bewusst nicht in `sections`: Die
 * schreibt auch der Eigentümer eines verknüpften Events, und immer als Ganzes. Zugeordnet wird über den Namen
 * (im Formular eindeutig): Wer Gänge umsortiert, behält ihre Uhrzeit.
 *
 * Hier wird nur gerechnet; gespeichert wird mit saveMenuGangZeiten (src/utils/menuFirestore.js).
 */
import { istDrinksSektion, menueSektionen } from '../weinbegleitung/gang';

/** Vorschlag aus dem Event: Der erste Gang kommt so lange nach der Ankunft, jeder weitere so lange nach dem vorigen. */
export const MINUTEN_BIS_ERSTER_GANG = 30;
export const MINUTEN_JE_GANG = 45;
const TAG = 1440;
export const SPAETESTENS = 2 * TAG - 1;

const imRahmen = (minuten) => Math.min(SPAETESTENS, Math.max(0, minuten));
const istZeit = (minuten) => Number.isInteger(minuten) && minuten >= 0 && minuten <= SPAETESTENS;
const schluessel = (name) => (typeof name === 'string' ? name.trim().toLowerCase() : '');

/**
 * @param {string} text - „HH:MM“ (Eingabefeld, `startTime` des Events)
 * @returns {number|null} Minuten seit Mitternacht
 */
export function minutenAusUhrzeit(text) {
  const treffer = typeof text === 'string' ? text.match(/^([01]\d|2[0-3]):([0-5]\d)/) : null;
  return treffer ? Number(treffer[1]) * 60 + Number(treffer[2]) : null;
}

/**
 * @param {number|null} minuten
 * @returns {string} „HH:MM“ für das Eingabefeld, leer ohne Uhrzeit
 */
export function uhrzeitAusMinuten(minuten) {
  if (!istZeit(minuten)) return '';
  const amTag = minuten % TAG;
  return `${String(Math.floor(amTag / 60)).padStart(2, '0')}:${String(amTag % 60).padStart(2, '0')}`;
}

/**
 * Abschnitte eines Menüs, die als Gang serviert werden: mit mindestens einem Rezept, ohne „Drinks“. Alte Menüs ohne
 * Abschnitte haben einen Gang („Alle Rezepte“).
 * @param {Object} menu
 * @returns {Array<{name: string, recipeIds: Array<string>}>} in der Reihenfolge des Menüs
 */
export const sektionenAlsGang = (menu) => menueSektionen(menu)
  .filter((sektion) => typeof sektion?.name === 'string' && !istDrinksSektion(sektion.name) && sektion.recipeIds?.length > 0);

/** Gänge, die eine Uhrzeit bekommen. @returns {Array<{sektionName: string}>} */
export const gaengeMitUhrzeit = (menu) => sektionenAlsGang(menu).map((sektion) => ({ sektionName: sektion.name }));

/**
 * @param {Object} menu
 * @param {string} sektionName
 * @returns {number|null} gespeicherte Uhrzeit eines Gangs
 */
export function zeitFuerSektion(menu, sektionName) {
  if (!Array.isArray(menu?.gangZeiten)) return null;
  const beginn = menu.gangZeiten.find((eintrag) => schluessel(eintrag?.sektionName) === schluessel(sektionName))?.beginn;
  return istZeit(beginn) ? beginn : null;
}

/**
 * `gangZeiten`, nachdem im Ablauf ein Gang nach hinten gerückt ist (dauer.js). Einträge zu Gängen, die es gerade nicht gibt, bleiben.
 * @param {Array<{sektionName: string, beginn: number}>} gangZeiten
 * @param {Array<{name: string, beginn: number}>} gaenge - aus dem Plan
 */
export const mitZeitenAusPlan = (gangZeiten, gaenge) => gangZeiten.map((eintrag) => {
  const gang = gaenge.find(({ name }) => schluessel(name) === schluessel(eintrag.sektionName));
  return gang ? { ...eintrag, beginn: gang.beginn } : eintrag;
});

/** Hat jeder Gang eine Uhrzeit? Erst dann lässt sich ein Ablauf planen. */
export const hatAlleUhrzeiten = (menu) => gaengeMitUhrzeit(menu).every((gang) => zeitFuerSektion(menu, gang.sektionName) !== null);

/** Fehlende Uhrzeiten: 45 Minuten nach dem Gang davor, am Anfang 45 Minuten vor dem ersten bekannten. */
export function ergaenzeZeiten(zeiten) {
  const erste = zeiten.findIndex((zeit) => zeit !== null);
  if (erste < 0) return zeiten;
  const ergaenzt = [...zeiten];
  for (let i = erste - 1; i >= 0; i--) ergaenzt[i] = imRahmen(ergaenzt[i + 1] - MINUTEN_JE_GANG);
  for (let i = erste + 1; i < ergaenzt.length; i++) ergaenzt[i] ??= imRahmen(ergaenzt[i - 1] + MINUTEN_JE_GANG);
  return ergaenzt;
}

/**
 * Vorschlag aus der Startzeit des verknüpften Events (Ankunft der Gäste).
 * @param {number} anzahl - Gänge
 * @param {string} startTime - „HH:MM“
 * @returns {Array<number>|null}
 */
export function zeitenAusAnkunft(anzahl, startTime) {
  const ankunft = minutenAusUhrzeit(startTime);
  if (ankunft === null || anzahl < 1) return null;
  return Array.from({ length: anzahl }, (_, i) => imRahmen(ankunft + MINUTEN_BIS_ERSTER_GANG + i * MINUTEN_JE_GANG));
}

/**
 * Neue Uhrzeit für einen Gang. Alle späteren Gänge rücken um denselben Abstand mit, damit eigene Pausen bleiben;
 * leere Gänge füllen sich im 45-Minuten-Abstand. `zeiten` ist der Stand vor der Eingabe: Ein Eingabefeld meldet
 * beim Tippen Zwischenstände (2 Uhr auf dem Weg zu 20 Uhr), die sonst aufeinander aufbauten.
 * @param {Array<number|null>} zeiten
 * @param {number} index
 * @param {number|null} uhrzeit - Minuten seit Mitternacht; null leert nur diesen Gang
 * @returns {Array<number|null>}
 */
export function setzeZeit(zeiten, index, uhrzeit) {
  if (uhrzeit === null) return zeiten.map((zeit, i) => (i === index ? null : zeit));
  const davor = index > 0 ? zeiten[index - 1] : null;
  // 0:15 Uhr nach einem Gang um 23:30 Uhr liegt am nächsten Tag; 19:00 nach 20:15 Uhr ist eher ein Tippfehler.
  const beginn = davor !== null && davor - uhrzeit > TAG / 2 ? uhrzeit + TAG : uhrzeit;
  const bisher = zeiten[index];
  return ergaenzeZeiten(zeiten.map((zeit, i) => {
    if (i === index) return beginn;
    return i > index && zeit !== null && bisher !== null ? imRahmen(zeit + beginn - bisher) : zeit;
  }));
}

/**
 * Stand für die Eingabe: gespeicherte Uhrzeiten (neue Gänge ergänzt), sonst der Vorschlag aus dem Event, sonst leer.
 * @param {Object} menu
 * @param {Array<{sektionName: string}>} gaenge - gaengeMitUhrzeit(menu)
 * @param {Object|null} event - verknüpftes Event, wenn lesbar
 * @returns {{zeiten: Array<number|null>, ausEvent: boolean}}
 */
export function startZeiten(menu, gaenge, event) {
  const gespeichert = gaenge.map((gang) => zeitFuerSektion(menu, gang.sektionName));
  if (gespeichert.some((zeit) => zeit !== null)) return { zeiten: ergaenzeZeiten(gespeichert), ausEvent: false };
  const vorschlag = zeitenAusAnkunft(gaenge.length, event?.startTime);
  return vorschlag ? { zeiten: vorschlag, ausEvent: true } : { zeiten: gespeichert, ausEvent: false };
}

/** Erster Gang, der vor dem Gang davor beginnt; -1, wenn die Reihenfolge stimmt. Erlaubt, aber oft ein Tippfehler. */
export const gangVorVorgaenger = (zeiten) => zeiten.findIndex(
  (zeit, i) => i > 0 && zeit !== null && zeiten[i - 1] !== null && zeit < zeiten[i - 1],
);

/**
 * Wert für `menus/{id}.gangZeiten`.
 * @returns {Array<{sektionName: string, beginn: number}>|null} null, wenn kein Gang eine Uhrzeit hat (Feld entfällt)
 */
export function zuSpeichern(gaenge, zeiten) {
  const eintraege = gaenge.flatMap((gang, i) => (zeiten[i] === null ? [] : [{ sektionName: gang.sektionName, beginn: zeiten[i] }]));
  return eintraege.length > 0 ? eintraege : null;
}
