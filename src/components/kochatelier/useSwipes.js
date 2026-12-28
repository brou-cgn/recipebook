import { useEffect, useMemo, useState } from 'react';
import { computeCalculatedRecipeSwipeFlag, getListSwipeState, setRecipeSwipeFlag } from '../../utils/recipeSwipeFlags';
import { listenMitglieder } from '../../utils/listenRezepte';

const LEER = { eigene: {}, stimmen: {}, eintraege: {}, wischAmZiel: null };
const EIN_TAG_MS = 24 * 60 * 60 * 1000;

const ohneRezept = (werte = {}, recipeId) => {
  const { [recipeId]: _alt, ...andere } = werte;
  return andere;
};

/** Mitglied → Rezept → Wert: was zu einem Rezept steht, durch frisch Gelesenes ersetzen, alles andere bleibt */
export const ersetzeRezept = (jeMitglied, frisch, recipeId) => Object.fromEntries(
  [...new Set([...Object.keys(jeMitglied), ...Object.keys(frisch)])]
    .map((uid) => [uid, { ...ohneRezept(jeMitglied[uid], recipeId), ...frisch[uid] }])
);

/** Wert eines Rezepts bei allen Mitgliedern ändern, die dazu einen haben */
const beiAllen = (jeMitglied, recipeId, aendere) => Object.fromEntries(Object.entries(jeMitglied).map(([uid, werte]) => (
  [uid, werte?.[recipeId] === undefined ? werte : { ...werte, [recipeId]: aendere(werte[recipeId]) }]
)));

/** Die eigene Stimme, bevor der Server sie bestätigt: So stimmen Stapel und Kandidaten sofort */
function mitEigenerStimme(stand, { recipeId, flag, userId, mitglieder, schwellen }) {
  const stimmen = { ...stand.stimmen, [userId]: { ...stand.stimmen[userId], [recipeId]: flag } };
  const ergebnis = computeCalculatedRecipeSwipeFlag(mitglieder, stimmen, recipeId, schwellen);
  let { eintraege } = stand;
  if (ergebnis) {
    // Ablauf vorläufig, den richtigen bringt das Nachlesen
    const vorlaeufig = { flag: ergebnis, expiresAtMillis: Date.now() + EIN_TAG_MS, isExpired: false };
    eintraege = beiAllen(eintraege, recipeId, (eintrag) => ({ ...eintrag, ...vorlaeufig }));
    eintraege[userId] = { ...eintraege[userId], [recipeId]: { ...vorlaeufig, explicitFlag: flag } };
  }
  const eigene = { ...stand.eigene, [recipeId]: { flag, expiresAt: null, expiresAtMillis: null, isExpired: false } };
  return { ...stand, eigene, stimmen, eintraege };
}

/**
 * Swipes der offenen Liste: die eigenen, die aller Mitglieder und was sich daraus ergibt. Sie gehören zu dieser Liste und ihren
 * Mitgliedern; nach einem Wechsel gelten sie sofort nicht mehr, auch wenn eine späte Antwort noch eintrifft.
 *
 * `eigene`, `stimmen` und `eintraege` sind aufgebaut wie `own`, `flags` und `docs` aus getListSwipeState. `wischAmZiel` sagt, ob beim
 * letzten Swipe hier der Grenzwert für Kandidaten schon erreicht war (null: noch keiner).
 *
 * @param {object|null} liste
 * @param {object} [currentUser]
 */
export default function useSwipes(liste, currentUser) {
  const listId = liste?.id;
  const userId = currentUser?.id;
  const uids = listenMitglieder(liste).join(',');
  const mitglieder = useMemo(() => (uids ? uids.split(',') : []), [uids]);
  const schluessel = [userId, listId, uids].join('|');
  const [stand, setStand] = useState({ schluessel: null, ...LEER });

  useEffect(() => {
    if (!listId || !userId) return undefined;
    let aktuell = true;
    getListSwipeState(listId, mitglieder, userId).then((gelesen) => {
      if (!aktuell) return;
      const { own, flags, docs } = gelesen ?? { own: {}, flags: {}, docs: {} };
      setStand({ schluessel, eigene: own, stimmen: flags, eintraege: docs, wischAmZiel: null });
    });
    return () => { aktuell = false; };
  }, [listId, userId, mitglieder, schluessel]);

  const geladen = stand.schluessel === schluessel;
  const { eigene, stimmen, eintraege, wischAmZiel } = geladen ? stand : LEER;
  const aendere = (neu) => setStand((alt) => (alt.schluessel === schluessel ? neu(alt) : alt));

  /** Was gerade gespeichert wurde, mit dem Stand auf dem Server abgleichen */
  const liesNach = async (recipeId) => {
    const frisch = await getListSwipeState(listId, mitglieder, userId, recipeId);
    if (!frisch) return;
    aendere((alt) => ({
      ...alt,
      eigene: { ...ohneRezept(alt.eigene, recipeId), ...frisch.own },
      stimmen: ersetzeRezept(alt.stimmen, frisch.flags, recipeId),
      eintraege: ersetzeRezept(alt.eintraege, frisch.docs, recipeId),
    }));
  };

  return {
    geladen: geladen || !listId || !userId,
    mitglieder,
    eigene,
    stimmen,
    eintraege,
    wischAmZiel,
    liesNach,

    /**
     * Eigener Swipe: gilt sofort, wird gespeichert und danach abgeglichen. Ging das Speichern schief, liegt die Karte dann wieder da.
     * @returns {Promise<boolean>} ob es geklappt hat
     */
    stimmeAb: async (recipe, flag, { schwellen, amZiel }) => {
      if (!userId) return false;
      aendere((alt) => ({ ...mitEigenerStimme(alt, { recipeId: recipe.id, flag, userId, mitglieder, schwellen }), wischAmZiel: amZiel }));
      const gespeichert = await setRecipeSwipeFlag(userId, listId, recipe.id, flag, {
        userName: [currentUser.vorname, currentUser.nachname].filter(Boolean).join(' ').trim(),
        recipeTitle: recipe.title || '',
        memberIds: mitglieder,
        thresholds: schwellen,
      });
      await liesNach(recipe.id);
      return gespeichert !== false;
    },

    /** Kachelmenü: dieselbe Stimme bei allen, die abgestimmt haben. Hier nur auf dem Bildschirm, gespeichert wird in kachelMenue.js */
    zeigeFuerAlle: (recipeId, flag) => aendere((alt) => ({
      ...alt,
      eigene: { ...alt.eigene, [recipeId]: { ...alt.eigene[recipeId], flag } },
      stimmen: beiAllen(alt.stimmen, recipeId, () => flag),
      eintraege: beiAllen(alt.eintraege, recipeId, (eintrag) => ({ ...eintrag, flag, explicitFlag: flag })),
    })),
  };
}
