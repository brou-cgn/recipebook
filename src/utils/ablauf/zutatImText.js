/**
 * Welche Zutaten nennt ein Text? Für die Mise en Place (miseListe.js): Ein Rezept sagt nur im Fließtext, in welchem Schritt eine Zutat
 * gebraucht wird. Verglichen werden Wörter, ohne KI und ohne Wörterbuch: „Mehl“ meint „200 g Weizenmehl“, „Knoblauchzehen“ meint
 * „Knoblauch“. Das trifft nicht immer; wer das Ergebnis zeigt, darf nichts still weglassen.
 */
import { parseIngredientPartsSync } from '../ingredientUtils';

const falte = (text) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss');
const woerterIn = (text) => String(text ?? '').match(/\p{L}+/gu) ?? [];
const istGross = (wort) => wort[0] !== wort[0].toLowerCase();

/** Einzahl und Mehrzahl, Nomen und Verb auf denselben Stamm: Zwiebeln, Zwiebel; salzen, Salz */
function stammVon(wort) {
  if (/^eiern?$/.test(wort)) return 'ei';
  const kurz = wort.replace(/(?:ern|en|er|es|e|n|s)$/, '');
  return kurz.length >= 4 ? kurz : wort;
}

/** brauner, braunen, braunem */
const beiwortStamm = (wort) => falte(wort).replace(/(?:en|er|es|em|e)$/, '');

/** Steht in Zutatenzeilen, ist aber keine Zutat */
const KEINE_ZUTAT = new Set(`el tl essloffel teeloffel gramm liter bund zehe zehen zweig zweige stiel stiele blatt blatter stange stangen kopf kopfe knolle knollen kugel
  kugeln wurfel scheibe scheiben stuck stucke streifen ringe spalten dose dosen glas packung packungen packchen pck pkg becher tasse tassen prise prisen messerspitze msp
  schuss spritzer tropfen handvoll bio tk typ type art geschmack bedarf belieben menge zimmertemperatur raumtemperatur garnitur deko dekoration form blech person personen
  portion portionen haut schale saft abrieb wahl fur zum zur und oder mit ohne von vom der die das den dem des ein eine einer eines etwas nach ca circa evtl optional
  frisch frische frischer frisches large small medium fresh chopped cup cups tbsp tsp piece pieces pinch clove cloves of and or the for with some`.split(/\s+/));

/** Woran man eine Zutat im Text erkennt; in deutschen Zeilen sind es die Nomen. `naeher`: was sie von einer ähnlichen unterscheidet (brauner) */
function merkmale(zutat) {
  const name = parseIngredientPartsSync(String(zutat ?? '').replace(/\([^()]*\)/g, ' ')).name
    .replace(/\s(?:zum|zur|für|nach|aus|in|im|à)\s.*$/i, '');
  const woerter = woerterIn(name).filter((wort) => !KEINE_ZUTAT.has(falte(wort)));
  const nomen = woerter.filter(istGross);
  if (nomen.length === 0) return { kennwoerter: woerter.map(falte), naeher: [] };
  return { kennwoerter: nomen.map(falte), naeher: woerter.filter((wort) => !istGross(wort)).map(beiwortStamm) };
}
const kennwoerter = (zutat) => merkmale(zutat).kennwoerter;

const EI = /^ei(?:gelb|weiss|schnee|klar|dotter)/;
/** Kurze Wörter nur als Nomen: „gar“ steckt sonst in Garnelen. */
const langGenug = (stamm, gross) => stamm.length >= 5 || (gross && (stamm.length >= 3 || stamm === 'ol'));

/** Wie gut passt ein Wort aus dem Text zu einem Kennwort? 0: gar nicht */
function naehe(kennwort, { wort, stamm, gross }) {
  const seiner = stammVon(kennwort);
  if (seiner === stamm) return 3;
  if ((seiner === 'ei' && EI.test(wort)) || (stamm === 'ei' && EI.test(kennwort))) return 2;
  if (stamm === 'ei' || seiner === 'ei') return 0;
  if (langGenug(stamm, gross) && (kennwort.endsWith(wort) || seiner.endsWith(stamm))) return 2;
  if (seiner.length >= 3 && langGenug(seiner, gross) && wort.startsWith(seiner)) return 1;
  return stamm.length >= 3 && gross && kennwort.startsWith(stamm) ? 1 : 0;
}

const WUERZEN = /^(?:abschmeck|abgeschmeck|(?:ge)?wurz|season|assaisonn)/;
const SALZ_PFEFFER = /^(?:salz|pfeffer|meersalz|salt|pepper|sel|poivre)$/;
const UEBRIG = /^(?:restlich|ubrig|rest$|weiter|remaining)/;
/** So viele Wörter weit reicht „restliche“: „die restliche Butter und den Zucker“ */
const UEBRIG_WOERTER = 4;
/** So viele Wörter vor der Zutat steht, was sie näher beschreibt: „grober brauner Zucker“ */
const NAEHER_WOERTER = 2;
const ALLE_ZUTATEN = /(?:alle[nr]?|restlichen?|ubrigen?|all|remaining)\s(?:\p{L}+\s){0,2}(?:zutaten|ingredients)/u;

/** Meint der Text auch Zutaten, die er nicht nennt? „Alle Zutaten verrühren“ */
export const meintAlle = (text) => ALLE_ZUTATEN.test(falte(String(text ?? '')));

/**
 * @param {string[]} zutaten - Zeilen aus dem Rezept
 * @returns {function(string): Map<number, {uebrig: boolean, sicher: boolean}>} zu einem Text: welche der Zutaten er nennt, als Stelle in
 *   `zutaten`. Passt ein Wort zu mehreren, gilt die ähnlichste: „Butterschmalz“ ist nicht die Butter, wenn beides im Rezept steht.
 *   `uebrig`: Es ist der Rest davon gemeint; `sicher`: Es kann keine andere Zeile gemeint sein
 */
export function sucheZutaten(zutaten) {
  const alle = zutaten.map(merkmale);
  return (text) => {
    const gefunden = new Map();
    let zuletztUebrig = -Infinity;
    woerterIn(text).forEach((original, i, woerter) => {
      const wort = falte(original);
      if (UEBRIG.test(wort)) zuletztUebrig = i;
      const wie = { wort, stamm: stammVon(wort), gross: istGross(original) };
      const wuerzt = WUERZEN.test(wort);
      const passt = alle.map((zutat) => Math.max(0, ...zutat.kennwoerter.map((kennwort) => (wuerzt && SALZ_PFEFFER.test(kennwort) ? 3 : naehe(kennwort, wie)))));
      const beste = Math.max(...passt);
      if (beste === 0 || KEINE_ZUTAT.has(wort)) return;
      const davor = woerter.slice(Math.max(0, i - NAEHER_WOERTER), i).map(beiwortStamm);
      const aehnlichste = [...passt.keys()].filter((nr) => passt[nr] === beste);
      const beschrieben = aehnlichste.filter((nr) => alle[nr].naeher.some((beiwort) => davor.includes(beiwort)));
      const gemeint = beschrieben.length > 0 ? beschrieben : aehnlichste;
      const uebrig = i - zuletztUebrig <= UEBRIG_WOERTER;
      for (const nr of gemeint) {
        const bisher = gefunden.get(nr);
        gefunden.set(nr, { uebrig: uebrig || bisher?.uebrig === true, sicher: gemeint.length === 1 || wuerzt || bisher?.sicher === true });
      }
    });
    return gefunden;
  };
}

/** Davon braucht ein Gericht oft an mehreren Stellen etwas, auch wenn ein Teil schon verarbeitet ist */
const MEHRFACH = new RegExp(`(?:butter|ol|schmalz|salz|pfeffer|zucker|honig|sirup|mehl|starke|sahne|milch|creme|joghurt|schmand|quark|zitrone|limette|orange|bruhe|fond|wein|essig|senf|kase|
  parmesan|petersilie|schnittlauch|thymian|rosmarin|basilikum|koriander|dill|minze|majoran|oregano|lorbeer|krauter|knoblauch(?:zehe)?|eier|ei|eigelb|eiweiss|oil|salt|pepper|sugar|flour|cream|milk|lemon|lime|
  stock|wine|vinegar|cheese|parsley|chives|thyme|basil|garlic|eggs?)[ns]?$`.replace(/\s+/g, ''));

export const oftMehrfach = (zutat) => kennwoerter(zutat).some((wort) => MEHRFACH.test(wort));

/** Dieselbe Zutat in zwei Zeilen, etwa Butter für den Teig und für die Sauce? */
export const gleicheZutat = (a, b) => kennwoerter(a).some((wort) => kennwoerter(b).some((anderes) => stammVon(wort) === stammVon(anderes)));
