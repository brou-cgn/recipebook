/**
 * Reihenfolge der Elemente auf dem Druckblatt (Vorhaben Drucklayout, Stufe 6).
 *
 * Jedes Format speichert seine Reihenfolge in `order`: die Element-IDs von FLOW_ELEMENTS (printTemplates.js)
 * von oben nach unten. Die Vorlagen liefern nur die Startreihenfolge (FLOW_ORDER_DEFAULT). Zutaten und
 * Zubereitung bleiben ein Paar: Sie stehen immer nebeneinander und tauschen höchstens die Seiten; beim
 * Verschieben wandern sie als eine Einheit. Fotos neben dem Titel (photoPosition left/right) haben keinen
 * eigenen Platz im Fluss; ihr Eintrag bleibt für den Fall, dass sie wieder nach oben kommen.
 *
 * Alle Funktionen sind rein und geben neue Arrays zurück. Dieses Modul kennt printTemplates.js nicht, damit
 * beide sich nicht gegenseitig laden; ein Test hält die IDs gleich.
 */

/** Startreihenfolge aller Vorlagen */
export const FLOW_ORDER_DEFAULT = ['title', 'photos', 'authorDate', 'metadata', 'ingredients', 'steps'];
/** Das Paar, das zusammenbleibt */
export const BODY_IDS = ['ingredients', 'steps'];
export const isBodyId = (id) => BODY_IDS.includes(id);

/** Bringt eine gespeicherte Reihenfolge in Form: nur bekannte IDs, jede einmal, fehlende hinten, das Paar zusammen. */
export function normalizeFlowOrder(order) {
  const known = Array.isArray(order)
    ? order.filter((id, i) => FLOW_ORDER_DEFAULT.includes(id) && order.indexOf(id) === i)
    : [];
  const full = [...known, ...FLOW_ORDER_DEFAULT.filter((id) => !known.includes(id))];
  const pair = full.filter(isBodyId);
  const rest = full.filter((id) => !isBodyId(id));
  const before = full.slice(0, full.findIndex(isBodyId)).filter((id) => !isBodyId(id)).length;
  return [...rest.slice(0, before), ...pair, ...rest.slice(before)];
}

export const resolveFlowOrder = (format) => normalizeFlowOrder(format?.order);

export const isDefaultOrder = (order) => normalizeFlowOrder(order).join() === FLOW_ORDER_DEFAULT.join();

/** Die Einheiten des Blatts von oben nach unten: jedes Element für sich, Zutaten und Zubereitung zusammen. */
export function orderUnits(order) {
  const units = [];
  normalizeFlowOrder(order).forEach((id) => {
    const pair = isBodyId(id) && units.find((u) => isBodyId(u[0]));
    if (pair) pair.push(id);
    else units.push([id]);
  });
  return units;
}

/** Zutaten und Zubereitung tauschen die Seiten (bzw. die Reihenfolge untereinander). */
export function swapBody(order) {
  const current = normalizeFlowOrder(order);
  const a = current.indexOf(BODY_IDS[0]);
  const b = current.indexOf(BODY_IDS[1]);
  const out = [...current];
  [out[a], out[b]] = [out[b], out[a]];
  return out;
}

/**
 * Setzt die Einheit von `id` vor die Einheit, die `beforeId` enthält; `null` setzt sie ans Ende.
 * Unbekannte IDs lassen die Reihenfolge, wie sie ist.
 */
export function moveBefore(order, id, beforeId) {
  const units = orderUnits(order);
  const from = units.findIndex((u) => u.includes(id));
  if (from < 0) return units.flat();
  const [unit] = units.splice(from, 1);
  let to = beforeId == null ? units.length : units.findIndex((u) => u.includes(beforeId));
  if (to < 0) to = units.length;
  units.splice(to, 0, unit);
  return units.flat();
}

/**
 * Ein Element um einen Platz nach oben (-1) oder unten (+1), gemessen an den sichtbaren Einheiten
 * (`isShown(id)`; ohne Angabe gilt alles als sichtbar). Im Paar tauscht es zuerst die Seite mit seinem
 * sichtbaren Partner, danach wandert das Paar. Geht es nicht weiter, bleibt die Reihenfolge.
 */
export function moveElement(order, id, direction, isShown = () => true) {
  const current = normalizeFlowOrder(order);
  const i = current.indexOf(id);
  if (i < 0 || (direction !== -1 && direction !== 1)) return current;
  const neighbour = current[i + direction];
  if (isBodyId(id) && neighbour && isBodyId(neighbour) && isShown(neighbour)) return swapBody(current);
  const units = orderUnits(current);
  const from = units.findIndex((u) => u.includes(id));
  let j = from + direction;
  while (j >= 0 && j < units.length && !units[j].some(isShown)) j += direction;
  if (j < 0 || j >= units.length) return current;
  const [unit] = units.splice(from, 1);
  units.splice(j, 0, unit);
  return units.flat();
}

/** Ob moveElement mit diesen Angaben etwas ändern würde */
export function canMove(order, id, direction, isShown = () => true) {
  const current = normalizeFlowOrder(order);
  return moveElement(current, id, direction, isShown).join() !== current.join();
}
