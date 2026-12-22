import { planeAblauf } from './planer';

/**
 * Plan für einen Abend, der vielleicht schon begonnen hat. Zuerst ohne Rücksicht auf die Uhr; läge der erste Handgriff
 * in der Vergangenheit, noch einmal ab jetzt. Geht das nicht auf, bleibt der erste Plan mit dem Kennzeichen `zuSpaet`:
 * Er zeigt, wann es hätte losgehen müssen.
 * @param {object} eingabe - wie bei planeAblauf
 * @param {number|null} [jetzt] - in den Minuten des Planers (minutenAmEssenstag); null ohne Datum oder nach dem Essen
 */
export function planeAbend(eingabe, jetzt = null) {
  const plan = planeAblauf(eingabe);
  if (!Number.isFinite(jetzt) || !plan.ok || plan.zeilen[0].von >= jetzt) return plan;
  const abJetzt = planeAblauf({ ...eingabe, fruehestens: jetzt });
  return abJetzt.ok ? abJetzt : { ...plan, zuSpaet: true };
}
