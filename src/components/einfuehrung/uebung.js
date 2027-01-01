/**
 * Eine Übung in einer Einführung (.claude/skills/onboarding-videos/regeln.md, R12): Der Handgriff läuft auf der Seite wie immer,
 * gespeichert wird nichts.
 *
 * Solange ein Schritt mit `uebung` seine Stelle zeigt, trägt das Element, das die Berührung bekommt, ein Attribut
 * (SeitenEinfuehrung.js). Die Seite fragt am Anfang des Handgriffs mit `istUebung` danach, lässt dann das Speichern aus und meldet
 * mit `meldeUebung`, was geübt wurde; der Schritt wartet auf diese Meldung (`ereignis: GEUEBT`).
 *
 * Ohne Einführung trägt kein Element das Attribut, und die Seite speichert wie immer.
 */
const ATTRIBUT = 'data-einfuehrung-uebung';

/** Name des Ereignisses, mit dem eine Seite eine Übung meldet; `detail` sagt, was geübt wurde */
export const GEUEBT = 'einfuehrung-geuebt';

/** @param {Element} stelle - das Element, das die Berührung des Schritts bekommt */
export const beginneUebung = (stelle) => stelle.setAttribute(ATTRIBUT, '');

/** @param {Element} stelle */
export const beendeUebung = (stelle) => stelle.removeAttribute(ATTRIBUT);

/**
 * @param {?Element} element - wo der Handgriff beginnt
 * @returns {boolean} ob eine Einführung dort gerade üben lässt
 */
export const istUebung = (element) => Boolean(element?.closest(`[${ATTRIBUT}]`));

/**
 * @param {Element} element - in der Stelle, an der geübt wurde
 * @param {string} was - was geübt wurde, so wie der Schritt es in `trifft` erwartet
 */
export const meldeUebung = (element, was) => element.dispatchEvent(new CustomEvent(GEUEBT, { bubbles: true, detail: was }));
