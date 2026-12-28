import React, { useState, useEffect, useRef } from 'react';
import PencilIcon from './icons/PencilIcon';
import { isBase64Image } from '../utils/imageUtils';
import { zeileOhneID, schluesselJeZeile } from '../utils/einkaufsliste';
import { formatIngredientForBringExport, loadBringWordRules, getRecognizedUnits } from '../utils/ingredientUtils';
import './ShoppingListModal.css';
import useFadeOutClose from '../hooks/useFadeOutClose';
import useModalScrollLock from '../hooks/useModalScrollLock';
import Button from './Button';
import CloseThinIcon from './icons/CloseThinIcon';
import RowIconButton from './RowIconButton';
import UndoSnackbar from './UndoSnackbar';
import VorratFach from './VorratFach';
import VorratAuswahl from './VorratAuswahl';
import useVorrat from '../hooks/useVorrat';
import useGemerkteListe from '../hooks/useGemerkteListe';
import useUndoableDelete from '../hooks/useUndoableDelete';
import { ordneNachVorrat } from '../utils/vorrat';
import { portionenZumMerken } from '../utils/einkaufPortionen';
import { zeigeHinweis } from '../utils/hinweis';
import { formatiereDatum } from '../i18n/format';
import { useSprache, useTexte } from '../contexts/SpracheContext';
import einkaufslisteTexte from '../i18n/texte/einkaufsliste';
import allgemeinTexte from '../i18n/texte/allgemein';
import vorratTexte from '../i18n/texte/vorrat';

// Produktname, in allen Sprachen gleich
const BRING = 'Bring!';

const istHeute = (ms) => new Date(ms).toDateString() === new Date().toDateString();

/**
 * Einkaufsliste als Dialog (Vorhaben docs/vorhaben/vorrat.md).
 *
 * Mit `person` (ID der angemeldeten Person) zieht sie deren Vorrat ab: Was dazugehört, steht unten im Abschnitt
 * „Habe ich immer da“ statt auf der Liste und geht nicht an Bring!. Zusammen mit `listeId` („menue_<ID>“ usw.)
 * merkt sie sich die Haken, bis die Liste erledigt ist oder sich ändert. Ohne `person` (Gast, geteilte Ansicht)
 * bleibt die Liste vollständig und vergisst die Haken beim Schließen. Events zeigen mit `mitVorrat={false}` immer
 * alles.
 *
 * `portionen` ({ vorgabe, gewaehlt }, siehe utils/einkaufPortionen.js) merkt sie sich mit den Haken. `wieZuletzt`
 * („6 Portionen“) sagt, dass die Ansicht die Portionen der angefangenen Liste übernommen hat.
 */
function ShoppingListModal({ items, title, onClose: onCloseProp, shareId, onEnableSharing, hideBringButton, bringButtonIcon, accentTheme, person = null, listeId = null, mitVorrat = true, portionen = null, wieZuletzt = null }) {
  const [closing, onClose] = useFadeOutClose(onCloseProp);
  const t = useTexte(einkaufslisteTexte);
  const tAllgemein = useTexte(allgemeinTexte);
  const tVorrat = useTexte(vorratTexte);
  const { sprache } = useSprache();
  useModalScrollLock();
  // Der Schlüssel gehört zum ursprünglichen Text und bleibt, wenn jemand die Zeile bearbeitet
  const [listItems, setListItems] = useState(() => {
    const zeilen = items.map((item) => (typeof item === 'string' ? zeileOhneID(item) : item));
    const schluessel = schluesselJeZeile(zeilen);
    return zeilen.map((zeile, index) => ({ ...zeile, id: index, schluessel: schluessel[index] }));
  });
  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState('');
  const [bringLoading, setBringLoading] = useState(false);
  const vorrat = useVorrat(mitVorrat ? person : null);
  // Eine Zeile, die gerade bearbeitet wird, bleibt stehen, auch wenn der Vorrat erst jetzt geladen ist.
  // `geholt`: Zeilen aus dem Vorrat, die jemand für dieses Mal auf die Liste geholt hat
  const platz = vorrat.status === 'bereit' ? ordneNachVorrat(listItems, vorrat.zutaten) : [];
  const stehtAufListe = (item, geholt) => (
    platz[item.id] !== 'da' || geholt.includes(item.schluessel) || item.id === editingId
  );
  const { haken, geholt, gemerktAm, aendere } = useGemerkteListe({
    uid: person,
    listeId,
    schluessel: listItems.map((item) => item.schluessel),
    portionen: portionen && portionenZumMerken(portionen.vorgabe, portionen.gewaehlt),
    istErledigt: (stand) => listItems
      .filter((item) => stehtAufListe(item, stand.geholt))
      .every((item) => stand.haken.includes(item.schluessel)),
  });
  const [auswahlOffen, setAuswahlOffen] = useState(false);
  const [speicherfehler, setSpeicherfehler] = useState(false);
  const { banners: meldungen, scheduleDelete: melde, undoDelete: nimmZurueck } = useUndoableDelete();
  const [zuletztGeholt, setZuletztGeholt] = useState(null);
  const zuletztGeholtRef = useRef(null);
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
        } else if (auswahlOffen) {
          setAuswahlOffen(false);
        } else {
          onClose();
        }
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose, editingId, auswahlOffen]);

  useEffect(() => {
    zuletztGeholtRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [zuletztGeholt]);

  const imVorrat = listItems.filter((item) => !stehtAufListe(item, geholt));
  const zuKaufen = listItems
    .filter((item) => stehtAufListe(item, geholt))
    .map((item) => ({ ...item, checked: haken.includes(item.schluessel), geholt: geholt.includes(item.schluessel) }));
  const zeigeVorrat = vorrat.status !== 'aus' && listItems.length > 0;
  const zeigeAuswahl = zeigeVorrat && (vorrat.status === 'ungefragt' || auswahlOffen);
  const meldung = meldungen[meldungen.length - 1];

  const hole = (zeile) => {
    aendere((stand) => ({ ...stand, geholt: [...stand.geholt, zeile.schluessel] }));
    setZuletztGeholt(zeile.id);
    melde({
      key: String(zeile.id),
      message: tVorrat('stehtAufDerListe', { name: zeile.text }),
      onConfirm: () => {},
      // Ein Haken an der zurückgeholten Zeile geht mit
      onUndo: () => aendere((stand) => ({
        haken: stand.haken.filter((schluessel) => schluessel !== zeile.schluessel),
        geholt: stand.geholt.filter((schluessel) => schluessel !== zeile.schluessel),
      })),
    });
  };

  const speichereAuswahl = async (zutaten) => {
    setAuswahlOffen(false);
    setSpeicherfehler(false);
    if (!await vorrat.speichere(zutaten)) setSpeicherfehler(true);
  };

  const toggleChecked = ({ schluessel }) => aendere((stand) => ({
    ...stand,
    haken: stand.haken.includes(schluessel)
      ? stand.haken.filter((anderer) => anderer !== schluessel)
      : [...stand.haken, schluessel],
  }));

  const startEditing = (id, currentText) => {
    setEditingId(id);
    setEditText(currentText);
  };

  // Nach einer Änderung weiß niemand mehr, ob der Text noch zur Zutat passt: Die Zeile bleibt auf der Liste
  const mitBearbeitung = (zeilen) => zeilen.map((item) => (
    item.id === editingId && item.text !== editText ? { ...item, ...zeileOhneID(editText), rezeptFehlt: false } : item
  ));

  const saveEdit = () => {
    if (editingId === null) return;
    setListItems(mitBearbeitung);
    setEditingId(null);
  };

  const cancelEdit = () => {
    setEditingId(null);
  };

  const checkedCount = zuKaufen.filter(i => i.checked).length;
  const isBringIconImage = isBase64Image(bringButtonIcon);

  const handleBringExport = async () => {
    // Flush any open inline edit before exporting
    let currentItems = zuKaufen;
    if (editingId !== null) {
      currentItems = mitBearbeitung(zuKaufen);
      saveEdit();
    }

    setBringLoading(true);
    try {
      let sid = shareId;
      if (!sid && onEnableSharing) {
        sid = await onEnableSharing();
      }
      if (!sid) {
        zeigeHinweis(t('teilenNoetig'));
        return;
      }
      // Only export unchecked (open) items that are on the list, not what the person
      // always has at home (imVorrat). The items are already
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
      zeigeHinweis(t('fehlerBring'));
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
          <RowIconButton ref={closeButtonRef} label={t('schliessen')} onClick={onClose}>
            <CloseThinIcon />
          </RowIconButton>
        </div>

        {title && (
          <div className="shopping-list-subtitle">{title}</div>
        )}
        {wieZuletzt && (
          <p className="shopping-list-wie-zuletzt">{t('wieZuletzt', { portionen: wieZuletzt })}</p>
        )}

        <div className="shopping-list-body">
          {zuKaufen.length === 0 ? (
            <p className="shopping-list-empty">{imVorrat.length > 0 ? tVorrat('allesDa') : t('keineZutaten')}</p>
          ) : (
            <ul className="shopping-list-items">
              {zuKaufen.map((item) => (
                <li
                  key={item.id}
                  ref={item.id === zuletztGeholt ? zuletztGeholtRef : undefined}
                  className={`shopping-list-item${item.checked ? ' checked' : ''}${item.geholt ? ' shopping-list-item--geholt' : ''}`}
                >
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={() => toggleChecked(item)}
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
                  {item.geholt && (
                    <span className="shopping-list-item-grund">{tVorrat('diesmalKaufen')}</span>
                  )}
                  {item.rezeptFehlt && (
                    <span className="shopping-list-item-grund">{t('rezeptFehlt')}</span>
                  )}
                  {platz[item.id] === 'gross' && (
                    <span className="shopping-list-item-grund">{tVorrat('grosseMenge')}</span>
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

        {meldung && (
          <div className="shopping-list-meldung">
            <UndoSnackbar key={meldung.id} message={meldung.message} onUndo={() => nimmZurueck(meldung.id)} />
          </div>
        )}
        {speicherfehler && (
          <p className="shopping-list-fehler" role="alert">{tVorrat('speicherfehler')}</p>
        )}

        {zeigeVorrat && (zeigeAuswahl ? (
          <VorratAuswahl
            vorrat={vorrat.status === 'bereit' ? vorrat.zutaten : null}
            onUebernehmen={speichereAuswahl}
            onAbbrechen={() => (vorrat.status === 'ungefragt' ? speichereAuswahl([]) : setAuswahlOffen(false))}
          />
        ) : (
          <VorratFach
            status={vorrat.status}
            zeilen={imVorrat}
            leererVorrat={vorrat.zutaten.length === 0}
            onHole={hole}
            onAuswahlAendern={() => setAuswahlOffen(true)}
          />
        ))}

        {!zeigeAuswahl && <div className="shopping-list-footer">
          {checkedCount > 0 && gemerktAm !== null && !istHeute(gemerktAm) && (
            <span className="shopping-list-gemerkt">
              {t('hakenVom', { datum: formatiereDatum(gemerktAm, sprache, { day: 'numeric', month: 'long' }) })}
            </span>
          )}
          <span className="shopping-list-count">
            {t('erledigt', { erledigt: checkedCount, gesamt: zuKaufen.length })}
          </span>
          <Button
            variant="ghost"
            className="shopping-list-reset"
            onClick={() => aendere((stand) => ({ ...stand, haken: [] }))}
          >
            {t('zuruecksetzen')}
          </Button>
          {!hideBringButton && <button
            className={`shopping-list-bring-btn${isBringIconImage ? ' shopping-list-bring-btn--image' : ''}`}
            onClick={handleBringExport}
            disabled={bringLoading || zuKaufen.length === 0}
            title={t('anBring')}
          >
            {bringLoading ? '…' : (
              isBringIconImage
                ? <img src={bringButtonIcon} alt={BRING} className="bring-btn-icon-img" />
                : (bringButtonIcon || 'Bring') + ' Bring!'
            )}
          </button>}
        </div>}
      </div>
    </div>
  );
}

export default ShoppingListModal;
