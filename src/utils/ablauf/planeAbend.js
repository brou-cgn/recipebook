import { planeMitFestem } from './verschieben';

const hatUhrzeit = ({ von }) => Number.isFinite(von);
/** Was jemand auf eine Uhrzeit gelegt hat, die noch kommt; ohne Uhrzeit (Lücke suchen) kommt es immer noch. */
const kommtNoch = (jetzt) => (x) => !hatUhrzeit(x) || x.von >= jetzt;

/**
 * Plan für einen Abend, der vielleicht schon begonnen hat. Zuerst ohne Rücksicht auf die Uhr; läge der erste Handgriff
 * in der Vergangenheit, noch einmal ab jetzt. Geht das nicht auf, kommt der Plan ohne Uhr mit dem Kennzeichen `zuSpaet`:
 * Er zeigt, wann es spätestens hätte losgehen müssen, deshalb ohne den Wunsch „Vorarbeit fertig“ (regeln.js).
 *
 * Ab jetzt gerechnet, sind feste Uhrzeiten in der Vergangenheit gelöst. Eigene Ereignisse bleiben, wo sie waren, wenn sie
 * vorbei sind oder niemanden brauchen; hat eines gerade begonnen, muss es neu eingeplant werden.
 * @param {object} eingabe - wie bei planeAblauf, auch mit `fest` und `ereignisse`
 * @param {number|null} [jetzt] - in den Minuten des Planers (minutenAmEssenstag); null ohne Datum oder nach dem Essen
 * @returns {object} wie bei planeMitFestem, dazu vielleicht `zuSpaet`
 */
export function planeAbend(eingabe, jetzt = null) {
  const { fest = [], ereignisse = [] } = eingabe;
  const plan = planeMitFestem(eingabe);
  const mitUhrzeit = new Set(ereignisse.filter(hatUhrzeit).map(({ id }) => id));
  const zuFrueh = plan.ok && Number.isFinite(jetzt) && plan.zeilen.some(({ von, ereignis }) => von < jetzt && !mitUhrzeit.has(ereignis));
  if (!zuFrueh) return plan;
  const abJetzt = planeMitFestem({ ...eingabe, fest: fest.filter(kommtNoch(jetzt)), ereignisse: ereignisse.filter(kommtNoch(jetzt)), fruehestens: jetzt });
  if (abJetzt.ok) {
    const vorbei = ereignisse.filter((x) => !kommtNoch(jetzt)(x) && (x.personen === 0 || x.von + x.minuten <= jetzt))
      .map(({ id, von, minuten, personen = 1 }) => ({ art: 'ereignis', von, bis: von + minuten, ereignis: id, personen }));
    return {
      ...abJetzt,
      zeilen: [...vorbei, ...abJetzt.zeilen].sort((a, b) => a.von - b.von || b.bis - a.bis),
      geloest: [...abJetzt.geloest, ...fest.filter((x) => !kommtNoch(jetzt)(x)).map(({ gang, gericht, abschnitt }) => ({ gang, gericht, abschnitt }))],
    };
  }
  const spaetestens = planeMitFestem({ ...eingabe, regeln: { ...eingabe.regeln, vorarbeitFertigMinuten: 0 } });
  return { ...(spaetestens.ok ? spaetestens : plan), zuSpaet: true };
}
