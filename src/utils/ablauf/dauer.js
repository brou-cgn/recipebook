/**
 * Eine andere Dauer für einen Schritt oder ein eigenes Ereignis, vor dem Abend oder mittendrin (Tracker
 * docs/vorhaben/abendplaner.md): Der Rest rückt nur, so weit er muss. Geht es nicht auf, sagt er, was hilft: den nächsten Gang
 * später servieren, oder was schon fertig ist, etwas länger warten lassen. Beides bestimmt ein Mensch, nie der Planer.
 *
 * `wen` ist ein Schritt { gang, gericht, abschnitt } oder ein Ereignis { ereignis: id }, wie in verschieben.js.
 */
import { aendereAblauf } from './aendern';
import { abstandZu, ankerVon, geltendeBezuege, ohneBezug, uhrzeitenUm } from './bezug';
import { zieheNach } from './mitziehen';
import { pruefePlan } from './pruefer';
import { regelnMit } from './regeln';
import { schluessel, schluesselVon } from './schluessel';
import { haengtWeiter, lege } from './verschieben';

/** In diesen Schritten rückt ein Gang nach hinten. */
const RASTER = 5;

const zeileVon = ({ zeilen }, wen) => zeilen.find((zeile) => ['abschnitt', 'ereignis'].includes(zeile.art) && schluesselVon(zeile) === schluesselVon(wen));

/** Die Eingabe mit der neuen Dauer. Was noch wartet, hält an keiner Uhrzeit fest, die schon vorbei ist. */
function mitDauer({ eingabe, bisher, wen, minuten, von, jetzt, wartetNoch }) {
  const { fest, ereignisse, dauern = [], getan = [], ...rest } = von === null ? eingabe : { ...eingabe, ...lege(eingabe, wen, von) };
  const kennung = schluesselVon(wen);
  const wartet = (id, uhrzeit) => wartetNoch.includes(id) && uhrzeit < jetzt;
  const war = zeileVon(bisher, wen);
  const neu = {
    ...rest,
    wartetNoch,
    fest: fest.filter((x) => !wartet(schluessel(x), x.von)),
    dauern: wen.ereignis ? dauern : [...dauern.filter((x) => schluessel(x) !== kennung), ...(minuten === null ? [] : [{ ...wen, minuten }])],
    // An den Tagen davor gilt als getan, was laut Uhr begonnen hat (vortag.js); was noch dauert oder wartet, ist es nicht
    getan: getan.filter((x) => ![kennung, ...wartetNoch].includes(schluessel(x))),
    ereignisse: ereignisse.map((x) => {
      // Was schon läuft, bleibt an seinem Beginn, auch wenn es bis zu einer Uhrzeit fertig sein sollte
      if (x.id === wen.ereignis) return { ...x, minuten, ...(jetzt !== null && war.von < jetzt ? { von: war.von, bis: null } : {}) };
      return wartet(`e|${x.id}`, zeileVon(bisher, { ereignis: x.id })?.von) ? { ...x, von: null, bis: null } : x;
    }),
  };
  return { ...neu, ereignisse: geltendeBezuege(neu, bisher, jetzt, wartetNoch) };
}

/**
 * Wo soll er am liebsten beginnen? Wer eine Dauer ändert, meint das Ende: Der Beginn bleibt. Vor dem Kochbeginn ist es umgekehrt, eine
 * längere Mise en Place fängt früher an. Sonst begännen die letzten Schritte vor ihrem Ende, denn dort zu liegen ist nur ein Wunsch (bezug.js).
 */
function lieberUm(eingabe, bisher, wen, jetzt) {
  const { von } = zeileVon(bisher, wen);
  const aufgabe = eingabe.ereignisse.find(({ id }) => id === wen.ereignis);
  if (!aufgabe?.bezug?.kochbeginn || aufgabe.von !== null) return von;
  const [ziel] = uhrzeitenUm(aufgabe, ankerVon({ ...eingabe, zeilen: bisher.zeilen }, aufgabe.bezug), 0, RASTER);
  return Math.max(ziel, jetzt ?? -Infinity);
}

/** Was wartet jetzt länger als erlaubt, und länger als im bisherigen Plan? */
const laengerWartend = ({ hinweise }, bisher) => hinweise.filter((neu) => neu.art === 'warten'
  && !bisher.hinweise.some((alt) => alt.art === 'warten' && schluessel(alt) === schluessel(neu) && alt.minuten >= neu.minuten));

/**
 * @param {object} auftrag
 * @param {object} auftrag.eingabe - wie bei aendereAblauf, noch mit der bisherigen Dauer
 * @param {{zeilen: Array<object>, hinweise: Array<object>}} auftrag.bisher - der Plan, der geändert wird
 * @param {object} auftrag.wen
 * @param {?number} auftrag.minuten - null: wieder so lange wie im Profil, nur für Schritte
 * @param {?number} [auftrag.von] - beginnt dabei auch zu einer anderen Uhrzeit
 * @param {?number} [auftrag.jetzt] - siehe aendereAblauf
 * @param {string[]} [auftrag.wartetNoch] - Kennungen (schluesselVon), die laut Uhr schon dran waren, aber auf diesen Schritt warten
 * @returns {{ok: true, zeilen: Array, hinweise: Array, fest: Array, dauern: Array, ereignisse: Array, lockerVor: ?number,
 *   gaenge: Array<{id: string, beginn: number}>}|{ok: false, statt: Array<object>}} `statt`: höchstens zwei Auswege mit demselben
 *   Inhalt wie ein fertiger Plan, dazu `gang` und `um`: Dieser Gang und alle danach kommen so viele Minuten später, sein neuer
 *   `beginn`, und `laenger`: Hinweise zu allem, was dafür länger wartet als vorgesehen
 */
export function aendereDauer({ eingabe, bisher, wen, minuten, von = null, jetzt = null, wartetNoch = [] }) {
  const neu = mitDauer({ eingabe, bisher, wen, minuten, von, jetzt, wartetNoch });
  // Nur, solange dafür niemand weiter rücken muss
  const lieber = von === null ? { wen, von: lieberUm(neu, bisher, wen, jetzt) } : null;
  const rechne = (seine, vorlage = bisher) => {
    const geaendert = aendereAblauf(seine, vorlage, { jetzt, lieber });
    if (!geaendert.ok) return null;
    // Was an einem Schritt oder Gang hängt, der jetzt später kommt, rückt nach
    const plan = zieheNach(seine, { gaenge: eingabe.gaenge, zeilen: bisher.zeilen }, geaendert, { jetzt });
    const { zeilen, hinweise } = plan;
    // Hält er auch die gewohnten Wartezeiten ein, braucht er die Ausnahme nicht
    const ohneAusnahme = pruefePlan({ ...seine, lockerVor: eingabe.lockerVor, zeilen, hinweise }).length === 0;
    return {
      zeilen,
      hinweise,
      fest: seine.fest,
      dauern: seine.dauern,
      lockerVor: (ohneAusnahme ? eingabe.lockerVor : seine.lockerVor) ?? null,
      gaenge: seine.gaenge.map(({ id, beginn }) => ({ id, beginn })),
      ereignisse: eingabe.ereignisse.map((x) => {
        const zeile = zeileVon(plan, { ereignis: x.id });
        const seins = x.id === wen.ereignis ? { ...x, minuten } : x;
        if (x.bezug) {
          const anker = ankerVon({ ...seine, zeilen }, x.bezug);
          // Vor dem Kochbeginn zu liegen ist nur ein Wunsch: Die Aufgabe hängt auch dann noch daran, wenn das Kochen schon läuft
          const haengt = x === seins || von === null
            ? anker && (x.bezug.kochbeginn || abstandZu(x.bezug, anker, zeile) >= 0) && seins
            : haengtWeiter({ ...seine, ereignisse: seine.ereignisse.map((y) => (y.id === x.id ? seins : y)) }, plan, x.id);
          return haengt || { ...ohneBezug(seins), von: zeile.von };
        }
        const passt = (x.von ?? zeile.von) === zeile.von && (x.bis === null || zeile.bis <= x.bis);
        return passt ? seins : { ...seins, von: zeile.von, bis: null };
      }),
    };
  };
  const gleich = rechne(neu);
  if (gleich) return { ok: true, ...gleich };

  const ab = Math.max(zeileVon(bisher, wen).von, jetzt ?? -Infinity);
  // Ein Gang, dem noch etwas fehlt, ist nicht serviert, auch wenn es laut Uhr so weit war
  const fehltNoch = [schluesselVon(wen), ...wartetNoch];
  const unfertig = new Set(jetzt === null ? [] : bisher.zeilen.filter((zeile) => zeile.gang && fehltNoch.includes(schluesselVon(zeile))).map((zeile) => zeile.gang));
  const [gang] = eingabe.gaenge.filter(({ id, beginn }) => beginn > ab || unfertig.has(id)).sort((a, b) => a.beginn - b.beginn);
  if (!gang) return { ok: false, statt: [] };
  const vorbei = Math.ceil(Math.max(0, ab - gang.beginn) / RASTER) * RASTER;
  const davor = new Set(eingabe.gaenge.filter(({ beginn }) => beginn < gang.beginn).map(({ id }) => id));
  /** Der bisherige Plan, in dem alles danach mit den Gängen mitgeht: Bliebe es am alten Platz, stünde Fertiges unnötig herum. */
  const mitGang = (um) => ({
    ...bisher,
    zeilen: bisher.zeilen.map((zeile) => (zeile.von >= ab && !davor.has(zeile.gang) && zeile !== zeileVon(bisher, wen)
      ? { ...zeile, von: zeile.von + um, bis: zeile.bis + um } : zeile)),
  });
  /** Jede Stufe einzeln: Mehr Zeit hilft nicht immer, was schon fertig ist, stünde sonst zu lange. */
  const kleinste = (mindestens, hoechstens, ausnahme) => {
    for (let um = Math.max(mindestens, vorbei); um <= hoechstens; um += RASTER) {
      const gaenge = eingabe.gaenge.map((x) => (x.beginn >= gang.beginn ? { ...x, beginn: x.beginn + um } : x));
      const plan = rechne({ ...neu, ...ausnahme, gaenge }, mitGang(um));
      if (plan) return { um, gang: gang.id, beginn: gang.beginn + um, laenger: laengerWartend(plan, bisher), ...plan };
    }
    return null;
  };
  const { spaeterHoechstensMinuten: weiteste } = regelnMit(eingabe.regeln);
  // Läuft der Abend, lohnt ein viel späterer Gang ohne Ausnahme kaum: Dann steht fast immer schon etwas bereit
  const streng = kleinste(RASTER, jetzt === null ? weiteste : weiteste / 2);
  const locker = jetzt === null ? null : kleinste(0, streng ? streng.um - RASTER : weiteste, { lockerVor: jetzt });
  const [erster, zweiter] = [locker, streng].filter(Boolean);
  // Noch später servieren lohnt nur, wenn dafür nichts länger wartet
  const beide = zweiter && erster.laenger.length > 0 && zweiter.laenger.length === 0;
  return { ok: false, statt: beide ? [erster, zweiter] : [erster].filter(Boolean) };
}
