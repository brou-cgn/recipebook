/**
 * Wer darf ein Event lesen? Spiegelt firestore.rules (`match /users/{userId}/events/{eventId}`:
 * der Besitzer und Admins). Ein Menü abonniert sein verknüpftes Event nur für diese Nutzer: Alle
 * anderen (Gäste auf der Freigabe-Seite, angemeldete Mitglieder, denen das Event nicht gehört)
 * bekämen nur „permission-denied“, und „Getränke werden geladen …“ bliebe stehen.
 * eventLeserecht.test.js prüft, dass die Regel noch so lautet.
 * @param {{id?: string, role?: string}|null} nutzer - angemeldeter Nutzer (currentUser)
 * @param {string|null} eventOwnerId - Besitzer des Events (menu.eventOwnerId)
 * @returns {boolean}
 */
export const darfEventLesen = (nutzer, eventOwnerId) => Boolean(nutzer?.id && eventOwnerId)
  && (nutzer.id === eventOwnerId || nutzer.role === 'admin');

/**
 * Wer darf die Gästeprofile eines Mitglieds lesen? Spiegelt firestore.rules
 * (`match /guests/{userId}/profiles/{guestId}`): wie beim Event der Besitzer und Admins.
 * @param {{id?: string, role?: string}|null} nutzer - angemeldeter Nutzer (currentUser)
 * @param {string|null} besitzerId - wem die Gäste gehören (menu.authorId)
 * @returns {boolean}
 */
export const darfGaesteLesen = darfEventLesen;
