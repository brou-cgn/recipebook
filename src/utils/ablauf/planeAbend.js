import { planeAblauf } from './planer';
import { planeMitFestem } from './verschieben';
import { hatVortag, ohneVortag } from './vortag';
import { schluessel } from './schluessel';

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
 *
 * Reicht der Vorabend nicht für alles, was dort fertig werden soll, oder passt das Vorbereitete nicht mehr zum Menü, gibt es
 * keinen Plan, sondern `fehler: 'vortag'`: Dann hilft eine andere Auswahl.
 * @param {object} eingabe - wie bei planeAblauf, auch mit `fest`, `dauern`, `getan` und `ereignisse`
 * @param {number|null} [jetzt] - in den Minuten des Planers (minutenAmEssenstag); null ohne Datum oder nach dem Essen
 * @returns {object} wie bei planeMitFestem, dazu vielleicht `zuSpaet`
 */
export function planeAbend(eingabe, jetzt = null) {
  const { fest = [], ereignisse = [], getan = [] } = eingabe;
  const erledigt = new Set(getan.map(schluessel));
  const festGetan = fest.filter((x) => erledigt.has(schluessel(x)));
  const offen = { ...eingabe, fest: fest.filter((x) => !erledigt.has(schluessel(x))) };
  const mitFestem = (abweichend, optionen) => {
    const plan = planeMitFestem({ ...offen, ...abweichend }, optionen);
    return plan.ok ? { ...plan, fest: [...festGetan, ...plan.fest] } : plan;
  };
  const plan = mitFestem({}, { jetzt });
  if (!plan.ok) return !plan.fehler && hatVortag(eingabe) && planeAblauf(ohneVortag(eingabe)).ok ? { ok: false, fehler: 'vortag' } : plan;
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
  if (hatVortag({ ...eingabe, getan: [] })) return { ok: false, fehler: 'vortag' };
  const spaetestens = mitFestem({ dauern, regeln: { ...eingabe.regeln, vorarbeitFertigMinuten: 0 } });
  return { ...(spaetestens.ok ? { ...spaetestens, geloesteDauern } : plan), zuSpaet: true };
}
