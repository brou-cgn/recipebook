import React from 'react';
import { useTexte } from '../../contexts/SpracheContext';
import rezeptansichtTexte from '../../i18n/texte/rezeptansicht';
import { decodeRecipeLink } from '../../utils/recipeLinks';
import Portionswahl from './Portionswahl';

/**
 * „Zutaten für … Portionen“ und die Liste, in der Rezeptansicht wie im Kochmodus. Eine Zutat, die ein Rezept verlinkt, öffnet es.
 *
 * @param {object} props
 * @param {object} props.recipe
 * @param {Array<string|object>} props.zutaten - wie sie zu lesen sind (useRezeptText)
 * @param {object} props.portionen - aus usePortionen
 * @param {object[]} props.allRecipes
 * @param {boolean} [props.isSharedView]
 * @param {function(string, string, string|null): void} props.onVerweis - (Rezept-ID, Name, Menge davor)
 * @param {boolean} [props.klebt] - Die Kopfzeile bleibt beim Scrollen stehen (Kochmodus), der Scrollbalken beginnt darunter
 */
export default function Zutaten({ recipe, zutaten, portionen, allRecipes, isSharedView, onVerweis, klebt = false }) {
  const tAnsicht = useTexte(rezeptansichtTexte);

  const zeile = (zutat, index) => {
    const item = typeof zutat === 'string' ? { type: 'ingredient', text: zutat } : zutat;
    if (item.type === 'heading') return <li key={index} className="ingredient-heading">{item.text}</li>;

    const verweis = decodeRecipeLink(item.text);
    if (!verweis) return <li key={index}>{portionen.rechneUm(item.text)}</li>;

    const verlinktes = allRecipes.find((r) => r.id === verweis.recipeId);
    const name = verlinktes ? verlinktes.title : verweis.recipeName;
    const menge = verweis.quantityPrefix ? portionen.rechneUm(verweis.quantityPrefix) : '';
    // Freigabe-Link: Ein verlinktes Rezept, das der Link nicht mitliefert (Entwurf, fremde Liste, gelöscht), ist für den Gast eine normale
    // Zutat. Als Knopf führte es nur zum Hinweis, die Zutat neu zu verlinken – das kann er nicht
    if (isSharedView && !verlinktes) return <li key={index}>{menge ? `${menge} ${name}` : name}</li>;
    return (
      <li key={index} className="ingredient-with-link">
        {menge && <span>{menge} </span>}
        <button
          type="button"
          className="recipe-link-button"
          onClick={() => onVerweis(verweis.recipeId, name, verweis.quantityPrefix)}
          title={tAnsicht('oeffneRezept', { titel: name })}
        >
          {name}
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M7 17 17 7" />
            <path d="M9 7h8v8" />
          </svg>
        </button>
      </li>
    );
  };

  return (
    <>
      <div className="section-header" data-scrollbalken-leiste={klebt ? 'oben' : undefined}>
        <h2>{tAnsicht('zutatenFuer')}</h2>
        {Boolean(recipe.portionen) && <Portionswahl portionen={portionen} />}
      </div>
      <ul className="ingredients-list">
        {zutaten?.map(zeile) || <li>{tAnsicht('keineZutaten')}</li>}
      </ul>
    </>
  );
}
