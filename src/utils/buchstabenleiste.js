/**
 * Rechenteil der Buchstabenleiste (components/Buchstabenleiste.js): der Buchstabenindex am rechten Rand der
 * alphabetisch sortierten Rezeptübersicht, wie in der Kontakte-App von iOS (Rückmeldung 18.12.2026).
 */

export const BUCHSTABEN = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
// Titel, die mit Zahl oder Zeichen beginnen
export const SONSTIGE = '#';

/**
 * Anfangsbuchstabe eines Titels für die Leiste. Umlaute und Akzente zählen zum Grundbuchstaben (Ä zu A, É zu E),
 * so wie die alphabetische Sortierung (localeCompare) sie einordnet. Alles andere, auch ein Leerzeichen am Anfang,
 * ist „#“: Die Sortierung stellt solche Titel vor die Buchstaben.
 */
export function buchstabeVon(titel) {
  const erstes = String(titel || '').charAt(0);
  const basis = erstes.normalize('NFD').charAt(0).toUpperCase().charAt(0);
  return basis >= 'A' && basis <= 'Z' ? basis : SONSTIGE;
}

/**
 * Erster Eintrag je Anfangsbuchstabe, in der Reihenfolge der Liste: Map Buchstabe → Schlüssel.
 * @param {Array<{ schluessel: string, titel: string }>} eintraege
 */
export function buchstabenAnker(eintraege) {
  const anker = new Map();
  eintraege.forEach(({ schluessel, titel }) => {
    const buchstabe = buchstabeVon(titel);
    if (!anker.has(buchstabe)) anker.set(buchstabe, schluessel);
  });
  return anker;
}

/**
 * Zeichen der Leiste: A bis Z immer, damit jeder Buchstabe an seinem festen Platz steht (wie in Kontakte).
 * „#“ nur, wenn es solche Titel gibt, und oben, weil die Sortierung sie vor die Buchstaben stellt.
 */
export function leistenZeichen(anker) {
  return anker.has(SONSTIGE) ? [SONSTIGE, ...BUCHSTABEN] : [...BUCHSTABEN];
}

/**
 * Wohin ein Zeichen springt: zu seinem ersten Eintrag; gibt es keinen, zum nächsten folgenden Buchstaben mit
 * Einträgen, nach dem letzten zum letzten davor.
 */
export function zielZeichen(zeichen, gewaehlt, anker) {
  const start = zeichen.indexOf(gewaehlt);
  if (start < 0) return null;
  for (let i = start; i < zeichen.length; i += 1) {
    if (anker.has(zeichen[i])) return zeichen[i];
  }
  for (let i = start - 1; i >= 0; i -= 1) {
    if (anker.has(zeichen[i])) return zeichen[i];
  }
  return null;
}

/**
 * Zu wenig Höhe (Handy quer): wie in iOS steht zwischen den Buchstaben ein Punkt für die ausgelassenen. Erster und
 * letzter bleiben. Ergebnis: Zeilen als { zeichen } oder { punkt: true }.
 */
export function sichtbareZeichen(zeichen, maxZeilen) {
  const anzahl = zeichen.length;
  if (anzahl <= maxZeilen) return zeichen.map((z) => ({ zeichen: z }));
  // Ungerade Zahl an Zeilen: Buchstabe, Punkt, Buchstabe, …, Buchstabe
  const zeilen = Math.max(3, maxZeilen % 2 === 0 ? maxZeilen - 1 : maxZeilen);
  const buchstabenZeilen = (zeilen + 1) / 2;
  const ergebnis = [];
  for (let i = 0; i < zeilen; i += 1) {
    if (i % 2 === 1) {
      ergebnis.push({ punkt: true });
    } else {
      const k = i / 2;
      ergebnis.push({ zeichen: zeichen[Math.round((k * (anzahl - 1)) / (buchstabenZeilen - 1))] });
    }
  }
  return ergebnis;
}

/**
 * Zeichen unter dem Finger. Die Mitte der ersten Zeile ist das erste Zeichen, die Mitte der letzten das letzte,
 * dazwischen gleichmäßig: Bei verkürzter Leiste landet der Finger auf einem Punkt so bei den ausgelassenen
 * Buchstaben, auf einem Buchstaben bei genau diesem.
 */
export function zeichenAnPosition(zeichen, y, oben, hoehe, zeilen) {
  const anzahl = zeichen.length;
  if (anzahl === 0 || hoehe <= 0 || zeilen <= 0) return null;
  if (anzahl === 1 || zeilen === 1) return zeichen[0];
  const zeilenHoehe = hoehe / zeilen;
  const anteil = (y - oben - zeilenHoehe / 2) / (hoehe - zeilenHoehe);
  const begrenzt = Math.min(1, Math.max(0, anteil));
  return zeichen[Math.round(begrenzt * (anzahl - 1))];
}
