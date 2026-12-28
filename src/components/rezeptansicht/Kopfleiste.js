import React from 'react';
import { useTexte } from '../../contexts/SpracheContext';
import useButtonIcons from '../../hooks/useButtonIcons';
import allgemeinTexte from '../../i18n/texte/allgemein';
import rezeptansichtTexte from '../../i18n/texte/rezeptansicht';
import Button from '../Button';
import KnopfSymbol from '../icons/KnopfSymbol';

/**
 * Über dem Rezept am Rechner und auf breiten Tablets: Bearbeiten, Löschen und was sonst erlaubt ist, rechts Schließen. Auf schmalen
 * Bildschirmen stehen dafür die runden Knöpfe (RundeKnoepfe.js). Teilen gibt es nur in der Aktionszeile unter dem Bild, die es auf allen
 * Breiten gibt (Tech-Check P11).
 *
 * @param {object} props
 * @param {object} props.recipe
 * @param {object} props.rechte - aus rechteAm
 * @param {object} props.befehle - aus useBefehle
 * @param {boolean} props.einkaufOffen
 * @param {function(object): void} props.onEdit
 * @param {function(object): void} props.onCreateVersion
 * @param {function(): void} props.onSchliessen
 */
export default function Kopfleiste({ recipe, rechte, befehle, einkaufOffen, onEdit, onCreateVersion, onSchliessen }) {
  const tAnsicht = useTexte(rezeptansichtTexte);
  const tAllgemein = useTexte(allgemeinTexte);
  const { icon, geladen } = useButtonIcons();

  return (
    <div className="recipe-detail-header">
      <div className="action-buttons" style={{ visibility: geladen ? 'visible' : 'hidden' }}>
        {rechte.bearbeiten && !einkaufOffen && (
          <Button onClick={() => onEdit(recipe)} title={tAnsicht('rezeptBearbeiten')} aria-label={tAnsicht('rezeptBearbeiten')}>
            {tAllgemein('bearbeiten')}
          </Button>
        )}
        {rechte.eigeneVersion && (
          <Button onClick={() => onCreateVersion(recipe)}>{tAnsicht('eigeneVersion')}</Button>
        )}
        {rechte.veroeffentlichen && (
          <Button onClick={befehle.veroeffentliche} loading={befehle.veroeffentlicht} title={tAnsicht('rezeptVeroeffentlichen')}>
            {befehle.veroeffentlicht ? tAnsicht('veroeffentlichenLaeuft') : tAnsicht('veroeffentlichen')}
          </Button>
        )}
        {rechte.loeschen && (
          <Button variant="danger-quiet" onClick={befehle.loesche} title={tAnsicht('rezeptLoeschen')}>
            {tAllgemein('loeschen')}
          </Button>
        )}
        {rechte.vorschaubild && (
          <Button
            variant="ghost"
            onClick={befehle.setzeVorschaubildZurueck}
            loading={befehle.setztZurueck}
            title={tAnsicht('thumbnailZuruecksetzenTitel')}
          >
            {befehle.setztZurueck ? tAnsicht('thumbnailLaeuft') : tAnsicht('thumbnailZuruecksetzen')}
          </Button>
        )}
      </div>
      <button
        type="button"
        className="recipe-detail__close"
        onClick={onSchliessen}
        aria-label={tAllgemein('schliessen')}
        title={tAllgemein('schliessen')}
      >
        <KnopfSymbol
          icon={icon('closeButtonDefaultImg') || icon('closeButton') || '×'}
          alt={tAllgemein('schliessen')}
          className="close-button-icon-img"
        />
      </button>
    </div>
  );
}
