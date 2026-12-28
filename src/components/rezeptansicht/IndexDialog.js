import React from 'react';
import { useTexte } from '../../contexts/SpracheContext';
import rezeptansichtTexte from '../../i18n/texte/rezeptansicht';
import DialogHuelle from '../DialogHuelle';
import CloseThinIcon from '../icons/CloseThinIcon';
import RowIconButton from '../RowIconButton';

const TAG_MS = 24 * 60 * 60 * 1000;

const gerundet = (wert) => parseFloat(Number(wert || 0).toFixed(2));
const mitVorzeichen = (wert) => `${gerundet(wert) >= 0 ? '+' : ''}${gerundet(wert)}`;

/**
 * Woraus sich der Index eines Rezepts zusammensetzt, nach dem Kochbuch und Startseite sortieren (recipeSortIndex.js).
 *
 * @param {object} props
 * @param {object} props.index - aus calculateRecipeSortIndexBreakdown
 * @param {number|null} props.gekochtAm - zuletzt selbst gekocht (ms)
 * @param {function(): void} props.onSchliessen
 */
export default function IndexDialog({ index, gekochtAm, onSchliessen }) {
  const tAnsicht = useTexte(rezeptansichtTexte);
  const kochabstand = gekochtAm === null ? tAnsicht('kochabstandNie') : tAnsicht('kochabstandTage', {
    anzahl: Math.max(0, Math.floor((Date.now() - gekochtAm) / TAG_MS)),
    bonus: mitVorzeichen(index.kochabstandsBonus),
  });

  return (
    <DialogHuelle grundKlasse="index-dialog-overlay" className="index-dialog" titel={tAnsicht('indexBerechnung')} onSchliessen={onSchliessen}>
      <div className="index-dialog-header">
        <h2 className="index-dialog-title">{tAnsicht('indexBerechnung')}</h2>
        <RowIconButton label={tAnsicht('indexDialogSchliessen')} onClick={onSchliessen}>
          <CloseThinIcon />
        </RowIconButton>
      </div>
      <ul className="index-dialog-list">
        <li><span>{tAnsicht('basiswert')}</span><strong>{mitVorzeichen(index.baseValue)}</strong></li>
        <li><span>{tAnsicht('favoritenbonus')}</span><strong>{mitVorzeichen(index.favoritenBonus)}</strong></li>
        <li><span>{tAnsicht('kochabstandsbonus')}</span><strong>{mitVorzeichen(index.kochabstandsBonus)}</strong></li>
        <li><span>{tAnsicht('saisonbonus')}</span><strong>{mitVorzeichen(index.saisonBonus)}</strong></li>
        <li><span>{tAnsicht('saisonbonusZutat')}</span><strong>{index.saisonBonusIngredient || tAnsicht('keinePassendeZutat')}</strong></li>
        <li className="index-dialog-total"><span>{tAnsicht('gesamtindex')}</span><strong>{Math.round(gerundet(index.totalIndex))}</strong></li>
      </ul>
      <p className="index-dialog-note">{kochabstand}</p>
      <p className="index-dialog-note">{tAnsicht('saisonHinweis')}</p>
    </DialogHuelle>
  );
}
