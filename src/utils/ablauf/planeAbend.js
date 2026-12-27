import { planeAblauf } from './planer';
import { planeMitFestem } from './verschieben';
import { mitVortag, nurAmVortag, ohneTage, ohneVortag } from './vortag';
import { schluessel } from './schluessel';

/** So oft rechnet er höchstens neu, um möglichst viel auf den Tagen davor zu behalten */
const VERSUCHE = 6;

const hatUhrzeit = ({ von }) => Number.isFinite(von);
/** Was jemand auf eine Uhrzeit gelegt hat, die noch kommt; ohne Uhrzeit (Lücke suchen) kommt es immer noch. */
const kommtNoch = (jetzt) => (x) => !hatUhrzeit(x) || x.von >= jetzt;

/** Aufgaben, die noch kommen. Wartet eine auf eine, die schon begonnen hat, wartet sie nur bis zu deren Ende. */
const nochOffene = (ereignisse, jetzt) => ereignisse.filter(kommtNoch(jetzt)).map((aufgabe) => {
  const worauf = aufgabe.bezug?.lage === 'nach' && ereignisse.find(({ id }) => id === aufgabe.bezug.ereignis);
  if (!worauf || kommtNoch(jetzt)(worauf)) return aufgabe;
  const { ereignis, ...bezug } = aufgabe.bezug;
  return { ...aufgabe, bezug: { ...bezug, minute: worauf.von + worauf.minuten } };
});

/**
 * Plan für einen Abend, der vielleicht schon begonnen hat. Zuerst ohne Rücksicht auf die Uhr; läge der erste Handgriff
 * in der Vergangenheit, noch einmal ab jetzt. Geht das nicht auf, kommt der Plan ohne Uhr mit dem Kennzeichen `zuSpaet`:
 * Er zeigt, wann es spätestens hätte losgehen müssen, deshalb ohne den Wunsch „Vorarbeit fertig“ (regeln.js). Wegen einer Mise en Place
 * ist es nie zu spät: Reicht es nur für sie nicht mehr, beginnt das Kochen etwas später, oder sie fällt weg.
 *
 * Ab jetzt gerechnet, sind feste Uhrzeiten in der Vergangenheit gelöst, außer der Schritt ist getan (`getan`, vortag.js).
 * Eigene Ereignisse bleiben, wo sie waren, wenn sie vorbei sind oder niemanden brauchen; hat eines gerade begonnen, muss es
 * neu eingeplant werden. Eine andere Dauer (`dauern`) fällt nur weg, wenn es mit ihr auch ohne Uhr nicht aufgeht.
 */
function rechneAbend(eingabe, jetzt) {
  const { fest = [], ereignisse = [], getan = [] } = eingabe;
  const erledigt = new Set(getan.map(schluessel));
  const festGetan = fest.filter((x) => erledigt.has(schluessel(x)));
  const offen = { ...eingabe, fest: fest.filter((x) => !erledigt.has(schluessel(x))) };
  const mitFestem = (abweichend, optionen) => {
    const plan = planeMitFestem({ ...offen, ...abweichend }, optionen);
    return plan.ok ? { ...plan, fest: [...festGetan, ...plan.fest] } : plan;
  };
  const plan = mitFestem({}, { jetzt });
  if (!plan.ok) return plan;
  const { dauern, geloesteDauern } = plan;
  const mitUhrzeit = new Set(ereignisse.filter(hatUhrzeit).map(({ id }) => id));
  const alt = new Set(getan.flatMap(({ zeilen }) => zeilen));
  const zuFrueh = Number.isFinite(jetzt) && plan.zeilen.some((zeile) => zeile.von < jetzt && !mitUhrzeit.has(zeile.ereignis) && !alt.has(zeile));
  if (!zuFrueh) return plan;
  const abJetzt = mitFestem({ fest: offen.fest.filter(kommtNoch(jetzt)), ereignisse: nochOffene(ereignisse, jetzt), dauern, fruehestens: jetzt }, { dauernBleiben: true });
  if (abJetzt.ok) {
    const vorbei = ereignisse.filter((x) => !kommtNoch(jetzt)(x) && (x.personen === 0 || x.von + x.minuten <= jetzt))
      .map(({ id, von, minuten, personen = 1 }) => ({ art: 'ereignis', von, bis: von + minuten, ereignis: id, personen }));
    return {
      ...abJetzt,
      geloesteDauern,
      zeilen: [...vorbei, ...abJetzt.zeilen].sort((a, b) => a.von - b.von || b.bis - a.bis),
      geloest: [...abJetzt.geloest, ...offen.fest.filter((x) => !kommtNoch(jetzt)(x)).map(({ gang, gericht, abschnitt }) => ({ gang, gericht, abschnitt }))],
    };
  }
  const spaetestens = mitFestem({ dauern, regeln: { ...eingabe.regeln, vorarbeitFertigMinuten: 0 } });
  return { ...(spaetestens.ok ? { ...spaetestens, geloesteDauern } : plan), zuSpaet: true };
}

/** Was an einem Ergebnis fehlt: gar kein Plan, zu spät, oder wie viel von Hand Festgelegtes keinen Platz fand. Eine Mise en Place zählt nicht: Für sie bleibt nichts am Tag selbst */
const maengel = ({ ereignisse = [] }, plan) => {
  if (!plan.ok) return Infinity;
  const nurWunsch = new Set(ereignisse.filter(({ bezug }) => bezug?.kochbeginn).map(({ id }) => id));
  return (plan.zuSpaet ? 1e6 : 0) + plan.geloest.filter(({ ereignis }) => !nurWunsch.has(ereignis)).length + plan.geloesteDauern.length;
};

/** Der Plan mit so viel auf den Tagen davor, dass ihm nichts fehlt, was er ohne sie hätte. `wer`: aus mitVortag */
function mitWeniger(eingabe, jetzt, plan, wer) {
  let ohne = rechneAbend(nurAmVortag(eingabe, []), jetzt);
  if (!ohne.ok || ohne.zuSpaet) ohne = rechneAbend(ohneTage(eingabe), jetzt);
  if (maengel(eingabe, ohne) >= maengel(eingabe, plan)) return plan.ok && !plan.zuSpaet ? plan : ohne;
  let beste = ohne;
  let dabei = [];
  let versuche = VERSUCHE;
  const gehtAuf = (liste) => {
    versuche -= 1;
    const neu = rechneAbend(nurAmVortag(eingabe, [...dabei, ...liste]), jetzt);
    if (maengel(eingabe, neu) > maengel(eingabe, ohne)) return false;
    dabei = [...dabei, ...liste];
    beste = neu;
    return true;
  };
  /** `gescheitert`: Mit allen zusammen geht es nicht, das steht schon fest */
  const nimm = (liste, gescheitert = false) => {
    if (liste.length === 0 || versuche === 0 || (!gescheitert && gehtAuf(liste)) || liste.length === 1) return;
    const mitte = Math.ceil(liste.length / 2);
    nimm(liste.slice(0, mitte));
    nimm(liste.slice(mitte));
  };
  nimm(wer, wer.every(({ tage }) => tage === 1));
  return { ...beste, wenigerVorher: true };
}

/**
 * rechneAbend, und was auf die Tage davor soll (`vortag`), ist nur ein Wunsch: Fehlt dem Plan damit etwas, das es ohne nicht täte, bleibt
 * so viel davon, wie aufgeht. Erst kommt alles auf den Vortag statt weiter nach vorn, dann nur noch ein Teil der Gerichte.
 *
 * Passt nicht mehr zum Menü, was auf den Tagen davor schon getan ist, gibt es keinen Plan, sondern `fehler: 'vortag'`.
 * @param {object} eingabe - wie bei planeAblauf, auch mit `fest`, `dauern`, `getan` und `ereignisse`
 * @param {number|null} [jetzt] - in den Minuten des Planers (minutenAmEssenstag); null ohne Datum oder nach dem Essen
 * @returns {object} wie bei planeMitFestem, dazu vielleicht `zuSpaet`, und `wenigerVorher`, wenn auf den Tagen davor nicht für alles Platz war
 */
export function planeAbend(eingabe, jetzt = null) {
  const plan = rechneAbend(eingabe, jetzt);
  if (plan.fehler) return plan;
  const wer = mitVortag(eingabe);
  const beste = maengel(eingabe, plan) > 0 && wer.length > 0 ? mitWeniger(eingabe, jetzt, plan, wer) : plan;
  return !beste.ok && eingabe.getan?.length > 0 && planeAblauf(ohneVortag(eingabe)).ok ? { ok: false, fehler: 'vortag' } : beste;
}
