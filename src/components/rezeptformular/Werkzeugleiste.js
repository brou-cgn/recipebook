import React from 'react';
import { useTexte } from '../../contexts/SpracheContext';
import useButtonIcons from '../../hooks/useButtonIcons';
import useListenName from '../../hooks/useListenName';
import { ergebnisText } from '../../i18n/texte';
import allgemeinTexte from '../../i18n/texte/allgemein';
import rezeptformularTexte from '../../i18n/texte/rezeptformular';
import { zeigeHinweis } from '../../utils/hinweis';
import { fileToBase64 } from '../../utils/imageUtils';
import DateiKnopf from '../DateiKnopf';
import KnopfSymbol from '../icons/KnopfSymbol';
import useKiLimit from './useKiLimit';

/**
 * Über einem neuen Rezept: private Liste wählen und Rezepte importieren. Beim Prüfen eines Imports steht hier nur die Liste.
 *
 * @param {object} props
 * @param {boolean} props.importe - gibt es Knöpfe zum Importieren? Welche, sagen die Rechte
 * @param {object} [props.currentUser]
 * @param {Array<object>} props.privateLists
 * @param {string} props.listeId
 * @param {function(string): void} props.onListe
 * @param {function(object): void} props.onImport - öffnet ein Fenster aus ImportFenster.js
 */
export default function Werkzeugleiste({ importe, currentUser, privateLists, listeId, onListe, onImport }) {
  const t = useTexte(rezeptformularTexte);
  const tAllgemein = useTexte(allgemeinTexte);
  const listenName = useListenName();
  const { icon } = useButtonIcons();
  const webimport = importe && currentUser?.webimport;
  const fotoscan = importe && currentUser?.fotoscan;
  const csvImport = importe && currentUser?.recipeImport;
  const { limit, erreicht } = useKiLimit(currentUser, Boolean(webimport || fotoscan));

  const scanne = async (e) => {
    const dateien = Array.from(e.target.files || []);
    if (dateien.length === 0) return;
    try {
      onImport({ art: 'scan', bilder: await Promise.all(dateien.map((datei) => fileToBase64(datei))) });
    } catch (error) {
      zeigeHinweis(t('fehlerBildHochladen', { fehler: ergebnisText(error, tAllgemein) }), { art: 'fehler' });
    }
  };

  return (
    <div className="recipe-form-toolbar">
      {privateLists.length > 0 && (
        <div className="toolbar-private-list">
          <label htmlFor="private-list-select">{t('privateListe')}</label>
          <select id="private-list-select" value={listeId} onChange={(e) => onListe(e.target.value)}>
            <option value="">{t('keineOeffentlich')}</option>
            {privateLists.map((liste) => <option key={liste.id} value={liste.id}>{listenName(liste)}</option>)}
          </select>
        </div>
      )}
      {(webimport || fotoscan || csvImport) && (
        <div className="toolbar-importe">
          {webimport && (
            <button
              type="button"
              className="webimport-button-header"
              onClick={() => onImport({ art: 'web' })}
              title={erreicht ? t('limitImport', { limit }) : t('webImportTitel')}
              aria-label={t('webimport')}
              disabled={erreicht}
            >
              <KnopfSymbol icon={icon('webImport')} alt={t('webimport')} className="button-icon-img" />
            </button>
          )}
          {fotoscan && (
            <DateiKnopf
              className="ocr-scan-button-header"
              label={t('scanTitel')}
              title={erreicht ? t('limitScan', { limit }) : t('scanTitel')}
              id="ocrImageUpload"
              accept="image/jpeg,image/jpg,image/png"
              multiple
              onChange={scanne}
              disabled={erreicht}
            >
              <KnopfSymbol icon={icon('scanImage')} alt={t('scan')} className="button-icon-img" />
            </DateiKnopf>
          )}
          {csvImport && (
            <button
              type="button"
              className="import-button-header"
              onClick={() => onImport({ art: 'csv' })}
              title={t('importTitel')}
              aria-label={t('rezeptImportieren')}
            >
              <KnopfSymbol icon={icon('importRecipe')} alt={t('import')} className="button-icon-img" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
