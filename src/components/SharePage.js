import React, { useState, useEffect } from 'react';
import './SharePage.css';
import { getRecipeByShareId, getSharedLinkedRecipes } from '../utils/recipeFirestore';
import { decodeRecipeLink } from '../utils/recipeLinks';
import RecipeDetail from './RecipeDetail';
import { useTexte } from '../contexts/SpracheContext';
import rezeptansichtTexte from '../i18n/texte/rezeptansicht';

// Hat das Rezept in den Zutaten verlinkte Rezepte (#recipe:…)?
const hatVerlinkteRezepte = (recipe) => (recipe?.ingredients || []).some(
  (zutat) => decodeRecipeLink(typeof zutat === 'string' ? zutat : zutat?.text) !== null
);

function SharePage({ shareId, currentUser, onClose }) {
  const [recipe, setRecipe] = useState(null);
  // Verlinkte Rezepte, die der Link mit freigibt: Die Rezeptansicht öffnet eine
  // Verlinkung nur, wenn sie das Rezept in allRecipes findet.
  const [linkedRecipes, setLinkedRecipes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  // Ohne Anmeldung gilt die Sprache des Browsers (Mehrsprachigkeit PR 6o)
  const t = useTexte(rezeptansichtTexte);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      // Beide Abrufe gleichzeitig starten; auf die verlinkten Rezepte wartet die
      // Seite nur, wenn das Rezept welche hat. So kommt ein Rezept ohne
      // Verlinkung nicht später, und keine Verlinkung ist anfangs ein toter Knopf.
      const verlinkteLaden = getSharedLinkedRecipes(shareId);
      const found = await getRecipeByShareId(shareId);
      const linked = found && hatVerlinkteRezepte(found) ? await verlinkteLaden : [];
      if (cancelled) return;
      if (found) {
        setRecipe(found);
        setLinkedRecipes(linked);
      } else {
        setNotFound(true);
      }
      setLoading(false);
    };
    load();
    return () => { cancelled = true; };
  }, [shareId]);

  if (loading) {
    return (
      <div className="share-page-loading">
        {t('freigabeLaedt')}
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="share-page-not-found">
        <h2>{t('freigabeNichtGefunden')}</h2>
        <p>{t('freigabeLinkUngueltig')}</p>
      </div>
    );
  }

  return (
    <RecipeDetail
      recipe={recipe}
      onBack={onClose || (() => { window.location.hash = ''; })}
      currentUser={currentUser}
      allRecipes={linkedRecipes}
      allUsers={[]}
      isSharedView={true}
    />
  );
}

export default SharePage;
