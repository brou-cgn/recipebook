/**
 * Was jemand im Kalender selbst in den Ablauf einträgt (Abendplaner, Tracker docs/vorhaben/abendplaner.md). Es steht im
 * Plan am Menü (`menus/{id}.ablauf`, menuePlan.js) und überlebt jedes neue Berechnen:
 *
 *   fest        [{ gang, gericht, abschnitt, von }]  Schritte, die auf einer Uhrzeit liegen
 *   dauern      [{ gang, gericht, abschnitt, minuten }]  Schritte, die diesmal so lange dauern statt wie im Profil
 *   ereignisse  [{ id, name, minuten, personen, von, bis, unterbrechbar, bezug?, automatisch? }]  Aufgaben: Tisch decken, Bescherung …
 *               `von` null: Der Planer sucht eine Lücke, bis `bis` ist es dann vorbei. Mit `bezug` (bezug.js) liegt sie vor oder
 *               nach etwas anderem und wandert damit mit, `von` und `bis` sind dann null. Auch die, für die gerade kein Platz ist:
 *               Sie stehen dann in keiner Zeile des Plans, sind aber nicht weg. `automatisch`: hat die App selbst angelegt (mise.js)
 *   wer         { Kennung: { person: 0|1, wunsch? } }  wer was macht, wenn zwei kochen; `wunsch`: so wollte es jemand,
 *               die höhere Zahl ist der jüngere Wunsch
 *   vortag      [Rezept-ID]  was am Vortag vorbereitet wird, soweit es sich hält (vortag.js)
 */
import { minutenFuerPortionen } from '../ablaufprofil/schema';
import { ankerVon, ohneBezug } from './bezug';
import { tagVon } from './regeln';
import { schluessel } from './schluessel';
import { zeilenVomVortag } from './vortag';

const MINUTEN_HOECHSTENS = 1440;
const zahlOderNull = (wert) => (Number.isFinite(wert) ? wert : null);
const liste = (wert) => (Array.isArray(wert) ? wert : []);

/** Woran die Aufgabe hängt; null, wenn an nichts oder an etwas, das nur eine neuere App kennt */
function liesBezug(bezug) {
  if (!['vor', 'nach'].includes(bezug?.lage)) return null;
  const { lage, gang, gericht, abschnitt, ereignis, kochbeginn } = bezug;
  const seins = { lage, abstand: bezug.abstand > 0 && bezug.abstand <= MINUTEN_HOECHSTENS ? Math.round(bezug.abstand) : 0 };
  if (kochbeginn === true) return lage === 'vor' ? { ...seins, kochbeginn } : null;
  if (ereignis) return { ...seins, ereignis: String(ereignis) };
  if (gericht && abschnitt) return { ...seins, gang: gang ?? null, gericht, abschnitt };
  return gang ? { ...seins, gang } : null;
}

/** Liest das Eigene aus einem gespeicherten Plan, auch aus einem alten ohne diese Felder oder dem einer neueren App. */
export function liesEigenes(ablauf) {
  return {
    fest: liste(ablauf?.fest).filter((x) => x?.gericht && x.abschnitt && Number.isFinite(x.von)),
    dauern: liste(ablauf?.dauern).filter((x) => x?.gericht && x.abschnitt && Number.isInteger(x.minuten) && x.minuten >= 1 && x.minuten <= MINUTEN_HOECHSTENS),
    ereignisse: liste(ablauf?.ereignisse)
      .filter((x) => x?.id && x.minuten > 0 && x.minuten <= MINUTEN_HOECHSTENS)
      .map(({ id, name, minuten, personen, von, bis, unterbrechbar, bezug, automatisch }) => ({
        id: String(id),
        name: typeof name === 'string' ? name : '',
        minuten,
        personen: [0, 1, 2].includes(personen) ? personen : 1,
        unterbrechbar: unterbrechbar === true,
        ...(liesBezug(bezug) ? { von: null, bis: null, bezug: liesBezug(bezug) } : { von: zahlOderNull(von), bis: zahlOderNull(bis) }),
        ...(automatisch === true ? { automatisch } : {}),
      })),
    wer: ablauf?.wer && typeof ablauf.wer === 'object' ? ablauf.wer : {},
    vortag: liste(ablauf?.vortag).filter((id) => typeof id === 'string'),
  };
}

/** Steht das Ereignis im Plan? */
export const zeileVonEreignis = ({ zeilen }, id) => zeilen.find((zeile) => zeile.art === 'ereignis' && zeile.ereignis === id);

/**
 * Wovor oder wonach liegt die Aufgabe laut Plan?
 * @returns {?{lage: ('vor'|'nach'), gang?: object, abschnitt?: object, ereignis?: object, kochbeginn?: true}} null, wenn sie an nichts hängt
 */
export function woran({ gaenge, rezepte, ereignisse }, bezug) {
  if (!bezug) return null;
  const { lage } = bezug;
  if (bezug.kochbeginn) return { lage, kochbeginn: true };
  if (bezug.ereignis) {
    const ereignis = liste(ereignisse).find(({ id }) => id === bezug.ereignis);
    return ereignis ? { lage, ereignis } : null;
  }
  if (bezug.gericht) {
    const abschnitt = rezepte[bezug.gericht]?.abschnitte?.[bezug.abschnitt];
    return abschnitt ? { lage, abschnitt } : null;
  }
  const gang = gaenge.find(({ id }) => id === bezug.gang);
  return gang ? { lage, gang } : null;
}

/** Eigene Ereignisse, für die im Plan kein Platz ist */
export const ohnePlatz = (plan) => liste(plan.ereignisse).filter(({ id }) => !zeileVonEreignis(plan, id));

/**
 * Ereignisse, wie sie der Planer braucht. Kocht nur eine Person, bindet auch ein Ereignis für beide nur sie.
 * @param {Array<object>} ereignisse
 * @param {number} personen - in der Küche
 */
export const ereignisseFuerPlaner = (ereignisse, personen) => ereignisse.map((ereignis) => ({
  id: ereignis.id,
  minuten: ereignis.minuten,
  personen: Math.min(ereignis.personen, personen),
  von: ereignis.von,
  bis: ereignis.bis,
  unterbrechbar: ereignis.unterbrechbar,
  ...(ereignis.bezug ? { bezug: ereignis.bezug } : {}),
}));

/**
 * Woran eine Aufgabe hing, gibt es nicht mehr: Sie bleibt, wo sie zuletzt lag.
 * @param {object} plan - der letzte Plan, in dem es noch stand
 */
export const loeseBezug = (aufgabe, plan) => ({ ...ohneBezug(aufgabe), von: zeileVonEreignis(plan, aufgabe.id)?.von ?? null });

/** Fiel das Kochen aus, vor dem diese Aufgabe lag? Dann war auch sie umsonst, außer jemand hat sie für den nächsten Tag vorgezogen. */
function fielAus({ bezug }, { von }, plan, { vonVorn, vortagGetan }) {
  if (!bezug.kochbeginn || tagVon(von) !== tagVon(ankerVon(plan, bezug).von)) return false;
  return von < 0 ? !vortagGetan : vonVorn;
}

/**
 * Beim neuen Berechnen während des Abends: Was der Planer in eine Lücke gelegt hat und schon vorbei ist, bleibt dort und
 * sucht keine neue.
 * @param {Array<object>} ereignisse
 * @param {object|null} plan
 * @param {number|null} jetzt
 * @param {{vonVorn?: boolean, vortagGetan?: boolean}} [stand] - `vonVorn`: heute ist noch nichts gekocht; `vortagGetan`: am Vortag schon
 */
export const haltVergangenes = (ereignisse, plan, jetzt, { vonVorn = false, vortagGetan = true } = {}) => ereignisse.map((ereignis) => {
  const zeile = ereignis.von === null && jetzt !== null && plan ? zeileVonEreignis(plan, ereignis.id) : null;
  if (!zeile || zeile.bis > jetzt || (ereignis.bezug && fielAus(ereignis, zeile, plan, { vonVorn, vortagGetan }))) return ereignis;
  return { ...ohneBezug(ereignis), von: zeile.von };
});

const gleicherName = (a, b) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();
const kurztext = (abschnitt) => abschnitt?.kurz?.de ?? null;

/**
 * Nimmt feste Uhrzeiten, eigene Dauern und Wünsche in einen neu berechneten Plan mit. Die Kennung eines Gangs ist nur seine Stelle im
 * Menü; wer Gänge umsortiert, soll seine Uhrzeiten behalten. Zugeordnet wird deshalb über den Namen des Gangs, sonst über
 * das Gericht. Heißt ein Abschnitt inzwischen anders, ist es nach einer neuen Schätzung vielleicht ein anderer Schritt:
 * Dann gelten seine Uhrzeit und seine Dauer nicht mehr. Kommen mehr Gäste, wächst eine eigene Dauer mit wie jede andere.
 * Eine Aufgabe hängt weiter an demselben Gang oder Schritt; gibt es ihn nicht mehr, bleibt sie, wo sie zuletzt lag.
 * @param {object|null} vorher - bisheriger Plan am Menü
 * @param {Array} gaenge - gaengeDesMenues
 * @param {Map<string, {abschnitte: Array}>} profile
 * @param {{verlinkt?: Array, vortag?: string[], weg?: string[]}} [auswahl] - `verlinkt`: verlinkteRezepte; `vortag`: neue Auswahl
 *   für den Vortag, sonst gilt die bisherige; `weg`: Rezepte, die nicht mehr dorthin sollen oder dort nicht fertig geworden sind.
 *   Ihre Uhrzeiten vom Vortag gelten nicht mehr
 * @returns {{fest: Array, dauern: Array, ereignisse: Array, wer: object, vortag: string[], amVortag: Array, verloren: Array, bezugWeg: string[]}}
 *   `amVortag`: Zeilen der Schritte, die im bisherigen Plan am Vortag liegen; `verloren`: feste Uhrzeiten (`von`) und Dauern
 *   (`minuten`) von Schritten, die es im Menü noch gibt, die aber anders heißen; `bezugWeg`: Aufgaben, die an nichts mehr hängen
 */
export function nimmMit(vorher, gaenge, profile, { verlinkt = [], vortag, weg = [] } = {}) {
  const { fest, dauern, ereignisse, wer, vortag: bisherVortag } = liesEigenes(vorher);
  const namen = new Map(liste(vorher?.gaenge).map((gang) => [gang.id, gang.name]));
  const neuerGang = ({ gang, gericht }) => {
    const mitGericht = gaenge.filter((x) => x.gerichte.some(({ rezept }) => rezept.id === gericht));
    if (gang === null || gang === undefined) return mitGericht.length === 0 && profile.has(gericht) ? null : undefined;
    return (mitGericht.find((x) => gleicherName(x.name, namen.get(gang))) ?? mitGericht[0])?.id;
  };
  const alterText = ({ gericht, abschnitt }) => kurztext(vorher.rezepte?.[gericht]?.abschnitte?.[abschnitt]);
  const imProfil = ({ gericht, abschnitt }) => profile.get(gericht)?.abschnitte.find(({ id }) => id === abschnitt);
  const neuerText = (x) => kurztext(imProfil(x));
  const gleicherSchritt = (x) => alterText(x) !== null && alterText(x) === neuerText(x);
  const portionen = new Map([...gaenge.flatMap(({ gerichte }) => gerichte), ...verlinkt].filter(({ rezept }) => rezept).map((x) => [x.rezept.id, x.portionen]));
  const verloren = [];
  /** Nimmt mit, was zu einem Schritt gehört. Steht das Gericht nicht mehr im Menü, fällt es still weg. */
  const mitSchritt = (eintraege, neu) => eintraege.flatMap((x) => {
    const gang = neuerGang(x);
    if (gang === undefined || !profile.has(x.gericht)) return [];
    if (gleicherSchritt(x)) return [{ gang, gericht: x.gericht, abschnitt: x.abschnitt, ...neu(x) }];
    verloren.push(x);
    return [];
  });
  const mitgenommen = mitSchritt(fest.filter((x) => x.von >= 0 || !weg.includes(x.gericht)), ({ von }) => ({ von }));
  const eigeneDauern = mitSchritt(dauern, (x) => ({
    minuten: minutenFuerPortionen({ ...imProfil(x), minuten: x.minuten }, portionen.get(x.gericht), vorher.rezepte[x.gericht].portionen),
  }));
  const amVortag = zeilenVomVortag(liste(vorher?.zeilen))
    .filter((zeile) => neuerGang(zeile) !== undefined && gleicherSchritt(zeile) && !weg.includes(zeile.gericht))
    .map((zeile) => ({ ...zeile, gang: neuerGang(zeile) }));
  /** Derselbe Gang wie bisher: Er heißt noch so, sonst gibt es darin noch ein Gericht von damals. */
  const selberGang = (id) => {
    const alt = liste(vorher.gaenge).find((gang) => gang.id === id);
    const gleichNamig = gaenge.filter(({ name }) => gleicherName(name, alt?.name));
    if (gleichNamig.length > 0) return (gleichNamig.find((gang) => gang.id === id) ?? gleichNamig[0]).id;
    return gaenge.find(({ gerichte }) => gerichte.some(({ rezept }) => liste(alt?.gerichte).includes(rezept.id)))?.id;
  };
  const neuerBezug = (bezug) => {
    if (bezug.kochbeginn) return bezug;
    if (bezug.ereignis) return ereignisse.some(({ id }) => id === bezug.ereignis) ? bezug : null;
    const gang = bezug.gericht ? neuerGang(bezug) : selberGang(bezug.gang);
    return gang === undefined || (bezug.gericht && !(profile.has(bezug.gericht) && gleicherSchritt(bezug))) ? null : { ...bezug, gang };
  };
  const aufgaben = ereignisse.map((aufgabe) => {
    if (!aufgabe.bezug) return aufgabe;
    const bezug = neuerBezug(aufgabe.bezug);
    return bezug ? { ...aufgabe, bezug } : loeseBezug(aufgabe, { zeilen: liste(vorher.zeilen) });
  });
  const wuensche = Object.entries(wer).flatMap(([kennung, { person, wunsch } = {}]) => {
    if (!wunsch) return [];
    if (kennung.startsWith('e|')) return [[kennung, { person, wunsch }]];
    const [alt, gericht, abschnitt] = kennung.split('|');
    const gang = neuerGang({ gang: alt === 'null' ? null : alt, gericht });
    return gang === undefined ? [] : [[schluessel({ gang, gericht, abschnitt }), { person, wunsch }]];
  });
  return {
    fest: mitgenommen,
    dauern: eigeneDauern,
    ereignisse: aufgaben,
    wer: Object.fromEntries(wuensche),
    vortag: (vortag ?? bisherVortag).filter((id) => profile.has(id)),
    amVortag,
    verloren,
    bezugWeg: ereignisse.filter(({ bezug }, i) => bezug && !aufgaben[i].bezug).map(({ id }) => id),
  };
}
