import { arrayMove } from '@dnd-kit/sortable';
import { applyItemOrder, createMenuSection, DRINKS_SECTION_NAME, istGetraenkeAbschnitt } from '../../utils/menuSections';
import { ortsTag } from '../../utils/ortsTag';
import { alsDatum } from '../../utils/zeitstempel';

let naechste = 0;
/**
 * Abschnitt, wie ihn das Formular braucht: mit einer Kennung (`id`), die nur hier gilt. Der Name taugt nicht dafür, ältere Menüs haben ihn
 * manchmal doppelt.
 */
const fuersFormular = (abschnitt) => {
  naechste += 1;
  return { ...abschnitt, id: `abschnitt-${naechste}`, recipeIds: [...new Set(abschnitt.recipeIds)] };
};

export const neuerAbschnitt = (name) => fuersFormular(createMenuSection(name));

/** Mit einem Event braucht das Menü einen Abschnitt für dessen Getränke */
export const mitGetraenkeAbschnitt = (sections) => (
  sections.some(istGetraenkeAbschnitt) ? sections : [...sections, neuerAbschnitt(DRINKS_SECTION_NAME)]
);

function abschnitteVon(menu) {
  if (menu?.sections?.length > 0) return menu.sections;
  if (menu?.recipeIds?.length > 0) return [createMenuSection('Alle Rezepte', menu.recipeIds)]; // sehr alte Menüs
  return [createMenuSection('Hauptspeise')];
}

/** Verknüpfung mit einem Event. `entfernt` und `reihenfolge` seiner Getränke kommen dort erst mit dem Speichern des Menüs an */
export const verknuepfung = (id, ownerId) => ({ id, ownerId, entfernt: [], reihenfolge: [] });

/**
 * Was beim Öffnen im Formular steht.
 * @param {object} [menu] - fehlt bei einem neuen Menü
 */
export function werteAus(menu) {
  const sections = abschnitteVon(menu).map(fuersFormular);
  return {
    name: menu?.name || '',
    description: menu?.description || '',
    descriptionGuestIds: menu?.descriptionGuestIds || [],
    menuDate: menu?.menuDate || ortsTag(alsDatum(menu?.createdAt) ?? new Date()),
    foto: menu?.image || '',
    sections: menu?.eventId ? mitGetraenkeAbschnitt(sections) : sections,
    verknuepft: menu?.eventId ? verknuepfung(menu.eventId, menu.eventOwnerId) : null,
  };
}

/** Eingaben von vorhin mit neuen Kennungen: Nach einem Neustart zählt `naechste` wieder von vorn */
export const mitNeuenKennungen = (werte) => ({ ...werte, sections: werte.sections.map(fuersFormular) });

const istLeer = ({ recipeIds, drinkIds = [] }) => recipeIds.length === 0 && drinkIds.length === 0;

/** Zum Vergleichen, ob sich etwas geändert hat. Den Abschnitt für die Getränke eines Events legt das Formular selbst an, leer zählt er nicht */
export const stand = ({ sections, ...werte }) => JSON.stringify([
  werte,
  sections.filter((abschnitt) => !istGetraenkeAbschnitt(abschnitt) || !istLeer(abschnitt)).map(({ id: _kennung, ...abschnitt }) => abschnitt),
]);

/** Das Menü, wie es gespeichert wird, bis auf das Rasterbild (rasterbild.js) */
export const menueAus = ({ name, description, descriptionGuestIds, menuDate, foto, sections, verknuepft }, { menu, userId }) => ({
  id: menu?.id,
  name: name.trim(),
  description: description.trim(),
  descriptionGuestIds,
  menuDate,
  image: foto,
  createdBy: menu?.createdBy || userId,
  sections: sections.map(({ id: _kennung, ...abschnitt }) => abschnitt),
  recipeIds: sections.flatMap(({ recipeIds }) => recipeIds), // für alles, was Abschnitte nicht kennt
  eventId: verknuepft?.id || null,
  eventOwnerId: verknuepft?.ownerId || null,
});

/**
 * Was in einem Abschnitt zu sehen ist, in seiner Reihenfolge. Rezepte, die es nicht mehr gibt oder die man nicht sehen darf, bleiben im Menü
 * gespeichert, stehen aber nicht da. Im Abschnitt „Drinks“ kommen die Getränke des Events und eigene dazu, jedes nur einmal: Zu einem Rezept,
 * das schon dasteht, fehlt sein Getränk.
 *
 * @param {object} abschnitt
 * @param {Array<object>} recipes
 * @param {Array<{id: string, recipeId?: string}>} imEvent - Getränke des Events in ihrer Reihenfolge
 * @returns {Array<{key: string, art: 'recipe'|'event'|'manual', id: string, rezept?: object}>} `key` steht so in `itemOrder`
 */
export function eintraegeVon(abschnitt, recipes, imEvent) {
  const { recipeIds, drinkIds = [], itemOrder } = abschnitt;
  const rezepte = recipeIds.flatMap((id) => recipes.find((rezept) => rezept.id === id) ?? [])
    .map((rezept) => ({ key: `recipe:${rezept.id}`, art: 'recipe', id: rezept.id, rezept }));
  if (!istGetraenkeAbschnitt(abschnitt)) return rezepte;
  const ausEvent = imEvent.filter(({ recipeId }) => !recipeIds.includes(recipeId)).map(({ id }) => ({ key: `event:${id}`, art: 'event', id }));
  const eigene = drinkIds.filter((id) => !ausEvent.some((getraenk) => getraenk.id === id)).map((id) => ({ key: `manual:${id}`, art: 'manual', id }));
  return applyItemOrder(itemOrder, [...rezepte, ...ausEvent, ...eigene], ({ key }) => key);
}

/** Neue Reihenfolge für die sichtbaren ids. Was nicht zu sehen ist, behält seinen Platz */
const ordne = (ids, sichtbar) => {
  const folge = [...sichtbar];
  return ids.map((id) => (sichtbar.includes(id) ? folge.shift() : id));
};

/**
 * Zieht einen Eintrag an den Platz eines anderen.
 * @returns {{abschnitt: object, reihenfolge: string[]}} der Abschnitt und die Getränke des Events in neuer Reihenfolge
 */
export function verschiebeEintrag(abschnitt, eintraege, von, nach, imEvent) {
  const keys = eintraege.map(({ key }) => key);
  const neu = arrayMove(eintraege, keys.indexOf(von), keys.indexOf(nach));
  const ids = (art) => neu.filter((eintrag) => eintrag.art === art).map(({ id }) => id);
  return {
    abschnitt: {
      ...abschnitt,
      recipeIds: ordne(abschnitt.recipeIds, ids('recipe')),
      ...(abschnitt.drinkIds && { drinkIds: ordne(abschnitt.drinkIds, ids('manual')) }),
      ...(istGetraenkeAbschnitt(abschnitt) && { itemOrder: neu.map(({ key }) => key) }),
    },
    reihenfolge: ordne(imEvent.map(({ id }) => id), ids('event')),
  };
}

/** Setzt eine id an einen Platz, ohne Angabe ans Ende. Steht sie schon da, bleibt alles */
export const mit = (ids, id, index = ids.length) => (ids.includes(id) ? ids : ids.toSpliced(index, 0, id));

/** Stellt ein Rezept in einen Abschnitt und nimmt es aus allen anderen: Es steht nur einmal im Menü */
export function mitRezept(sections, abschnittId, id, index) {
  if (!sections.some((abschnitt) => abschnitt.id === abschnittId)) return sections;
  return sections.map((abschnitt) => ({
    ...abschnitt,
    recipeIds: abschnitt.id === abschnittId ? mit(abschnitt.recipeIds, id, index) : abschnitt.recipeIds.filter((anderes) => anderes !== id),
  }));
}

export const mitGetraenk = (sections, abschnittId, id, index) => sections.map((abschnitt) => (
  abschnitt.id === abschnittId ? { ...abschnitt, drinkIds: mit(abschnitt.drinkIds ?? [], id, index) } : abschnitt
));
