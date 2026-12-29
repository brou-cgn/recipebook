import { useMemo } from 'react';
import { useRezeptTitel, useSprache, useTexte } from '../../contexts/SpracheContext';
import useFavoritenIds from '../../hooks/useFavoritenIds';
import useRezeptHinweis, { doppelteTitelIds } from '../../hooks/useRezeptHinweis';
import { titelFassungen } from '../../i18n/rezeptTitel';
import getraenkeTexte from '../../i18n/texte/getraenke';
import { mergePredefinedDrinks } from '../../utils/drinkCategories';
import { resolveDrinkDisplay } from '../../utils/drinkDisplay';
import { fuzzyFilter } from '../../utils/fuzzySearch';
import { decodeRecipeLink } from '../../utils/recipeLinks';
import { speisekategorienVon } from '../../utils/rezeptBilder';
import { MAX_TREFFER } from './Suche';

const istDrink = (rezept) => speisekategorienVon(rezept).some((kategorie) => kategorie.trim().toLowerCase() === 'drinks');

/**
 * Rezepte und Getränke, die in ein Menü können: wie sie heißen und was die Suche in einem Abschnitt findet.
 *
 * @param {object} props
 * @param {Array<object>} props.recipes
 * @param {Array<object>} props.customDrinks - Getränke aller Mitglieder
 * @param {object} [props.currentUser]
 * @param {Array<object>} props.allUsers
 */
export default function useAuswahl({ recipes, customDrinks, currentUser, allUsers }) {
  const tGetraenke = useTexte(getraenkeTexte);
  const zeigeTitel = useRezeptTitel();
  const { inhalteUebersetzen } = useSprache();
  // Gleichnamige Rezepte unterscheidbar machen („Version 2 · von Anna“, gezählt wie in der Rezeptansicht)
  const rezeptHinweis = useRezeptHinweis(recipes, allUsers);
  const userId = currentUser?.id;
  const { ids: favoriten } = useFavoritenIds(userId);
  const getraenke = useMemo(() => mergePredefinedDrinks(customDrinks, userId), [customDrinks, userId]);

  const mitTitel = (rezept, optionen) => ({
    key: `recipe:${rezept.id}`,
    art: 'recipe',
    id: rezept.id,
    rezept,
    name: zeigeTitel(rezept) || rezept.id,
    hinweis: rezeptHinweis(rezept, optionen),
    hinweisMitAutor: rezeptHinweis(rezept, { autorImmer: true }), // für die Vorschau
    favorit: favoriten.includes(rezept.id),
  });
  const mitNamen = (getraenk) => ({
    ...getraenk,
    name: resolveDrinkDisplay(getraenke.find(({ id }) => id === getraenk.id) || getraenk.id, recipes, tGetraenke).displayName || getraenk.id,
  });

  return {
    /** Ein Eintrag aus `eintraegeVon` mit Name, Hinweis und Stern */
    beschreibe: (eintrag) => (eintrag.rezept ? mitTitel(eintrag.rezept) : mitNamen(eintrag)),

    /**
     * Rezepte für einen Abschnitt; mit `drinks` die der Speisekategorie „Drinks“ und Getränke. Gefunden wird, was auf dem Bildschirm steht, und
     * das Original dahinter.
     * @param {string} text
     * @param {object} optionen
     * @param {Array<{id: string}>} optionen.ohne - was schon im Abschnitt steht
     * @param {boolean} optionen.drinks
     * @param {boolean} optionen.nurEigene - keine Getränke anderer Mitglieder
     */
    finde: (text, { ohne, drinks, nurEigene }) => {
      const neu = ({ id }) => !ohne.some((eintrag) => eintrag.id === id);
      const rezepte = recipes.filter((rezept) => neu(rezept) && (!drinks || istDrink(rezept)))
        .map((rezept) => ({ rezept, suchtext: titelFassungen(rezept, inhalteUebersetzen).join(' · ') }));
      // Getränke zu einem Rezept stehen schon als Rezept da
      const passende = getraenke.filter((getraenk) => drinks && neu(getraenk) && !decodeRecipeLink(getraenk.name)
        && (!nurEigene || !getraenk.ownerId || getraenk.ownerId === userId))
        .map((getraenk) => ({
          id: getraenk.id,
          suchtext: [...new Set([tGetraenke, undefined].map((t) => resolveDrinkDisplay(getraenk, recipes, t).displayName))].join(' · '),
        }));
      const treffer = fuzzyFilter([...rezepte, ...passende], text, ({ suchtext }) => suchtext).slice(0, MAX_TREFFER);
      // Gleich heißende Treffer ohne Versionsgruppe unterscheidet der Autor
      const doppelt = doppelteTitelIds(treffer.flatMap(({ rezept }) => rezept ?? []), zeigeTitel);
      return treffer.map(({ rezept, id }) => (rezept
        ? mitTitel(rezept, { autorImmer: doppelt.has(rezept.id) })
        : mitNamen({ key: `manual:${id}`, art: 'manual', id })));
    },
  };
}
