import React, { useState, useEffect, useRef } from 'react';
import PencilIcon from './icons/PencilIcon';
import { isBase64Image } from '../utils/imageUtils';
import { zeileOhneID } from '../utils/einkaufsliste';
import { formatIngredientForBringExport, loadBringWordRules, getRecognizedUnits } from '../utils/ingredientUtils';
import './ShoppingListModal.css';
import useFadeOutClose from '../hooks/useFadeOutClose';
import useModalScrollLock from '../hooks/useModalScrollLock';
import Button from './Button';
import { useTexte } from '../contexts/SpracheContext';
import einkaufslisteTexte from '../i18n/texte/einkaufsliste';
import allgemeinTexte from '../i18n/texte/allgemein';

// Produktname, in allen Sprachen gleich
const BRING = 'Bring!';

function ShoppingListModal({ items, title, onClose: onCloseProp, shareId, onEnableSharing, hideBringButton, bringButtonIcon, accentTheme }) {
  const [closing, onClose] = useFadeOutClose(onCloseProp);
  const t = useTexte(einkaufslisteTexte);
  const tAllgemein = useTexte(allgemeinTexte);
  useModalScrollLock();
  const [listItems, setListItems] = useState(() =>
    items.map((item, index) => ({
      ...(typeof item === 'string' ? zeileOhneID(item) : item), id: index, checked: false,
    }))
  );
  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState('');
  const [bringLoading, setBringLoading] = useState(false);
  const closeButtonRef = useRef(null);
  const bringWordRulesRef = useRef(null);

  useEffect(() => {
    if (closeButtonRef.current) {
      closeButtonRef.current.focus();
    }
  }, []);

  useEffect(() => {
    // Kick off the Firestore reads for the Bring!-export word list and warm
    // the units cache as soon as the shopping list opens, so clicking
    // "Bring!" doesn't have to wait on them. iOS/Android only open the
    // installed app for a deeplink when the navigation happens inside the
    // click's user-gesture window; any noticeable delay here makes them
    // fall back to a plain web navigation (Bring!'s "get the app" page).
    bringWordRulesRef.current = loadBringWordRules();
    getRecognizedUnits();
  }, []);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (editingId !== null) {
          setEditingId(null);
        } else {
          onClose();
        }
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose, editingId]);

  const toggleChecked = (id) => {
    setListItems(prev =>
      prev.map(item => item.id === id ? { ...item, checked: !item.checked } : item)
    );
  };

  const startEditing = (id, currentText) => {
    setEditingId(id);
    setEditText(currentText);
  };

  const saveEdit = () => {
    if (editingId === null) return;
    setListItems(prev =>
      prev.map(item => item.id === editingId ? { ...item, text: editText } : item)
    );
    setEditingId(null);
  };

  const cancelEdit = () => {
    setEditingId(null);
  };

  const checkedCount = listItems.filter(i => i.checked).length;
  const isBringIconImage = isBase64Image(bringButtonIcon);

  const handleBringExport = async () => {
    // Flush any open inline edit before exporting
    let currentItems = listItems;
    if (editingId !== null) {
      currentItems = listItems.map(item =>
        item.id === editingId ? { ...item, text: editText } : item
      );
      setListItems(currentItems);
      setEditingId(null);
    }

    setBringLoading(true);
    try {
      let sid = shareId;
      if (!sid && onEnableSharing) {
        sid = await onEnableSharing();
      }
      if (!sid) {
        alert(t('teilenNoetig'));
        return;
      }
      // Only export unchecked (open) items. The items in listItems are already
      // plain ingredient strings (recipe links are resolved by the frontend
      // before they are passed to this modal as the `items` prop). Each item is
      // reformatted for Bring!: mixed numbers ("3 1/2 kg Zucker") are rewritten
      // to decimals so Bring!'s own parser splits amount/unit/name correctly,
      // configured adjectives/ignored terms (e.g. "kalte", "optional") are
      // stripped from the name, and size words plus frisch/getrocknet move
      // into Bring!'s description ("2 kleine Zwiebeln" -> "2 Zwiebeln, klein").
      // Reuse the in-flight/resolved promise from the mount effect instead of
      // starting a fresh Firestore read here (see comment there).
      const wordRules = await (bringWordRulesRef.current || loadBringWordRules());
      const uncheckedItems = await Promise.all(
        currentItems
          .filter((i) => !i.checked)
          .map((i) => formatIngredientForBringExport(i.text, wordRules))
      );
      const saveRes = await fetch('/bring-export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ shareId: sid, items: uncheckedItems }),
      });
      if (!saveRes.ok) {
        throw new Error(`Export failed: ${saveRes.status} ${saveRes.statusText}`);
      }
      const { exportId } = await saveRes.json();
      const exportUrl = `${window.location.origin}/bring-export?shareId=${encodeURIComponent(sid)}&exportId=${encodeURIComponent(exportId)}`;
      const bringUrl = `https://api.getbring.com/rest/bringrecipes/deeplink?url=${encodeURIComponent(exportUrl)}&source=web`;
      // Use location.href for reliable deeplink handling on iOS/Android.
      // App deeplinks do not require a new window — the OS intercepts the
      // navigation and opens the Bring! app (or falls back to the website).
      window.location.href = bringUrl;
    } catch (err) {
      console.error('Bring! export failed:', err);
      alert(t('fehlerBring'));
    } finally {
      setBringLoading(false);
    }
  };

  return (
    <div className={`shopping-list-overlay${closing ? ' shopping-list-overlay--closing' : ''}`} onClick={onClose}>
      <div
        className={`shopping-list-modal${accentTheme === 'event' ? ' shopping-list-modal--event' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={t('einkaufsliste')}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shopping-list-header">
          <h2 className="shopping-list-title">{t('einkaufsliste')}</h2>
          <button
            ref={closeButtonRef}
            className="shopping-list-close"
            onClick={onClose}
            aria-label={t('schliessen')}
          >
            ×
          </button>
        </div>

        {title && (
          <div className="shopping-list-subtitle">{title}</div>
        )}

        <div className="shopping-list-body">
          {listItems.length === 0 ? (
            <p className="shopping-list-empty">{t('keineZutaten')}</p>
          ) : (
            <ul className="shopping-list-items">
              {listItems.map((item) => (
                <li key={item.id} className={`shopping-list-item${item.checked ? ' checked' : ''}`}>
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={() => toggleChecked(item.id)}
                    className="shopping-list-checkbox"
                    aria-label={item.text}
                  />
                  {editingId === item.id ? (
                    <input
                      type="text"
                      className="shopping-list-edit-input"
                      value={editText}
                      autoFocus
                      onChange={(e) => setEditText(e.target.value)}
                      onBlur={saveEdit}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') saveEdit();
                        if (e.key === 'Escape') cancelEdit();
                      }}
                    />
                  ) : (
                    <span
                      className="shopping-list-item-text"
                      onDoubleClick={() => !item.checked && startEditing(item.id, item.text)}
                    >
                      {item.text}
                    </span>
                  )}
                  {editingId !== item.id && (
                    <button
                      className="shopping-list-edit-btn"
                      onClick={() => !item.checked && startEditing(item.id, item.text)}
                      aria-label={t('zutatBearbeiten')}
                      disabled={item.checked}
                      title={tAllgemein('bearbeiten')}
                    >
                      <PencilIcon />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="shopping-list-footer">
          <span className="shopping-list-count">
            {t('erledigt', { erledigt: checkedCount, gesamt: listItems.length })}
          </span>
          <Button
            variant="ghost"
            className="shopping-list-reset"
            onClick={() => setListItems(prev => prev.map(i => ({ ...i, checked: false })))}
          >
            {t('zuruecksetzen')}
          </Button>
          {!hideBringButton && <button
            className={`shopping-list-bring-btn${isBringIconImage ? ' shopping-list-bring-btn--image' : ''}`}
            onClick={handleBringExport}
            disabled={bringLoading || listItems.length === 0}
            title={t('anBring')}
          >
            {bringLoading ? '…' : (
              isBringIconImage
                ? <img src={bringButtonIcon} alt={BRING} className="bring-btn-icon-img" />
                : (bringButtonIcon || 'Bring') + ' Bring!'
            )}
          </button>}
        </div>
      </div>
    </div>
  );
}

export default ShoppingListModal;
