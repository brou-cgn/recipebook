/**
 * Guest-list sync between an Event and every Menu linked to it
 * (menu.eventId/menu.eventOwnerId), used by both EventForm and MenuForm so
 * the two sides never have to duplicate this logic (and can't drift apart).
 *
 * The rule is simple: whichever side a guest is added to or removed from,
 * the resulting full guest list is pushed onto the other side. See
 * resolveGuestLinkChoice for the one case that isn't a plain push - linking
 * a menu to an existing event where both already have guests of their own.
 */
import { calculateEventDrinks } from './eventsFirestore';
import { getMenusByEventId, updateMenu } from './menuFirestore';
import { getGuestDisplayName, computeGuestPreferenceMultipliers, countGuestsByCategory } from './guestPreferences';
import { categoryHasOwnBudget, getDrinkParentCategoryId, mergePredefinedDrinks } from './drinkCategories';

/** Same ids, in whatever order */
export const sameIds = (a, b) => {
  const listA = Array.isArray(a) ? a : [];
  const listB = Array.isArray(b) ? b : [];
  return listA.length === listB.length && listA.every((id) => listB.includes(id));
};

/**
 * Sets `descriptionGuestIds` to `guestIds` on every menu linked to this event.
 * @param {string} eventOwnerId
 * @param {string} eventId
 * @param {string[]} guestIds
 */
export const pushGuestIdsToLinkedMenus = async (eventOwnerId, eventId, guestIds) => {
  if (!eventOwnerId || !eventId) return;
  try {
    const linkedMenus = await getMenusByEventId(eventOwnerId, eventId);
    await Promise.all(
      linkedMenus
        .filter((menu) => !sameIds(menu.descriptionGuestIds, guestIds))
        .map((menu) => updateMenu(menu.id, { descriptionGuestIds: guestIds }))
    );
  } catch (err) {
    console.error('[guestLinkSync] Error pushing guests to linked menus:', err);
  }
};

/** The event's fields that follow from its drinks: factors and units only of drinks it still has, and their categories. */
const drinkFields = (event, drinkIds, drinks) => {
  const ofDrinks = (map) => Object.fromEntries(Object.entries(map || {}).filter(([id]) => drinkIds.includes(id)));
  const categories = drinkIds
    .map((drinkId) => drinks.find(({ id }) => id === drinkId)?.kategorie)
    .filter(Boolean)
    .map((id) => (categoryHasOwnBudget(id) ? id : getDrinkParentCategoryId(id) || id));
  return {
    customDrinkIds: drinkIds,
    drinkDistributionFactors: ofDrinks(event.drinkDistributionFactors),
    drinkSelectedEinheiten: ofDrinks(event.drinkSelectedEinheiten),
    categories: [...new Set(categories)],
  };
};

/**
 * Saves the menu's guests, and its drinks when given, on the linked event and recalculates it. Everything else stays as it is.
 * Rejects when that fails: only the caller can tell the user.
 * @param {Object} params
 * @param {Object} params.event - The event as it is now, with its `id`
 * @param {string} params.ownerId - Owner of the event
 * @param {string[]} params.guestIds
 * @param {string[]} [params.drinkIds]
 * @param {Array} params.guests - Guest profiles (names, preferences, child or adult)
 * @param {Array} params.customDrinks
 */
export const updateLinkedEvent = async ({ event, ownerId, guestIds, drinkIds, guests, customDrinks }) => {
  const { id: eventId, berechnung: _berechnung, ...fields } = event;
  const drinks = mergePredefinedDrinks(customDrinks, ownerId);
  const selected = guests.filter(({ id }) => guestIds.includes(id));
  const driverGuestIds = (event.driverGuestIds || []).filter((id) => guestIds.includes(id));
  await calculateEventDrinks({
    ...fields,
    ...(drinkIds && drinkFields(event, drinkIds, drinks)),
    // As in EventForm: the selected guests are the head count; without any, the number typed in there stays
    ...(selected.length > 0 && { guests: countGuestsByCategory(selected) }),
    selectedGuestIds: guestIds,
    driverGuestIds,
    // Stays German: stored with the event
    guestNamesById: Object.fromEntries(selected.map((guest) => [guest.id, getGuestDisplayName(guest) || 'Unbenannter Gast'])),
    guestPreferenceMultipliers: computeGuestPreferenceMultipliers(selected, drinks, driverGuestIds),
  }, eventId, ownerId);
};

/**
 * Resolves which guest list each side ends up with when linking a menu to an
 * existing event, per the user's choice (asked only when both sides already
 * have guests of their own - see GuestLinkConflictDialog).
 * @param {'event'|'menu'|'all'} choice
 * @param {string[]} eventGuestIds
 * @param {string[]} menuGuestIds
 * @returns {{eventGuestIds: string[], menuGuestIds: string[]}}
 */
export const resolveGuestLinkChoice = (choice, eventGuestIds, menuGuestIds) => {
  const eventIds = Array.isArray(eventGuestIds) ? eventGuestIds : [];
  const menuIds = Array.isArray(menuGuestIds) ? menuGuestIds : [];
  if (choice === 'event') {
    return { eventGuestIds: eventIds, menuGuestIds: eventIds };
  }
  if (choice === 'menu') {
    return { eventGuestIds: menuIds, menuGuestIds: menuIds };
  }
  const union = [...eventIds, ...menuIds.filter((id) => !eventIds.includes(id))];
  return { eventGuestIds: union, menuGuestIds: union };
};
