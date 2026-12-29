import { useCallback, useEffect, useRef, useState } from 'react';
import { BODY_IDS, isBodyId } from '../../../utils/print/printOrder';

const inside = (r, x, y, slack = 0) => x >= r.left - slack && x <= r.right + slack && y >= r.top - slack && y <= r.bottom + slack;
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/**
 * Ziehen eines Elements auf dem Blatt (Vorhaben Drucklayout, Stufe 6). Der Griff am gewählten Element (FlowPage,
 * `onGrip`) startet das Ziehen; die Maße der Einheiten (`data-flow-unit`), der Ablageflächen neben dem Titel
 * (`data-drop-side`) und des Paars Zutaten/Zubereitung werden beim ersten Bewegen einmal gemessen, damit die
 * eingeblendete Ablagelinie das Ziel nicht verschiebt. Loslassen ruft `onDrop(id, ziel)` mit
 * `{ kind: 'gap', index, beforeId }`, `{ kind: 'side', side }` (nur Fotos) oder `{ kind: 'swap' }` (nur das Paar);
 * Escape bricht ab. Die Ereignisse hängen am Dokument, deshalb braucht es keinen Pointer-Capture.
 *
 * @returns {{ dragging: string|null, dropTarget: object|null, onGrip: function, justDropped: () => boolean }}
 */
export default function useSheetDrag({ deskRef, onDrop }) {
  const [drag, setDrag] = useState(null); // { id, target }
  const state = useRef(null); // { id, snap }
  const dropRef = useRef(onDrop);
  dropRef.current = onDrop;
  const droppedAt = useRef(0);

  const stop = useCallback(() => {
    state.current = null;
    setDrag(null);
  }, []);

  const onGrip = useCallback((id, e) => {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    state.current = { id, snap: null };
    setDrag({ id, target: null });
  }, []);

  const active = drag ? drag.id : null;
  useEffect(() => {
    if (!active) return undefined;
    const snapshot = () => {
      const desk = deskRef.current;
      if (!desk) return null;
      const units = Array.from(desk.querySelectorAll('[data-flow-unit]')).map((el) => ({
        rect: el.getBoundingClientRect(),
        firstId: el.dataset.flowFirst,
        isBody: el.classList.contains('ppf-body'),
      }));
      const zones = Array.from(desk.querySelectorAll('[data-drop-side]')).map((el) => ({ side: el.dataset.dropSide, rect: el.getBoundingClientRect() }));
      const blocks = {};
      BODY_IDS.forEach((id) => {
        const el = desk.querySelector(`[data-flow-el="${id}"]`);
        if (el) blocks[id] = el.getBoundingClientRect();
      });
      return { units, zones, blocks };
    };
    const target = (x, y) => {
      const s = state.current.snap || (state.current.snap = snapshot());
      if (!s) return null;
      const { id } = state.current;
      if (id === 'photos') {
        const zone = s.zones.find((z) => inside(z.rect, x, y, 4));
        if (zone) return { kind: 'side', side: zone.side };
      }
      const own = s.units.findIndex((u) => (isBodyId(id) ? u.isBody : u.firstId === id));
      if (isBodyId(id) && own >= 0 && inside(s.units[own].rect, x, y)) {
        const partner = s.blocks[BODY_IDS.find((b) => b !== id)];
        return partner && inside(partner, x, y) ? { kind: 'swap' } : null;
      }
      let index = s.units.findIndex((u) => y < (u.rect.top + u.rect.bottom) / 2);
      if (index < 0) index = s.units.length;
      if (own >= 0 && (index === own || index === own + 1)) return null;
      return { kind: 'gap', index, beforeId: s.units[index]?.firstId ?? null };
    };
    const onMove = (e) => {
      if (!state.current) return;
      const next = target(e.clientX, e.clientY);
      setDrag((d) => (d && !same(d.target, next) ? { ...d, target: next } : d));
    };
    const onUp = (e) => {
      if (!state.current) return;
      const { id } = state.current;
      const next = target(e.clientX, e.clientY);
      stop();
      droppedAt.current = Date.now();
      if (next && dropRef.current) dropRef.current(id, next);
    };
    // Escape beendet nur das Ziehen; die Auswahl bleibt (der Editor sieht defaultPrevented)
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      stop();
    };
    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onUp);
    document.addEventListener('pointercancel', stop);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onUp);
      document.removeEventListener('pointercancel', stop);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [active, deskRef, stop]);

  // Ein Klick, der direkt auf das Loslassen folgt, gehört noch zum Ziehen
  const justDropped = useCallback(() => Date.now() - droppedAt.current < 300, []);

  return { dragging: active, dropTarget: drag ? drag.target : null, onGrip, justDropped };
}
