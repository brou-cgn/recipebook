import React, { useState, useEffect } from 'react';
import './ModalOverlay.css';
import './WebImportModal.css';
import Button from './Button';
import DialogHuelle from './DialogHuelle';
import RowIconButton from './RowIconButton';
import CloseThinIcon from './icons/CloseThinIcon';
import { normalizeImportedUrl } from '../utils/webImportService';
import { runWebImport } from '../utils/importRunners';
import { useRecipeImportQueue } from '../contexts/RecipeImportQueueContext';
import { useTexte } from '../contexts/SpracheContext';
import rezeptimportTexte from '../i18n/texte/rezeptimport';
import allgemeinTexte from '../i18n/texte/allgemein';

function WebImportModal({ onCancel, onImported, initialUrl = '', authorId = '', userId = '', importContext = {} }) {
  const [url, setUrl] = useState(() => normalizeImportedUrl(initialUrl));
  const [error, setError] = useState('');
  const { enqueueImportJob } = useRecipeImportQueue();
  // Texte des Rezept-Imports (Mehrsprachigkeit PR 6i)
  const t = useTexte(rezeptimportTexte);
  const tAllgemein = useTexte(allgemeinTexte);

  useEffect(() => {
    setUrl(normalizeImportedUrl(initialUrl));
  }, [initialUrl]);

  // Validate URL
  const isValidUrl = (urlString) => {
    try {
      const urlObj = new URL(urlString);
      return urlObj.protocol === 'http:' || urlObj.protocol === 'https:';
    } catch {
      return false;
    }
  };

  // Core submission logic – works with an explicit URL argument. Queues the
  // actual recognition as a background job and closes immediately; the
  // recipe is saved with a TEMP flag once analysis finishes and shows up
  // for review on "Neues Rezept hinzufügen".
  const submitUrl = async (urlToSubmit) => {
    const normalizedUrl = normalizeImportedUrl(urlToSubmit);
    setError('');

    if (!normalizedUrl) {
      setError(t('webFehlerLeer'));
      return;
    }

    if (!isValidUrl(normalizedUrl)) {
      setError(t('webFehlerUngueltig'));
      return;
    }

    enqueueImportJob({
      label: normalizedUrl,
      userId,
      context: importContext,
      run: (onProgress, jobMeta) => runWebImport(normalizedUrl, authorId, onProgress, jobMeta),
      source: { type: 'web', url: normalizedUrl, authorId },
    });

    // Once the job is queued, hand control back to whoever wants to leave
    // the empty add-recipe form (e.g. return to the page the user came
    // from) rather than just closing this modal on top of it.
    (onImported || onCancel)();
  };

  // Handle URL submission from the form
  const handleSubmit = () => submitUrl(url);

  // Auto-submit when initialUrl is provided and valid.
  useEffect(() => {
    const normalizedInitialUrl = normalizeImportedUrl(initialUrl);
    if (normalizedInitialUrl && isValidUrl(normalizedInitialUrl)) {
      submitUrl(normalizedInitialUrl);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <DialogHuelle grundKlasse="modal-overlay" className="web-import-modal" titel={t('webTitel')} onSchliessen={onCancel} klickDaneben={false}>
      <div className="web-import-modal-header">
        <h2>{t('webTitel')}</h2>
        <RowIconButton label={tAllgemein('schliessen')} onClick={onCancel}>
          <CloseThinIcon />
        </RowIconButton>
      </div>

      <div className="web-import-modal-content">
        <div className="url-input-section">
          <p className="web-import-instructions">
            {t('webAnleitung')}
          </p>

          <div className="url-input-container">
            <label htmlFor="urlInput">{t('webUrl')}</label>
            <input
              type="text"
              id="urlInput"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder={t('webBeispiel')}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  handleSubmit();
                }
              }}
              autoFocus
            />
          </div>

          <div className="url-input-hint">
            <p>{t('webTippErfassen')}</p>
            <p>{t('webTippInstagram')}</p>
            <p>{t('webTippHintergrund')}</p>
          </div>
        </div>

        {error && (
          <div className="web-import-error">
            {error}
          </div>
        )}
      </div>

      <div className="web-import-modal-actions">
        <Button onClick={onCancel}>
          {tAllgemein('abbrechen')}
        </Button>
        <Button variant="primary" onClick={handleSubmit}>
          {t('importStarten')}
        </Button>
      </div>
    </DialogHuelle>
  );
}

export default WebImportModal;
