import React from 'react';
import { useTexte } from '../../contexts/SpracheContext';
import useButtonIcons from '../../hooks/useButtonIcons';
import rezeptansichtTexte from '../../i18n/texte/rezeptansicht';
import Button from '../Button';
import FollowButton from '../FollowButton';
import KnopfSymbol from '../icons/KnopfSymbol';
import StarIcon from '../icons/StarIcon';
import RecipeRating from '../RecipeRating';

/** Am eigenen Rezept, das nicht alle sehen. Wer es veröffentlichen darf, tut das mit einem Tipp darauf. */
function PrivatZeichen({ rechte, befehle }) {
  const tAnsicht = useTexte(rezeptansichtTexte);
  const { icon } = useButtonIcons();
  const symbol = <KnopfSymbol icon={icon('privateButton')} alt={tAnsicht('privat')} className="button-icon-image" draggable="false" />;
  if (!rechte.veroeffentlichen) {
    return (
      <div className="private-badge-button" title={tAnsicht('unveroeffentlicht')} aria-label={tAnsicht('unveroeffentlicht')}>
        {symbol}
      </div>
    );
  }
  return (
    <button
      type="button"
      className="private-badge-button"
      onClick={befehle.veroeffentliche}
      disabled={befehle.veroeffentlicht}
      title={tAnsicht('rezeptVeroeffentlichen')}
      aria-label={tAnsicht('rezeptVeroeffentlichen')}
      data-einfuehrung="rezept-veroeffentlichen"
    >
      {symbol}
    </button>
  );
}

function FavoritKnopf({ istFavorit, onClick }) {
  const tAnsicht = useTexte(rezeptansichtTexte);
  const { icon } = useButtonIcons();
  const beschriftung = istFavorit ? tAnsicht('favoritEntfernen') : tAnsicht('favoritHinzufuegen');
  return (
    <button
      type="button"
      className={`favorite-button ${istFavorit ? 'favorite-button--active' : ''}`}
      onClick={onClick}
      title={beschriftung}
      aria-label={beschriftung}
      aria-pressed={istFavorit}
      data-einfuehrung="rezept-favorit"
    >
      <KnopfSymbol
        icon={istFavorit ? icon('menuFavoritesButtonActive') || <StarIcon /> : icon('menuFavoritesButton')}
        alt={istFavorit ? tAnsicht('favoritAktiv') : tAnsicht('favorit')}
        className="button-icon-image"
        draggable="false"
      />
    </button>
  );
}

/**
 * Knöpfe unter dem Rezeptbild, auf allen Breiten: Favorit, Einkaufsliste, Kochdatum, Drucken, Folgen, Bewerten, Teilen.
 *
 * `data-einfuehrung` sind die Stellen der Einführung (components/einfuehrung/rezeptansicht.js). Die Zeile selbst trägt es erst, wenn
 * die Favoriten gelesen sind: Vorher stünde ein Favorit noch als keiner da, und die Einführung zeigte den falschen Schritt.
 *
 * @param {object} props
 * @param {object} props.recipe
 * @param {string|null} props.autor - Vorname
 * @param {object} [props.currentUser]
 * @param {object} props.rechte - aus rechteAm
 * @param {object} props.befehle - aus useBefehle
 * @param {object} props.teilen - aus useTeilen
 * @param {boolean} props.mitFavorit - in der geteilten Ansicht gibt es keinen
 * @param {function(): void} props.onEinkaufsliste
 * @param {function(): void} props.onKochdatum
 * @param {function(): void} props.onDrucken
 * @param {function(): void} props.onBewertung
 */
export default function Aktionszeile({
  recipe, autor, currentUser, rechte, befehle, teilen, mitFavorit, onEinkaufsliste, onKochdatum, onDrucken, onBewertung,
}) {
  const tAnsicht = useTexte(rezeptansichtTexte);
  const { icon, geladen } = useButtonIcons();

  return (
    <div
      className="mobile-action-buttons"
      style={{ visibility: geladen ? 'visible' : 'hidden' }}
      data-einfuehrung={befehle.favoritenGelesen ? 'rezept-aktionen' : undefined}
    >
      {(recipe.isPrivate || !rechte.oeffentlich) && currentUser?.id === recipe.authorId && (
        <PrivatZeichen rechte={rechte} befehle={befehle} />
      )}
      {mitFavorit && <FavoritKnopf istFavorit={befehle.istFavorit(recipe.id)} onClick={befehle.schalteFavorit} />}
      <button
        type="button"
        className="shopping-list-trigger-button"
        onClick={onEinkaufsliste}
        title={tAnsicht('einkaufslisteAnzeigen')}
        aria-label={tAnsicht('einkaufslisteOeffnen')}
        data-einfuehrung="rezept-einkaufsliste"
      >
        <KnopfSymbol icon={icon('shoppingList')} alt={tAnsicht('einkaufsliste')} className="shopping-list-icon-img" />
      </button>
      {currentUser && !currentUser.isGuest && (
        <button
          type="button"
          className="cook-date-button"
          onClick={onKochdatum}
          title={tAnsicht('kochdatumErfassen')}
          aria-label={tAnsicht('kochdatumErfassen')}
          data-einfuehrung="rezept-kochtagebuch"
        >
          <KnopfSymbol icon={icon('cookDate')} alt={tAnsicht('kochdatum')} className="cook-date-icon-img" />
        </button>
      )}
      {currentUser?.printRecipe !== false && (
        <button
          type="button"
          className="cook-date-button print-recipe-button"
          onClick={onDrucken}
          title={tAnsicht('rezeptDrucken')}
          aria-label={tAnsicht('rezeptDrucken')}
        >
          <KnopfSymbol icon={icon('printRecipe')} alt={tAnsicht('drucken')} className="cook-date-icon-img" />
        </button>
      )}
      <FollowButton userId={recipe.authorId} name={autor} icon={icon('followButton')} />
      <RecipeRating
        recipeId={recipe.id}
        ratingAvg={recipe.ratingAvg}
        ratingCount={recipe.ratingCount}
        currentUser={currentUser}
        onOpenModal={onBewertung}
      />
      {rechte.oeffentlich && rechte.freigeben && !recipe.shareId && (
        <Button onClick={teilen.teile} loading={teilen.legtAn} title={tAnsicht('rezeptTeilen')} data-einfuehrung="rezept-teilen">
          {teilen.legtAn ? tAnsicht('teilenLaeuft') : tAnsicht('teilen')}
        </Button>
      )}
      {recipe.shareId && (
        <button
          type="button"
          className="share-copy-url-button"
          onClick={teilen.gibLinkWeiter}
          title={tAnsicht('linkKopierenTitel')}
          data-einfuehrung="rezept-teilen"
        >
          {teilen.kopiert ? '✓' : <KnopfSymbol icon={icon('copyLink')} alt={tAnsicht('linkKopieren')} className="copy-link-icon-img" />}
        </button>
      )}
    </div>
  );
}
