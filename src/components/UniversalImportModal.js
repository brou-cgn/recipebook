import React, { useState, useRef } from 'react';
import './ModalOverlay.css';
import './UniversalImportModal.css';
import Button from './Button';
import { fileToBase64 } from '../utils/imageUtils';
import { runUniversalImport } from '../utils/importRunners';
import { normalizeImportedUrl } from '../utils/importUrl';
import { erkenneLink, zerlegeEingabe } from '../utils/linkQuelle';
import { useRecipeImportQueue } from '../contexts/RecipeImportQueueContext';
import { useTexte } from '../contexts/SpracheContext';
import { ergebnisText } from '../i18n/texte';
import rezeptimportTexte from '../i18n/texte/rezeptimport';
import allgemeinTexte from '../i18n/texte/allgemein';

function buildInitialText(title, text) {
  return [title, text].filter(Boolean).join('\n\n');
}

// Geteilte Inhalte auf die Felder verteilen. Android gibt den Link oft im Text mit; er kommt ins Link-Feld.
// Ist der Text daneben kurz, gilt die Eingabe als Link (zerlegeEingabe, Paket 4) und der Text fällt weg.
function initialeFelder(title, text, url) {
  const ganzerText = buildInitialText(title, text);
  if (url) return { url, text: ganzerText };
  const eingabe = zerlegeEingabe({ text: ganzerText });
  if (eingabe.abrufen) return { url: eingabe.abrufen, text: '' };
  return { url: '', text: ganzerText };
}

function UniversalImportModal({ onCancel, initialImages = [], initialText = '', initialUrl = '', initialTitle = '', userId = '', importContext = {} }) {
  const [images, setImages] = useState(initialImages);
  const [start] = useState(() => initialeFelder(initialTitle, initialText, initialUrl));
  const [text, setText] = useState(start.text);
  const [url, setUrl] = useState(start.url);
  const [error, setError] = useState('');
  const { enqueueImportJob } = useRecipeImportQueue();
  // Texte des Rezept-Imports (Mehrsprachigkeit PR 6i); die Bezeichnung des Imports bleibt deutsch gespeichert
  const t = useTexte(rezeptimportTexte);
  const tAllgemein = useTexte(allgemeinTexte);

  const fileInputRef = useRef(null);

  // Was der Import aus Link und Text macht, dieselbe Regel wie in runUniversalImport
  const eingabe = zerlegeEingabe({ url: normalizeImportedUrl(url), text });
  const urlUngueltig = Boolean(url.trim()) && !erkenneLink(normalizeImportedUrl(url));
  const hasContent = images.length > 0 || Boolean(eingabe.abrufen) || Boolean(eingabe.text) || urlUngueltig;
  let hinweis = '';
  if (eingabe.abrufen && text.trim()) hinweis = t('universalHinweisLink');
  if (eingabe.quelle) hinweis = t('universalHinweisQuelle');

  const handleAddImages = async (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;
    setError('');
    try {
      const newBase64s = await Promise.all(files.map(f => fileToBase64(f)));
      setImages(prev => [...prev, ...newBase64s]);
    } catch (err) {
      // Meldung von fileToBase64 über ihren Schlüssel (Mehrsprachigkeit PR 6o)
      setError(t('fehlerBilderLaden', { fehler: ergebnisText(err, tAllgemein) }));
    }
    e.target.value = '';
  };

  const handleRemoveImage = (index) => {
    setImages(prev => prev.filter((_, i) => i !== index));
  };

  const handleQueueImport = async () => {
    if (!hasContent) {
      setError(t('universalFehlerLeer'));
      return;
    }
    if (urlUngueltig) {
      setError(t('webFehlerUngueltig'));
      return;
    }

    const snapshot = { images: [...images], text, url: normalizeImportedUrl(url) };
    enqueueImportJob({
      label: eingabe.abrufen || eingabe.quelle || 'Rezept-Import',
      userId,
      context: importContext,
      run: (onProgress, jobMeta) => runUniversalImport(snapshot, onProgress, jobMeta),
      source: { type: 'universal', images: snapshot.images, text: snapshot.text, url: snapshot.url },
    });

    // The import now runs in the background (see the header's progress
    // indicator); the recipe is saved with a TEMP flag once analysis
    // finishes and shows up for review on "Neues Rezept hinzufügen".
    onCancel();
  };

  const totalItems = images.length + (eingabe.text ? 1 : 0) + (eingabe.abrufen ? 1 : 0);

  return (
    <div className="modal-overlay">
      <div className="universal-import-modal">
        <div className="universal-import-header">
          <h2>{t('universalTitel')}</h2>
          <button className="app-close-button" onClick={onCancel} aria-label={t('importSchliessen')} title={t('importSchliessen')}>×</button>
        </div>

        <div className="universal-import-content">
          {!hasContent ? (
            <p className="universal-import-instructions">
              {t('universalLeer')}
            </p>
          ) : (
            <p className="universal-import-instructions">
              {t('universalBereit', { anzahl: totalItems })}{' '}
              {t('universalWeitere')}
            </p>
          )}

          {/* URL field */}
          <div className="universal-import-field">
            <label className="universal-import-label">{t('url')}</label>
            <input
              type="url"
              className="universal-import-url-input"
              placeholder={t('urlBeispiel')}
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
          </div>

          {/* Text field */}
          <div className="universal-import-field">
            <label className="universal-import-label">{t('text')}</label>
            <textarea
              className="universal-import-textarea"
              placeholder={t('textPlatzhalter')}
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={4}
            />
          </div>

          {/* Image grid */}
          <div className="universal-import-field">
            <label className="universal-import-label">{t('bilderAnzahl', { anzahl: images.length })}</label>
            <div className="universal-image-grid">
              {images.map((src, index) => (
                <div key={index} className="universal-image-item">
                  <img src={src} alt={t('bildNummer', { nummer: index + 1 })} className="universal-image-thumb" />
                  <button
                    className="universal-image-remove"
                    onClick={() => handleRemoveImage(index)}
                    title={t('bildEntfernen')}
                  >
                    ×
                  </button>
                </div>
              ))}

              <label className="universal-add-image" title={t('weitereBilder')}>
                <span>+</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/jpg,image/png,image/webp"
                  multiple
                  onChange={handleAddImages}
                  style={{ display: 'none' }}
                />
              </label>
            </div>
          </div>

          {hinweis && <p className="universal-import-hinweis">{hinweis}</p>}

          {error && <div className="universal-error">{error}</div>}
        </div>

        <div className="universal-import-actions">
          <Button onClick={onCancel}>
            {tAllgemein('abbrechen')}
          </Button>
          <Button
            variant="primary"
            onClick={handleQueueImport}
            disabled={!hasContent}
          >
            {t('importStarten')}
          </Button>
        </div>
      </div>
    </div>
  );
}

export default UniversalImportModal;
