import React from 'react';
import { RibbonGroup, ToolButton } from './Ribbon';
import ArrowVerticalIcon from '../../icons/ArrowVerticalIcon';
import { FLOW_ELEMENTS } from '../../../utils/print/printTemplates';
import { canMove, isBodyId } from '../../../utils/print/printOrder';

/**
 * Gruppe „Anordnung“ im Menüband (Vorhaben Drucklayout, Stufe 6): das gewählte Element ohne Maus verschieben.
 * „Nach oben“ und „Nach unten“ rücken es um einen Platz, gemessen an den sichtbaren Elementen; bei Zutaten und
 * Zubereitung tauscht der erste Schritt die Seiten, danach wandert das Paar. „Seiten tauschen“ steht dazu, solange
 * beide nebeneinander sichtbar sind. Das Foto neben dem Titel hat keinen Platz im Fluss: Dafür gibt es die Position.
 *
 * Props: selected (Element-ID), order (Reihenfolge des Formats), style, isShown(id), onMove(id, -1|1), onSwap()
 */
export default function ArrangeGroup({ selected, order, style, isShown, onMove, onSwap }) {
  if (!selected) return null;
  const name = FLOW_ELEMENTS.find((e) => e.id === selected)?.label;
  const beside = selected === 'photos' && style.photoPosition !== 'top';
  const canSwap = isBodyId(selected) && style.columns === 'two' && isShown('ingredients') && isShown('steps');
  return (
    <RibbonGroup label="Anordnung">
      <ToolButton label={`${name} nach oben`} disabled={beside || !canMove(order, selected, -1, isShown)} onClick={() => onMove(selected, -1)}>
        <ArrowVerticalIcon up size={16} strokeWidth={2.2} />
      </ToolButton>
      <ToolButton label={`${name} nach unten`} disabled={beside || !canMove(order, selected, 1, isShown)} onClick={() => onMove(selected, 1)}>
        <ArrowVerticalIcon size={16} strokeWidth={2.2} />
      </ToolButton>
      {canSwap && (
        <ToolButton className="tfe-tb-btn--text" label="Seiten tauschen" onClick={onSwap}>Seiten tauschen</ToolButton>
      )}
    </RibbonGroup>
  );
}
