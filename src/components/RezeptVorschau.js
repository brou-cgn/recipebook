import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import './RezeptVorschau.css';
import { useRezeptTitel, useTexte } from '../contexts/SpracheContext';
import rezeptvorschauTexte from '../i18n/texte/rezeptvorschau';
import useRezeptInhalt from '../hooks/useRezeptInhalt';
import useModalScrollLock from '../hooks/useModalScrollLock';
import useFadeOutClose from '../hooks/useFadeOutClose';
import { decodeRecipeLink } from '../utils/recipeLinks';
import { rezeptHauptbildUrl } from '../utils/rezeptBilder';
import useKategorieBilder from '../hooks/useKategorieBilder';

// So viele Zutaten zeigt die Vorschau; der Rest steht als „+ n weitere Zutaten“ darunter
export const MAX_ZUTATEN = 8;

/**
 * Titelbild eines Rezepts: sein Hauptbild wie in allen Ansichten (rezeptBilder.js), ohne
 * eigenes Bild das Kategoriebild.
 */
export function vorschauBild(rezept, kategorieBilder) {
  return rezeptHauptbildUrl(rezept, kategorieBilder);
}

/**
 * Zeilen der Zutatenliste für die Vorschau: Zwischenüberschriften und Zutaten in ihrer
 * Reihenfolge, höchstens `max` Zutaten. Verlinkte Rezepte („#recipe:id:Name“) erscheinen mit
 * Menge und Namen.
 * @returns {{zeilen: Array<{art: 'ueberschrift'|'zutat', text: string}>, rest: number}}
 */
export function vorschauZutaten(zutaten, max = MAX_ZUTATEN) {
  const zeilen = [];
  let gezeigt = 0;
  let gesamt = 0;
  let offeneUeberschrift = null;
  (Array.isArray(zutaten) ? zutaten : []).forEach((eintrag) => {
    const item = typeof eintrag === 'string' ? { text: eintrag } : (eintrag || {});
    const text = typeof item.text === 'string' ? item.text.trim() : '';
    if (!text) return;
    if (item.type === 'heading') {
      // Eine Überschrift nur zeigen, wenn danach noch eine Zutat Platz hat
      offeneUeberschrift = text;
      return;
    }
    gesamt += 1;
    if (gezeigt >= max) return;
    if (offeneUeberschrift) {
      zeilen.push({ art: 'ueberschrift', text: offeneUeberschrift });
      offeneUeberschrift = null;
    }
    const link = decodeRecipeLink(text);
    const anzeige = link ? [link.quantityPrefix, link.recipeName].filter(Boolean).join(' ') : text;
    zeilen.push({ art: 'zutat', text: anzeige });
    gezeigt += 1;
  });
  return { zeilen, rest: gesamt - gezeigt };
}

function PlusSymbol() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" aria-hidden="true" focusable="false">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

/**
 * Vorschau eines Rezepts nach langem Druck auf eine Zeile einer Auswahlliste (wie das
 * Kontextmenü in iOS): Bild, Titel, Hinweis zur Version, Eckdaten und die ersten Zutaten, darunter
 * die Aktionen. Tippen daneben oder Escape schließt. Die Karte wächst aus der gedrückten Zeile
 * (`ursprung`), bei „Bewegung reduzieren“ blendet sie nur ein.
 *
 * @param {Object} props
 * @param {Object} props.rezept
 * @param {string|null} [props.hinweis] - z. B. „Version 2 · von Anna“ (useRezeptHinweis)
 * @param {DOMRect|null} [props.ursprung] - Lage der gedrückten Zeile
 * @param {Array<{id: string, label: string, onClick: Function, symbol?: React.ReactNode}>} [props.aktionen]
 *   - Einträge des Menüs unter der Karte; ohne `symbol` mit einem Plus
 * @param {Function} props.onSchliessen
 */
function RezeptVorschau({ rezept, hinweis = null, ursprung = null, aktionen = [], onSchliessen }) {
  const t = useTexte(rezeptvorschauTexte);
  const zeigeTitel = useRezeptTitel();
  const inhalt = useRezeptInhalt(rezept);
  const dialogRef = useRef(null);
  const ersteAktionRef = useRef(null);
  const [transformOrigin, setTransformOrigin] = useState(undefined);
  // Fokusring der Aktionen erst nach einer Taste: Geöffnet wird per langem Druck oder Rechtsklick,
  // da zeigt das Kontextmenü des Systems keinen Ring (siehe RezeptVorschau.css)
  const [tastatur, setTastatur] = useState(false);
  const [schliesst, schliessen] = useFadeOutClose(onSchliessen);
  useModalScrollLock(true);

  const titel = zeigeTitel(rezept);
  const kategorieBilder = useKategorieBilder(rezept);
  const bild = vorschauBild(rezept, kategorieBilder);
  const { zeilen, rest } = vorschauZutaten(inhalt ? inhalt.zutaten : rezept?.ingredients);
  const eckdaten = [
    rezept?.portionen ? t('portionen', { anzahl: Number(rezept.portionen) || rezept.portionen }) : null,
    rezept?.kochdauer ? t('minuten', { anzahl: Number(rezept.kochdauer) || rezept.kochdauer }) : null,
  ].filter(Boolean);

  // Ursprung der Skalierung: die Mitte der gedrückten Zeile, relativ zur Vorschau
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !ursprung) return;
    const box = dialog.getBoundingClientRect();
    const x = ursprung.left + ursprung.width / 2 - box.left;
    const y = ursprung.top + ursprung.height / 2 - box.top;
    if (Number.isFinite(x) && Number.isFinite(y)) setTransformOrigin(`${Math.round(x)}px ${Math.round(y)}px`);
  }, [ursprung]);

  useEffect(() => {
    // Tastatur des Handys einklappen (sie verdeckt sonst die Vorschau) und den Fokus in den Dialog holen
    const aktiv = document.activeElement;
    if (aktiv && aktiv !== document.body && typeof aktiv.blur === 'function') aktiv.blur();
    if (ersteAktionRef.current) ersteAktionRef.current.focus({ preventScroll: true });
    else if (dialogRef.current) dialogRef.current.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const beiTaste = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        schliessen();
        return;
      }
      setTastatur(true);
    };
    document.addEventListener('keydown', beiTaste);
    return () => document.removeEventListener('keydown', beiTaste);
  }, [schliessen]);

  if (!rezept) return null;

  return (
    <div
      className={`rezept-vorschau-overlay${schliesst ? ' rezept-vorschau-overlay--schliesst' : ''}`}
      onClick={schliessen}
      data-testid="rezept-vorschau-overlay"
    >
      <div
        ref={dialogRef}
        className={`rezept-vorschau${tastatur ? ' rezept-vorschau--tastatur' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={t('vorschauVon', { titel })}
        tabIndex={-1}
        style={transformOrigin ? { transformOrigin } : undefined}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="rezept-vorschau-karte">
          {bild && (
            <img className="rezept-vorschau-bild" src={bild} alt="" draggable="false" />
          )}
          <div className="rezept-vorschau-inhalt">
            <h3 className="rezept-vorschau-titel">{titel}</h3>
            {hinweis && <p className="rezept-vorschau-hinweis">{hinweis}</p>}
            {eckdaten.length > 0 && <p className="rezept-vorschau-eckdaten">{eckdaten.join(' · ')}</p>}
            <h4 className="rezept-vorschau-abschnitt">{t('zutaten')}</h4>
            {zeilen.length > 0 ? (
              <ul className="rezept-vorschau-zutaten">
                {zeilen.map((zeile, index) => (
                  <li
                    // Reihenfolge ist fest, Texte können sich wiederholen
                    key={`${index}-${zeile.text}`}
                    className={zeile.art === 'ueberschrift' ? 'rezept-vorschau-zwischenueberschrift' : 'rezept-vorschau-zutat'}
                  >
                    {zeile.text}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rezept-vorschau-leer">{t('keineZutaten')}</p>
            )}
            {rest > 0 && <p className="rezept-vorschau-mehr">{t('weitereZutaten', { anzahl: rest })}</p>}
          </div>
        </div>

        {aktionen.length > 0 && (
          <div className="rezept-vorschau-context-menu" role="menu">
            {aktionen.map((aktion, index) => (
              <button
                key={aktion.id}
                ref={index === 0 ? ersteAktionRef : undefined}
                type="button"
                role="menuitem"
                className="rezept-vorschau-aktion"
                onClick={() => {
                  aktion.onClick();
                  schliessen();
                }}
              >
                <span className="rezept-vorschau-aktion-text">{aktion.label}</span>
                {aktion.symbol || <PlusSymbol />}
              </button>
            ))}
          </div>
        )}

        <button type="button" className="rezept-vorschau-schliessen" onClick={schliessen}>
          {t('vorschauSchliessen')}
        </button>
      </div>
    </div>
  );
}

export default RezeptVorschau;
