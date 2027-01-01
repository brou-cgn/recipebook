import React from 'react';
import { useTexte } from '../../contexts/SpracheContext';
import useButtonIcons from '../../hooks/useButtonIcons';
import allgemeinTexte from '../../i18n/texte/allgemein';
import rezeptansichtTexte from '../../i18n/texte/rezeptansicht';
import { SYMBOL } from '../FormularKnoepfe';
import KnopfSymbol from '../icons/KnopfSymbol';
import TrashIcon from '../icons/TrashIcon';
import RunderKnopf from '../RunderKnopf';

// Zustand → Symbol. Die drei liegen übereinander und blenden ineinander über
const VERSION = { neu: 'newVersion', beschreiben: 'newVersionDescribing', beschrieben: 'newVersionWithText' };

function VersionsSymbol({ zustand }) {
  const { icon } = useButtonIcons();
  return (
    <span className="new-version-fab-icons">
      {Object.entries(VERSION).map(([name, key]) => (
        <span key={name} className={`new-version-fab-icon${zustand === name ? ' active' : ''}`} aria-hidden="true">
          <KnopfSymbol icon={icon(key)} {...SYMBOL} />
        </span>
      ))}
    </span>
  );
}

/**
 * Runde Knöpfe am unteren Rand, auf Handys und schmalen Bildschirmen. Solange davor „Änderungen beschreiben“ offen ist (RezeptAnsicht.js),
 * wird der Knopf für die eigene Version zu „Weiter“.
 *
 * @param {object} props
 * @param {object} props.recipe
 * @param {object} props.rechte - aus rechteAm
 * @param {object} props.befehle - aus useBefehle
 * @param {boolean} props.einkaufOffen
 * @param {function(object): void} props.onEdit
 * @param {function(object): void} props.onCreateVersion
 * @param {function(): void} [props.onVersionDescribeContinue] - gesetzt, solange die Beschreibung offen ist
 * @param {boolean} props.versionDescribeHasText
 */
export default function RundeKnoepfe({
  recipe, rechte, befehle, einkaufOffen, onEdit, onCreateVersion, onVersionDescribeContinue, versionDescribeHasText,
}) {
  const tAnsicht = useTexte(rezeptansichtTexte);
  const tAllgemein = useTexte(allgemeinTexte);
  const { icon, geladen } = useButtonIcons();
  const beschreibt = Boolean(onVersionDescribeContinue);
  const version = {
    klasse: beschreibt ? ' version-describing' : '',
    symbol: <VersionsSymbol zustand={versionDescribeHasText ? 'beschrieben' : 'beschreiben'} />,
    // Der Knopf gehört dann zum Dialog, der davor offen ist (useDialog.js)
    zumDialog: beschreibt ? '' : undefined,
  };
  const style = { visibility: geladen ? 'visible' : 'hidden' };

  return (
    <>
      {rechte.bearbeiten && !einkaufOffen && (
        <RunderKnopf
          className={`edit-fab-button${version.klasse}`}
          beschriftung={beschreibt ? tAnsicht('eigeneVersion') : tAnsicht('rezeptBearbeiten')}
          onClick={beschreibt ? onVersionDescribeContinue : () => onEdit(recipe)}
          onHalten={rechte.versionDurchHalten && !beschreibt ? () => onCreateVersion(recipe) : undefined}
          data-zum-dialog={version.zumDialog}
          data-einfuehrung="rezept-bearbeiten"
          style={style}
        >
          {beschreibt ? version.symbol : <KnopfSymbol icon={icon('editRecipe')} alt={tAllgemein('bearbeiten')} {...SYMBOL} />}
        </RunderKnopf>
      )}
      {rechte.eigeneVersion && (
        <RunderKnopf
          className={`new-version-fab-button${version.klasse}`}
          beschriftung={tAnsicht('eigeneVersion')}
          onClick={beschreibt ? onVersionDescribeContinue : () => onCreateVersion(recipe)}
          data-zum-dialog={version.zumDialog}
          data-einfuehrung="rezept-version"
          style={style}
        >
          {beschreibt ? version.symbol : <VersionsSymbol zustand="neu" />}
        </RunderKnopf>
      )}
      {rechte.loeschen && (
        <RunderKnopf className="delete-fab-button" beschriftung={tAnsicht('rezeptLoeschen')} onClick={befehle.loesche} style={style}>
          <KnopfSymbol icon={icon('deleteRecipe') || <TrashIcon />} alt={tAllgemein('loeschen')} {...SYMBOL} />
        </RunderKnopf>
      )}
      {rechte.vorschaubild && (
        <RunderKnopf
          className="reset-thumbnail-fab-button"
          beschriftung={tAnsicht('thumbnailZuruecksetzenTitel')}
          onClick={befehle.setzeVorschaubildZurueck}
          disabled={befehle.setztZurueck}
          style={style}
        >
          {befehle.setztZurueck ? '…' : <KnopfSymbol icon={icon('resetThumbnail')} alt={tAnsicht('thumbnailLoeschen')} {...SYMBOL} />}
        </RunderKnopf>
      )}
    </>
  );
}
