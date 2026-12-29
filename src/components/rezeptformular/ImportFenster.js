import React from 'react';
import { resolveImportGroupContext } from '../../utils/recipeGroupContext';
import OcrScanModal from '../OcrScanModal';
import RecipeImportModal from '../RecipeImportModal';
import WebImportModal from '../WebImportModal';
import { kategorienDerListe } from './formularWerte';

/**
 * Rezepte importieren, geöffnet aus einem leeren neuen Rezept: Webseite, Foto oder Datei. Webseite und Foto laufen danach im Hintergrund,
 * das leere Formular ist dann überflüssig und schließt mit.
 *
 * @param {object} props
 * @param {null|{art: 'web'|'scan'|'csv', bilder?: Array<string>}} props.fenster
 * @param {function(): void} props.onSchliessen
 * @param {function(): void} props.onVerlassen - schließt das ganze Formular
 * @param {function(Array<object>): void} props.onBulkImport
 * @param {Array<string>} props.kategorien - Liste der App
 * @param {object} props.ziel - wohin importierte Rezepte kommen: { selectedGroupId, activeGroupId, groups, publicGroupId }
 * @param {string} [props.userId]
 * @param {string} [props.webimportUrl]
 * @param {string} [props.webimportAutorId]
 */
export default function ImportFenster({
  fenster, onSchliessen, onVerlassen, onBulkImport, kategorien, ziel, userId, webimportUrl, webimportAutorId,
}) {
  if (!fenster) return null;
  if (fenster.art === 'csv') {
    return (
      <RecipeImportModal
        onImport={(rezepte) => onBulkImport(rezepte.map((rezept) => (
          { ...rezept, speisekategorie: kategorienDerListe(rezept.speisekategorie, kategorien) }
        )))}
        onCancel={onSchliessen}
      />
    );
  }
  const gemeinsam = {
    onCancel: onSchliessen,
    onImported: () => {
      onSchliessen();
      onVerlassen();
    },
    userId,
    importContext: resolveImportGroupContext(ziel),
  };
  return fenster.art === 'scan'
    ? <OcrScanModal {...gemeinsam} initialImages={fenster.bilder} />
    : <WebImportModal {...gemeinsam} initialUrl={webimportUrl} authorId={webimportAutorId} />;
}
