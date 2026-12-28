import { useEffect, useState } from 'react';
import { beobachteProfilfoto } from '../utils/profilfotoFirestore';

// Zuletzt gesehenes Foto je Mitglied, damit beim nächsten Öffnen einer Ansicht nicht erst die Initialen aufblitzen
const zuletzt = new Map();

/**
 * Profilfoto eines Mitglieds, immer aktuell.
 * @param {string|undefined} userId - ohne (etwa bei Gästen, die Profilfotos nicht lesen dürfen) wird nichts geladen
 * @returns {string|null} Data-URL oder null, wenn es keines gibt
 */
export default function useProfilfoto(userId) {
  const [stand, setStand] = useState({ userId: null, bild: null });

  useEffect(() => {
    if (!userId) return undefined;
    return beobachteProfilfoto(userId, (bild) => {
      zuletzt.set(userId, bild);
      setStand({ userId, bild });
    });
  }, [userId]);

  if (!userId) return null;
  return stand.userId === userId ? stand.bild : zuletzt.get(userId) || null;
}
