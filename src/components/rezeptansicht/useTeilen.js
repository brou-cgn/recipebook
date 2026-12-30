import { useEffect, useRef, useState } from 'react';
import { useTexte } from '../../contexts/SpracheContext';
import rezeptansichtTexte from '../../i18n/texte/rezeptansicht';
import { zeigeHinweis } from '../../utils/hinweis';
import { enableRecipeSharing } from '../../utils/recipeFirestore';

const KOPIERT_MS = 2000;

function freigabeLink(shareId) {
  const projekt = process.env.REACT_APP_FIREBASE_PROJECT_ID;
  return projekt ? `https://${projekt}.web.app/share/${shareId}` : `${window.location.href.split('#')[0]}#share/${shareId}`;
}

async function kopiere(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // Ältere Browser ohne Clipboard-API
    const feld = document.createElement('input');
    feld.value = text;
    document.body.appendChild(feld);
    feld.select();
    document.execCommand('copy');
    document.body.removeChild(feld);
  }
}

/**
 * Freigabe-Link eines Rezepts: anlegen und weitergeben, auf dem Handy über das Teilen-Menü des Geräts, sonst kopiert.
 *
 * @param {object} stand - aus useRezeptStand
 */
export default function useTeilen({ recipe, aendere }) {
  const tAnsicht = useTexte(rezeptansichtTexte);
  const [legtAn, setLegtAn] = useState(false);
  const [kopiert, setKopiert] = useState(false);
  const pause = useRef(null);
  useEffect(() => () => clearTimeout(pause.current), []);

  const gibFrei = async () => {
    const shareId = await enableRecipeSharing(recipe.id);
    aendere(recipe.id, { shareId });
    return shareId;
  };

  return {
    legtAn,
    /** Steht der Link seit eben in der Zwischenablage? */
    kopiert,
    /** Legt den Link an und liefert seine shareId; wirft, wenn es nicht geht */
    gibFrei,

    teile: async () => {
      setLegtAn(true);
      try {
        await gibFrei();
      } catch (error) {
        console.error('Error enabling recipe sharing:', error);
        zeigeHinweis(tAnsicht('fehlerTeilen'), { art: 'fehler' });
      }
      setLegtAn(false);
    },

    gibLinkWeiter: async () => {
      const url = freigabeLink(recipe.shareId);
      if (navigator.share) {
        try {
          await navigator.share({ url, title: recipe.title });
          return;
        } catch (error) {
          if (error.name === 'AbortError') return;
          // Das Teilen-Menü geht hier nicht auf: kopieren
        }
      }
      await kopiere(url);
      setKopiert(true);
      clearTimeout(pause.current);
      pause.current = setTimeout(() => setKopiert(false), KOPIERT_MS);
    },
  };
}
