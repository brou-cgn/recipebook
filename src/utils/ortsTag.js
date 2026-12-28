/**
 * Kalendertag (JJJJ-MM-TT) nach der Uhr des Geräts, für Datumsfelder und „heute“. `toISOString()` nennt den Tag in UTC,
 * in Deutschland kurz nach Mitternacht also den Vortag (Tech-Check P45).
 * @param {Date} [datum] - ohne Angabe heute
 * @returns {string}
 */
export const ortsTag = (datum = new Date()) => datum.toLocaleDateString('sv-SE');
