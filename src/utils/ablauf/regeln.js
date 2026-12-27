/**
 * Regeln des Abendplaners (Paket 7, Tracker docs/vorhaben/abendplaner.md). Alle Werte sind Vorgaben und lassen
 * sich je Aufruf überschreiben (`planeAblauf({ regeln: { personen: 2 } })`); im Code steht keine Zahl fest.
 *
 * Uhrzeiten sind Minuten seit Mitternacht am Tag des Essens: 19:30 Uhr ist 1170, der Vorabend ist negativ
 * (21:35 Uhr am Vortag ist -145), nach Mitternacht geht es über 1440 hinaus.
 */
import { STUFEN } from '../ablaufprofil/schema';

/**
 * Steht am Plan (menuePlan.js). Er steigt, wenn dieselben Rezepte nach neuen Regeln einen spürbar besseren Plan ergeben: Dann bietet
 * die App für ältere „Neu berechnen“ an. Den Text dazu passt an, wer ihn erhöht (`aeltereRegelnText`).
 *   1 ohne die Wünsche aus entspannen.js, an diesen Plänen fehlt das Feld
 *   2 mit ihnen
 *   3 dazu die Mise en Place vor dem Kochen (mise.js)
 */
export const REGEL_STAND = 3;

export const STANDARD_REGELN = {
  personen: 1,
  herdplatten: 4,
  // Ein Ofen. Zwei Gerichte teilen ihn nur bei gleicher Heizart und höchstens so viel Grad Unterschied, nie beim Grillen.
  ofenEbenen: 2,
  ofenToleranzGrad: 10,
  vorheizMinuten: 15, // je neuer Temperatur
  ofenLuftMinuten: 10, // beim Wechsel der Temperatur zusätzlich, vor dem Vorheizen
  // Grill und Pizzaofen stehen für sich, der Ofen bleibt daneben frei. Das Profil nennt für beide keine Temperatur,
  // also teilen sie sich zwei Gerichte immer, solange Platz ist. Die Minuten sind angenommen, nicht gemessen.
  grillPlaetze: 2,
  grillVorheizMinuten: 15,
  pizzaofenPlaetze: 1,
  pizzaofenVorheizMinuten: 20,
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
  // Vorher zubereitet (`vorher` oder `vortag` am Gericht) darf gekühlt so lange warten, was im Profil als `vorab`
  // steht. Kürzer, solange rohes Ei, Hack, Geflügel oder roher Fisch darin steckt (rohIstDrin in sicherheit.js).
  vorherMinuten: 36 * 60,
  vorherRohMinuten: 24 * 60,
  // Wartestufen: Die KI wählt je Abschnitt eine Stufe (`stufe` im Profil), die Minuten stehen nur hier. `sofort` und
  // `kurz` dürfen `warteToleranzMinuten` überziehen, die anderen nie. Was länger als `kurz` steht, gehört in den Kühlschrank,
  // außer `bereit` und `haltbar`.
  stufenMinuten: {
    sofort: 5, // Gegrilltes, Knuspriges, fertig Angerichtetes
    kurz: 20, // zugedeckt Warmes
    bereit: 90, // Salat ohne Dressing, abgedeckt bei Raumtemperatur; Küchenwert, keine amtliche Grenze
    kuehl: 12 * 60, // geschnittenes Gemüse, Rohes, das noch gegart wird
    vortag: 36 * 60, // Suppe, Fond, Creme; mit Rohem nur `vorherRohMinuten`
    haltbar: 48 * 60, // Karamell, Sirup, Nüsse
  },
  // Ohne Tage für die Vorbereitung kocht der Planer von sich aus nie am Vortag: Ohne `vorher` oder `vortag` am Gericht darf alles,
  // was über `kurz` hinausgeht, zusammen so lange warten, vom ersten vorbereiteten Abschnitt bis zum Servieren.
  selberTagMinuten: 12 * 60,
  // Fleisch und Fisch, die roh gegessen werden (Tatar), vom ersten Schnitt bis zum Servieren, rohes Hack bis es gart.
  // Eigener Wert, kein amtlicher: Das BZfE nennt für loses Hack sechs bis acht Stunden ab Einkauf (abgerufen 22.12.2026).
  rohMinuten: 6 * 60,
  // Was gekühlt wartet und heiß weiter muss (`heissWeiter` im Profil), steht vorher so lange auf dem Herd.
  aufwaermMinuten: 10,
  // Um das Essen herum bleiben nur die letzten Schritte: So viele Minuten vor dem ersten Gang ist alles getan, was sich
  // vorbereiten lässt (istVorarbeit); was allein läuft (schmoren, kühlen), hat dann begonnen. Ein Wunsch, keine Grenze:
  // Geht es so nicht auf, plant er wie ohne. Wird nur einmal serviert, gilt er nicht, das kommt frisch auf den Tisch.
  // 0 schaltet ihn ab.
  vorarbeitFertigMinuten: 60,
  // Steht der Plan, macht ihn der Planer entspannter (entspannen.js): Was stehen darf, ist vor dem Gang davor fertig, geschnitten
  // wird am Stück, und der Tag beginnt so spät, wie es dann noch geht. Alles Wünsche, `false` schaltet sie ab.
  entspannt: true,
  // Wie dicht das Schneiden beieinander liegt: höchstens so viel Mal die reine Arbeit, von eng nach weit probiert. Die Reihenfolge
  // `nach_art` heißt Rohkost, dann Gemüse zum Garen, dann rohes Fleisch und roher Fisch; sie lockert sich erst zu `rohes_zuletzt`,
  // am Ende gilt keine.
  schneideStufen: [
    { ordnung: 'nach_art', faktoren: [1.15, 1.35, 1.6, 2, 2.6] },
    { ordnung: 'rohes_zuletzt', faktoren: [1.35, 2] },
    { ordnung: null, faktoren: [1.35, 2.6] },
  ],
  // Ein Gerät einrichten (`nurGeraet`, bereinigen.js) gehört ans Ende der Vorarbeit und beginnt höchstens so lange, bevor sie
  // fertig sein soll. Es darf so lange warten, dass es sonst als Erstes am Tag dran wäre.
  geraetVorherMinuten: 180,
  // Wo beginnt das Kochen (`kochbeginn` in bezug.js)? Nach so vielen Minuten ohne Handarbeit beginnt ein neuer Teil, und es zählt der
  // mit der meisten: Die Mise en Place gehört vor den Abend, nicht vor die Creme am Mittag. Der Vortag kommt nur infrage, wenn am Tag
  // des Essens kein Teil so viele Minuten hat: Nur noch zu garnieren braucht keine.
  kochpauseMinuten: 120,
  kochtagAbMinuten: 15,
  // Weiter schiebt der Ausweg „Gang später“ nicht.
  spaeterHoechstensMinuten: 60,
  // Nach jeder Handarbeit bleibt so viel Luft, als Anteil ihrer Dauer. Passt das nicht überall, bleibt der Puffer
  // dort weg, wo es eng ist. 0 schaltet ihn ab (schnellere Rechnung).
  pufferAnteil: 0.3,
  // Ab diesem Vielfachen der Portionen im Rezept warnt der Plan: Das Profil kennt weder zweite Bleche noch
  // längere Garzeiten für größere Stücke.
  grosseMengeAb: 1.5,
};

/** Kalendertag relativ zum Tag des Essens: 0 am Tag selbst, -1 am Vortag, 1 nach Mitternacht. */
export const tagVon = (minuten) => Math.floor(minuten / 1440);

/** Geräte mit begrenztem Platz und welche Regel sagt, wie viele Abschnitte zugleich darauf passen */
export const PLATZ_REGEL = { herd: 'herdplatten', ofen: 'ofenEbenen', grill: 'grillPlaetze', pizzaofen: 'pizzaofenPlaetze' };

/** Geräte, die erst heiß werden müssen; die Zeit steht je Gerät in den Regeln */
export const VORHEIZ_REGEL = { ofen: 'vorheizMinuten', grill: 'grillVorheizMinuten', pizzaofen: 'pizzaofenVorheizMinuten' };

/**
 * Welche Griffe ein Abschnitt ohne Hände braucht, wenn das Profil keinen nennt. Aus dem Kühlschrank holt der
 * nächste Abschnitt; Ruhen und Ziehen (`keins`) braucht nur dann einen Griff, wenn das Profil ihn nennt.
 */
export const GRIFF_VORGABE = {
  ofen: { start: 'einschieben', ende: 'herausnehmen' },
  herd: { start: 'umruehren', ende: 'vom_herd' },
  grill: { start: 'einschieben', ende: 'herausnehmen' }, // auflegen und herunternehmen
  pizzaofen: { start: 'einschieben', ende: 'herausnehmen' },
  kuehlschrank: { start: 'kalt_stellen', ende: null },
  keins: { start: null, ende: null },
};

/** Die Stufe eines Abschnitts; null ohne oder mit unbekannter: Dann gelten `wartetHoechstens` und `vorab`. */
export const stufeVon = ({ stufe }) => (STUFEN.includes(stufe) ? stufe : null);

/** Wartet das Ergebnis im Kühlschrank? Haltbares steht bei Raumtemperatur, außer es steckt Empfindliches darin. */
export const wartetGekuehlt = (abschnitt) => ['kuehl', 'vortag'].includes(stufeVon(abschnitt))
  || (stufeVon(abschnitt) === 'haltbar' && abschnitt.empfindlich?.length > 0);

/** Haltbar und ohne Kühlschrank: Karamell, geröstete Nüsse, Brot */
export const haeltTrocken = (abschnitt) => stufeVon(abschnitt) === 'haltbar' && !wartetGekuehlt(abschnitt);

/** Arbeit mit Messer, Schäler, Reibe oder Presse, laut Profil (`schneiden`); ältere Profile sagen dazu nichts. */
export const istSchneiden = ({ haende, schneiden }) => haende === true && schneiden === true;

/** Lässt sich das vorbereiten, ohne dass es dem Essen schadet? */
export const istVorarbeit = (abschnitt) => ['kuehl', 'vortag', 'haltbar'].includes(stufeVon(abschnitt));

/** Darf das Ergebnis bis zum nächsten Tag warten, wenn das Gericht vorher gekocht wird? */
export const istVorab = (abschnitt) => (stufeVon(abschnitt) ? ['vortag', 'haltbar'].includes(stufeVon(abschnitt)) : Boolean(abschnitt.vorab));

/**
 * Kommt es mit, wenn das Gericht am Vortag gekocht wird? Den Grill richtet dafür niemand so früh ein (`nurGeraet`, bereinigen.js);
 * wer es doch will, zieht es im Kalender dorthin.
 */
export const kommtMitAufVortag = (abschnitt) => istVorab(abschnitt) && !abschnitt.nurGeraet;

/**
 * Wie viele Tage vor dem Essen soll der Abschnitt dran gewesen sein? `vortag` am Gericht nennt es je Abschnitt (`{ a1: 2 }`), oder es ist
 * `true`: Dann ist es für alles, was mitkommt, der Vortag.
 * @returns {?number} null, wenn das Gericht dazu nichts sagt
 */
export const tageVorher = ({ vortag }, abschnitt) => {
  if (vortag === true) return kommtMitAufVortag(abschnitt) ? 1 : null;
  return (vortag && vortag[abschnitt.id]) || null;
};

/** So viele Tage vor dem Essen beginnt um diese Zeit die Nachtruhe */
export const abendVorher = ({ nachtVon, nachtBis }, tage) => nachtVon - (nachtVon > nachtBis ? tage : tage - 1) * 1440;

/**
 * Folgt etwas ohne Hände höchstens so viele Minuten nach einem heißen Gerät, sind Rausnehmen und Weglegen ein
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
    stufenMinuten: { ...STANDARD_REGELN.stufenMinuten, ...abweichend.stufenMinuten },
  };
}
