import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useListenwerte, useSprache, useTexte } from '../../contexts/SpracheContext';
import useButtonIcons from '../../hooks/useButtonIcons';
import { formatiereDatum } from '../../i18n/format';
import { istSprache } from '../../i18n/sprachen';
import rezeptansichtTexte from '../../i18n/texte/rezeptansicht';
import { getEffectiveCuisineIcon } from '../../utils/customLists';
import { isBase64Image } from '../../utils/imageUtils';
import { getParentRecipe, getRecipeVersions, getVersionNumber, isRecipeVersion, sortRecipeVersions } from '../../utils/recipeVersioning';
import { isCurrentUserAdmin } from '../../utils/userManagement';
import FollowName from '../FollowName';

// Oberes Padding des klebenden Titels (0.4rem), muss zu .recipe-sticky-title passen
const KLEBENDER_TITEL_PADDING_PX = 6.4;

/** Ist der Titel aus dem Bild gescrollt? Dann klebt er unter der Kopfzeile der App, `oben` ist deren Unterkante. */
function useKlebenderTitel(titelRef, recipeId) {
  const [stand, setStand] = useState({ klebt: false, oben: 0 });
  useEffect(() => {
    const titel = titelRef.current;
    if (!titel) return undefined;
    const miss = () => {
      const kopfzeile = document.querySelector('header.header');
      const oben = kopfzeile ? Math.max(0, kopfzeile.getBoundingClientRect().bottom) : 0;
      const lage = titel.getBoundingClientRect();
      // Ganz oben liegt der Titel immer unter dem Bild, nie hinter der Kopfzeile; ohne Layout (Breite und Höhe 0) gibt es nichts zu messen.
      // Beides zählt nie als „gescrollt“: Fiel die Messung in einen Zwischenzustand, blieb der Titel sonst unsichtbar (opacity 0), oder der
      // klebende stand schon oben auf der Seite unter der Kopfzeile
      const messbar = window.scrollY > 0 && (lage.width !== 0 || lage.height !== 0);
      // Übergang, sobald der Titel dort ankommt, wo der Text des klebenden steht (Oberkante und Padding)
      const klebt = messbar && lage.top <= oben + KLEBENDER_TITEL_PADDING_PX;
      setStand((bisher) => (bisher.klebt === klebt && bisher.oben === oben ? bisher : { klebt, oben }));
    };
    miss();
    // Auch auf den sichtbaren Ausschnitt hören: Öffnet man ein Rezept aus der Suche, ist die iOS-Tastatur beim Messen noch offen. Schließt
    // sie, ändert sich nur der sichtbare Ausschnitt, ohne scroll oder resize am Fenster; die Messung bliebe auf dem Stand mit Tastatur
    const ziele = [window, window.visualViewport].filter(Boolean);
    ziele.forEach((ziel) => {
      ziel.addEventListener('scroll', miss, { passive: true });
      ziel.addEventListener('resize', miss);
    });
    return () => ziele.forEach((ziel) => {
      ziel.removeEventListener('scroll', miss);
      ziel.removeEventListener('resize', miss);
    });
  }, [titelRef, recipeId]);
  return stand;
}

function Pfeil({ d }) {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

/** Blättert zwischen Original und Versionen: Favorit zuerst, dann eigene, dann nach Nummer */
function Versionen({ recipe, allRecipes, currentUser, istFavorit, onVersion }) {
  const tAnsicht = useTexte(rezeptansichtTexte);
  const original = getParentRecipe(allRecipes, recipe) || (isRecipeVersion(recipe) ? null : recipe);
  if (!original) return null;
  const alle = sortRecipeVersions(
    [original, ...getRecipeVersions(allRecipes, original.id)], currentUser?.id, (_, id) => istFavorit(id), allRecipes
  );
  if (alle.length < 2) return null;
  const stelle = alle.findIndex((version) => version.id === recipe.id);

  return (
    <div className="version-caption-row">
      <button
        type="button"
        className="version-arrow"
        onClick={() => stelle > 0 && onVersion(alle[stelle - 1])}
        disabled={stelle === 0}
        title={tAnsicht('vorherigeVersion')}
        aria-label={tAnsicht('vorherigeVersion')}
      >
        <Pfeil d="M15 5l-7 7 7 7" />
      </button>
      <span className="version-caption">
        {isRecipeVersion(recipe) ? tAnsicht('versionNummer', { nummer: getVersionNumber(allRecipes, recipe) }) : tAnsicht('originalAngezeigt')}
      </span>
      <button
        type="button"
        className="version-arrow"
        onClick={() => onVersion(alle[stelle + 1])}
        disabled={stelle === alle.length - 1}
        title={tAnsicht('naechsteVersion')}
        aria-label={tAnsicht('naechsteVersion')}
      >
        <Pfeil d="M9 5l7 7-7 7" />
      </button>
    </div>
  );
}

/** Kulinariktypen in einer Zeile, die mit Symbol am Ende */
function Kulinarik({ kulinarik, symbole }) {
  const tAnsicht = useTexte(rezeptansichtTexte);
  const listen = useListenwerte();
  const { isDarkMode } = useButtonIcons();
  const typen = (Array.isArray(kulinarik) ? kulinarik : [kulinarik])
    .filter(Boolean)
    .map((typ) => ({ name: listen.kulinarik(typ), symbol: getEffectiveCuisineIcon(symbole, typ, isDarkMode) }));
  if (typen.length === 0) return null;
  const sortiert = [...typen.filter(({ symbol }) => !symbol), ...typen.filter(({ symbol }) => symbol)];

  const zeige = ({ name, symbol }) => {
    if (!symbol) return name;
    return isBase64Image(symbol)
      ? <img src={symbol} alt={name} title={name} className="cuisine-badge-icon-img" />
      : <span title={name} aria-label={name}>{symbol}</span>;
  };

  return (
    <div className="recipe-cuisine-line">
      <span className="metadata-label metadata-label--hidden">{tAnsicht('kulinarik')}</span>
      <span className="metadata-value cuisine-badge">
        {/* Den Abstand macht die Stildatei: Leerzeichen am Ende eines inline-flex-Elements zeigt der Browser nicht */}
        {sortiert.map((typ, i) => (
          <span key={i} className={`cuisine-badge-item${sortiert[i + 1]?.symbol ? ' cuisine-badge-item--vor-symbol' : ''}`}>
            {zeige(typ)}
            {i < sortiert.length - 1 && (sortiert[i + 1].symbol ? ' ' : ', ')}
          </span>
        ))}
      </span>
    </div>
  );
}

/**
 * Titel, Versionen, Autor und Kulinarik über den Angaben des Rezepts.
 *
 * @param {object} props
 * @param {object} props.recipe
 * @param {object} props.text - aus useRezeptText
 * @param {string|null} props.autor - Vorname
 * @param {object[]} props.allRecipes
 * @param {object} [props.currentUser]
 * @param {function(string): boolean} props.istFavorit - für eine Rezept-ID
 * @param {object} props.kulinarikSymbole
 * @param {function(object): void} props.onVersion
 */
export default function Rezeptkopf({ recipe, text, autor, allRecipes, currentUser, istFavorit, kulinarikSymbole, onVersion }) {
  const tAnsicht = useTexte(rezeptansichtTexte);
  const { sprache } = useSprache();
  const titelRef = useRef(null);
  const { klebt, oben } = useKlebenderTitel(titelRef, recipe.id);
  const originalSprache = recipe.titelUebersetzung?.originalSprache;
  const erstelltAm = useMemo(
    () => formatiereDatum(recipe.createdAt, sprache, { day: 'numeric', month: 'numeric', year: 'numeric' }) || null,
    [recipe.createdAt, sprache]
  );

  return (
    <>
      <div className="recipe-title-row">
        <h1 className={`recipe-title${klebt ? ' recipe-title--stuck' : ''}`} ref={titelRef}>{text.titel}</h1>
      </div>
      {text.titelUebersetzt && (
        <p className="recipe-title-original">
          <span lang={istSprache(originalSprache) ? originalSprache : undefined}>
            {tAnsicht('originalTitel', { titel: recipe.title })}
          </span>
        </p>
      )}
      {/* „Automatisch übersetzt · Original anzeigen“ nur für Admins (Mehrsprachigkeit, 23.11.2026). Alle anderen sehen die Übersetzung ohne
          Hinweis und ohne Umschalter; „Original: …“ unter dem Titel bleibt. */}
      {text.uebersetzbar && isCurrentUserAdmin() && (
        <p className="recipe-translation-note">
          {text.original ? tAnsicht('originalAngezeigt') : tAnsicht('automatischUebersetzt')}
          {' · '}
          <button type="button" className="recipe-translation-toggle" onClick={text.schalteOriginal}>
            {text.original ? tAnsicht('uebersetzungAnzeigen') : tAnsicht('originalAnzeigen')}
          </button>
        </p>
      )}
      {/* Gehört zur Kopfzeile: Der Scrollbalken beginnt darunter, auch solange der klebende Titel noch ausgeblendet ist (sonst spränge die
          Spur, wenn er beim Scrollen erscheint; Scrollbalken.js) */}
      <div
        className={`recipe-sticky-title${klebt ? ' recipe-sticky-title--visible' : ''}`}
        style={{ top: oben }}
        aria-hidden="true"
        title={text.titel}
        data-scrollbalken-leiste="oben"
        data-scrollbalken-reservieren=""
      >
        <span className="recipe-sticky-title__text" data-title={text.titel} />
      </div>

      <Versionen recipe={recipe} allRecipes={allRecipes} currentUser={currentUser} istFavorit={istFavorit} onVersion={onVersion} />

      {(autor || erstelltAm) && (
        <div className="author-date-caption">
          {autor && tAnsicht('von', {
            name: <FollowName key="autor" className="author-name" userId={recipe.authorId} name={autor} />,
          })}
          {erstelltAm && (
            <span className="creation-date">
              {autor
                ? ` ${tAnsicht('erstelltAmNachAutor', { datum: erstelltAm })}`
                : tAnsicht('erstelltAm', { datum: erstelltAm })}
            </span>
          )}
        </div>
      )}

      <Kulinarik kulinarik={recipe.kulinarik} symbole={kulinarikSymbole} />
    </>
  );
}
