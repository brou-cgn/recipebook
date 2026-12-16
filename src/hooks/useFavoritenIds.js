import { useEffect, useState } from 'react';
import { getCachedUserFavorites, getUserFavorites } from '../utils/userFavorites';

const KEINE_FAVORITEN = [];

const gleicheListe = (a, b) => a.length === b.length && a.every((id, i) => id === b[i]);

function anfangsStand(userId) {
  const gemerkt = getCachedUserFavorites(userId);
  return gemerkt ? { userId, ids: gemerkt, geladen: true } : { userId, ids: KEINE_FAVORITEN, geladen: false };
}

/**
 * Favoriten-IDs des Nutzers. Beim ersten Render schon da, wenn sie in dieser Sitzung gelesen wurden
 * (getCachedUserFavorites); gelesen wird trotzdem jedes Mal, aber neu gesetzt nur bei einer Änderung. So sortiert
 * die Startseite ab dem zweiten Besuch sofort richtig und nicht erst nach dem Lesen um (Tech-Check P32).
 *
 * @param {string|undefined} userId
 * @returns {{ ids: Array<string>, geladen: boolean }}
 */
export default function useFavoritenIds(userId) {
  const [stand, setStand] = useState(() => anfangsStand(userId));

  useEffect(() => {
    if (!userId) return undefined;
    let aktiv = true;
    const setzen = (ids) => setStand((alt) => (
      alt.userId === userId && alt.geladen && gleicheListe(alt.ids, ids) ? alt : { userId, ids, geladen: true }
    ));
    const gemerkt = getCachedUserFavorites(userId);
    if (gemerkt) setzen(gemerkt);
    getUserFavorites(userId)
      .then((ids) => { if (aktiv) setzen(Array.isArray(ids) ? ids : []); })
      .catch(() => { if (aktiv) setzen(gemerkt || []); });
    return () => { aktiv = false; };
  }, [userId]);

  if (!userId) return { ids: KEINE_FAVORITEN, geladen: true };
  if (stand.userId !== userId) return anfangsStand(userId);
  return stand;
}
