/**
 * Regeln des Abendplaners (Paket 7, Tracker docs/vorhaben/abendplaner.md). Alle Werte sind Vorgaben und lassen
 * sich je Aufruf überschreiben (`planeAblauf({ regeln: { personen: 2 } })`); im Code steht keine Zahl fest.
 *
 * Uhrzeiten sind Minuten seit Mitternacht am Tag des Essens: 19:30 Uhr ist 1170, der Vorabend ist negativ
 * (21:35 Uhr am Vortag ist -145), nach Mitternacht geht es über 1440 hinaus.
 */
export const STANDARD_REGELN = {
  personen: 1,
  herdplatten: 4,
  // Ein Ofen. Zwei Gerichte teilen ihn nur bei gleicher Heizart und höchstens so viel Grad Unterschied, nie beim Grillen.
  ofenEbenen: 2,
  ofenToleranzGrad: 10,
  vorheizMinuten: 15, // je neuer Temperatur
  ofenLuftMinuten: 10, // beim Wechsel der Temperatur zusätzlich, vor dem Vorheizen
  // Ruhezeit ohne Handgriffe. Gilt für alle Nächte vor dem Essen; am Abend selbst wird bis zum letzten Gang gekocht.
  nachtVon: 22 * 60,
  nachtBis: 8 * 60,
  // So lange sitzen alle nach dem Servieren am Tisch, je Art des Gangs; `sonst` für jeden anderen Gang.
  tischMinuten: { vorspeise: 20, hauptgang: 35, sonst: 20 },
  // Am Tisch darf kurz aufgestanden werden: höchstens so viele Minuten Handarbeit je Abwesenheit, Griffe
  // mitgezählt, egal wer aufsteht. Eine neue Abwesenheit beginnt erst nach so vielen Minuten Pause.
  tischHaendeMinuten: 5,
  tischPauseMinuten: 5,
  // Kurzer Griff am Anfang und Ende von allem, was allein läuft (Blech rein, Topf vom Herd). Er darf andere
  // Handarbeit unterbrechen und verlängert sie um dieselbe Zeit.
  griffMinuten: 1,
  // Geht es sonst nicht auf, darf ein Ergebnis so viele Minuten länger warten als im Profil, mit Hinweis.
  // Nie über die Grenze der Lebensmittelsicherheit (src/utils/ablaufprofil/sicherheit.js).
  warteToleranzMinuten: 5,
  // Vorher zubereitet (`vorher` am Gericht) darf gekühlt so lange warten, was im Profil als `vorab` steht.
  vorherMinuten: 24 * 60,
  // Weiter schiebt der Ausweg „Gang später“ nicht.
  spaeterHoechstensMinuten: 60,
  // Nach jeder Handarbeit bleibt so viel Luft, als Anteil ihrer Dauer. Passt das nicht überall, bekommen die
  // Handgriffe kurz vor dem Servieren zuerst Puffer. 0 schaltet ihn ab (schnellere Rechnung).
  pufferAnteil: 0.3,
  // Ab diesem Vielfachen der Portionen im Rezept warnt der Plan: Das Profil kennt weder zweite Bleche noch
  // längere Garzeiten für größere Stücke.
  grosseMengeAb: 1.5,
};

/**
 * Welche Griffe ein Abschnitt ohne Hände braucht, wenn das Profil keinen nennt. Aus dem Kühlschrank holt der
 * nächste Abschnitt; Ruhen und Ziehen (`keins`) braucht nur dann einen Griff, wenn das Profil ihn nennt.
 */
export const GRIFF_VORGABE = {
  ofen: { start: 'einschieben', ende: 'herausnehmen' },
  herd: { start: 'umruehren', ende: 'vom_herd' },
  kuehlschrank: { start: 'kalt_stellen', ende: null },
  keins: { start: null, ende: null },
};

/**
 * Folgt etwas ohne Hände höchstens so viele Minuten nach Ofen oder Herd, sind Rausnehmen und Weglegen ein
 * einziger Griff (Reh aus dem Ofen in die Folie).
 */
export const EIN_GRIFF_BIS_MINUTEN = 5;

/**
 * @param {object} [abweichend] - einzelne Regeln, die für diesen Aufruf anders sind
 * @returns {object}
 */
export function regelnMit(abweichend = {}) {
  return {
    ...STANDARD_REGELN,
    ...abweichend,
    tischMinuten: { ...STANDARD_REGELN.tischMinuten, ...abweichend.tischMinuten },
  };
}
