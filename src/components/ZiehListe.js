import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

const NACH_KURZEM_HALTEN = { activationConstraint: { delay: 200, tolerance: 8 } };

/**
 * Untereinander stehende Zeilen, die sich mit Maus, Finger und Tastatur umsortieren lassen.
 * @param {string[]} props.ids - ids der Zeilen in ihrer Reihenfolge
 * @param {(gezogen: string, ziel: string) => void} props.onVerschiebe
 * @param {boolean} [props.fingerHaelt] - der Finger zieht erst, wenn er kurz stillhält: für lange Formulare, in denen er auch scrollt
 */
export default function ZiehListe({ ids, onVerschiebe, fingerHaelt = false, children }) {
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(TouchSensor, fingerHaelt ? NACH_KURZEM_HALTEN : undefined),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const handleDragEnd = ({ active, over }) => {
    if (over && active.id !== over.id) onVerschiebe(active.id, over.id);
  };
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>{children}</SortableContext>
    </DndContext>
  );
}

/** Für eine Zeile in ZiehListe: `ref` und `style` an die Zeile, `griff` an den Knopf zum Ziehen */
export function useZiehZeile(id) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  return {
    ref: setNodeRef,
    style: { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 },
    griff: { ...attributes, ...listeners },
    isDragging,
  };
}
