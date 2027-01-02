import React, { useRef } from 'react';
import { useTexte } from '../../contexts/SpracheContext';
import useButtonIcons from '../../hooks/useButtonIcons';
import useListenName from '../../hooks/useListenName';
import { ergebnisText } from '../../i18n/texte';
import allgemeinTexte from '../../i18n/texte/allgemein';
import rezeptformularTexte from '../../i18n/texte/rezeptformular';
import { zeigeHinweis } from '../../utils/hinweis';
import { fileToBase64 } from '../../utils/imageUtils';
import Button from '../Button';
import KnopfSymbol from '../icons/KnopfSymbol';
import useKiLimit from './useKiLimit';

/**
 * Über einem neuen Rezept: private Liste wählen und Rezepte importieren. Beim Prüfen eines Imports steht hier nur die Liste.
 * Die Import-Knöpfe tragen Symbol und Text und eine eigene Farbe (`.toolbar-importe` in Button.css), damit man sie vor dem
 * Abtippen sieht (Entscheidung des Eigentümers, 01.01.2027). An ihrem Namen findet die Einführung sie (einfuehrung/rezeptformular.js).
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
  const fotoRef = useRef(null);
  const webimport = importe && currentUser?.webimport;
  const fotoscan = importe && currentUser?.fotoscan;
  const csvImport = importe && currentUser?.recipeImport;
  const { limit, erreicht } = useKiLimit(currentUser, Boolean(webimport || fotoscan));

  // Ein Symbol kann auch ein Zeichen sein: Vorgelesen wird nur der Text daneben
  const symbol = (schluessel) => (
    <span className="toolbar-importe-symbol" aria-hidden="true"><KnopfSymbol icon={icon(schluessel)} className="button-icon-img" /></span>
  );

  const scanne = async (e) => {
    const dateien = Array.from(e.target.files || []);
    e.target.value = ''; // Dieselbe Datei lässt sich dann noch einmal wählen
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
            <Button
              data-einfuehrung="formular-webimport"
              icon={symbol('webImport')}
              onClick={() => onImport({ art: 'web' })}
              title={erreicht ? t('limitImport', { limit }) : t('webImportTitel')}
              disabled={erreicht}
            >
              {t('webimport')}
            </Button>
          )}
          {fotoscan && (
            <>
              <Button
                data-einfuehrung="formular-fotoscan"
                icon={symbol('scanImage')}
                onClick={() => fotoRef.current?.click()}
                title={erreicht ? t('limitScan', { limit }) : t('scanTitel')}
                disabled={erreicht}
              >
                {t('fotoscan')}
              </Button>
              <input
                ref={fotoRef}
                type="file"
                id="ocrImageUpload"
                accept="image/jpeg,image/jpg,image/png"
                multiple
                onChange={scanne}
                disabled={erreicht}
                style={{ display: 'none' }}
              />
            </>
          )}
          {csvImport && (
            <Button icon={symbol('importRecipe')} onClick={() => onImport({ art: 'csv' })} title={t('importTitel')}>
              {t('import')}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
