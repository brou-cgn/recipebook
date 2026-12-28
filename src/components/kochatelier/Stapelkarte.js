import React from 'react';
import FuerDichAttributionText from '../FuerDichAttributionText';
import TagesmenuKartenInhalt from '../TagesmenuKartenInhalt';
import { useListenwerte, useRezeptTitel, useTexte } from '../../contexts/SpracheContext';
import tagesmenuTexte from '../../i18n/texte/tagesmenu';

const kulinarikVon = ({ kulinarik }) => [...new Set([kulinarik].flat())].filter((wert) => typeof wert === 'string' && wert.trim() !== '');

/**
 * Was auf einer Karte im Stapel steht: Bild, Titel, Autor, Kulinarik, Zutaten und Schritte.
 *
 * @param {object} props.recipe
 * @param {Array<object>} props.recipes - alle, für die Titel verlinkter Rezepte
 * @param {string|undefined} props.bild - URL
 * @param {object} props.anzeige - siehe Tagesmenu.js
 */
export default function Stapelkarte({ recipe, recipes, bild, anzeige }) {
  const t = useTexte(tagesmenuTexte);
  const titel = useRezeptTitel()(recipe);
  const listenwert = useListenwerte();
  const autor = anzeige.autorName(recipe.authorId);
  const gefolgte = anzeige.gefolgteHinter(recipe.id);
  const kulinarik = kulinarikVon(recipe);

  return (
    <>
      <div className={`tagesmenu-card-image${bild ? '' : ' tagesmenu-card-no-image'}`}>
        {bild ? <img src={bild} alt={titel} /> : <span></span>}
      </div>
      <div className="tagesmenu-card-info">
        <h2 className="tagesmenu-card-title">{titel}</h2>
        {autor && <p className="tagesmenu-card-author">{autor}</p>}
        {gefolgte && (
          <p className="tagesmenu-card-followed">
            <FuerDichAttributionText entries={gefolgte} nameOf={anzeige.autorName} />
          </p>
        )}
        {kulinarik.length > 0 && (
          <div className="tagesmenu-card-kulinarik">
            {kulinarik.map((wert) => <span key={wert} className="tagesmenu-kulinarik-tag">{listenwert.kulinarik(wert)}</span>)}
          </div>
        )}
        <TagesmenuKartenInhalt recipe={recipe} recipes={recipes} t={t} />
      </div>
    </>
  );
}
