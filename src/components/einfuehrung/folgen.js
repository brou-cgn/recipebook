/**
 * Die Folgen der Einführung je Seite, in der Reihenfolge, in der sie laufen (.claude/skills/onboarding-videos/regeln.md, R8): zuerst die
 * der Seite selbst, sie heißt wie die Seite; dann je Funktion, die später dazukam, eine eigene. Wer die Seite schon kennt, sieht so nur
 * die neue Folge, und wer neu ist, alle nacheinander.
 *
 * Hier stehen nur die Namen der weiteren Folgen (`kochbuch: ['kochbuch-vorrat']`), ihre Schritte stehen bei der Seite (`folgen` in
 * ihrer Datei, seiten.js): Diese Datei lädt die App beim Start, die Schritte erst, wenn eine Folge dran ist.
 *
 * Der Name einer Folge steht am Profil, sobald jemand sie gesehen hat (`einfuehrungenGesehen`, höchstens 50 Einträge, firestore.rules).
 * Er bleibt deshalb, wie er ist, und wird nie neu vergeben, auch wenn es die Folge nicht mehr gibt.
 *
 * Die Rezeptansicht hat mehr Stellen, als eine kurze Einführung fasst: Ihre Folgen teilen sie auf, und je geöffnetem Rezept läuft
 * eine (app/useSeitenEinfuehrung.js). „Chefkoch & mehr“ hat eine für „Mein Netzwerk“: Die Kachel hat nur, wem die Funktion
 * freigeschaltet ist. Ebenso der Kochmodus: Mehrere Rezepte zugleich kocht nur, wessen Rolle es darf.
 */
const WEITERE = {
  rezeptansicht: ['rezeptansicht-danach', 'rezeptansicht-veroeffentlichen'],
  kochmodus: ['kochmodus-mehrere'],
  chefkoch: ['chefkoch-netzwerk'],
};

/**
 * Folgen, die an einer Berechtigung der Rolle hängen (regeln.md R8): Wer die Funktion nicht hat, für den steht die Folge nicht an.
 * Sie gilt dann auch nach „Überspringen“ nicht als gesehen und kommt, sobald er die Funktion hat.
 */
const BRAUCHT = { 'chefkoch-netzwerk': 'follow', 'kochmodus-mehrere': 'parallelKochen' };

/**
 * @param {string} seite - Schlüssel aus seiten.js
 * @param {?object} [currentUser] - mit den Rechten seiner Rolle; ohne ihn alle Folgen der Seite (Einstellungen, Sichtprüfung)
 * @returns {string[]} die Namen ihrer Folgen
 */
export default function folgenVon(seite, currentUser = null) {
  const alle = [seite, ...(WEITERE[seite] || [])];
  return currentUser ? alle.filter((folge) => !BRAUCHT[folge] || Boolean(currentUser[BRAUCHT[folge]])) : alle;
}
