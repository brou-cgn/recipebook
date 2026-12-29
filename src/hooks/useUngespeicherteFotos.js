import { useCallback, useEffect, useRef, useState } from 'react';
import { deleteRecipeImage } from '../utils/storageUtils';

/**
 * Merkt sich Fotos, die in einem Formular hochgeladen, aber noch nicht gespeichert wurden, und löscht sie, wenn sie
 * dort wieder entfernt werden. Schließt sich das Formular, gehören die Fotos darin zu seinen Eingaben und bleiben, solange
 * die sich zurückholen lassen. Danach löscht sie `raeumeAuf` (src/app/useUngespeicherteEingaben.js).
 *
 * Gespeicherte Fotos löscht die App nie: Bricht jemand das Bearbeiten ab, fehlte sonst das Bild, und eine andere
 * Version des Rezepts kann es noch zeigen. Das erledigt der Server (functions/shared/rezeptFotos.js).
 * @param {Array<{url: string, thumbnailUrl: string|null}>} bilder - im Formular
 * @param {Array<{url: string}>} gespeichert - im Rezept. Hat das Formular beim Öffnen schon mehr, sind das zurückgeholte Eingaben
 * @returns {{merke: Function, verwerfe: Function, uebergib: Function, raeumeAuf: Function}}
 *   merke(url, thumbnailUrl): Foto wurde gerade hochgeladen
 *   verwerfe(url): Foto wurde entfernt; wirkt nur auf gemerkte
 *   uebergib(): das Rezept wird gespeichert, ab jetzt gehören die Fotos ihm
 *   raeumeAuf(): die Eingaben sind verworfen, die gemerkten Fotos gehen mit; auch, wenn das Formular schon zu ist
 */
export function useUngespeicherteFotos(bilder, gespeichert) {
  const [fotos] = useState(() => new Map(
    bilder.filter(({ url }) => !gespeichert.some((bild) => bild.url === url)).map(({ url, thumbnailUrl }) => [url, thumbnailUrl])
  ));
  const offen = useRef(true);
  const imFormular = useRef(bilder);
  useEffect(() => { imFormular.current = bilder; });

  const verwerfe = useCallback((url) => {
    if (!fotos.has(url)) return;
    const adressen = [url, fotos.get(url)].filter(Boolean);
    fotos.delete(url);
    adressen.forEach((adresse) => deleteRecipeImage(adresse));
  }, [fotos]);

  const merke = useCallback((url, thumbnailUrl) => {
    fotos.set(url, thumbnailUrl);
    // Das Hochladen lief noch, als das Formular schon weg war
    if (!offen.current) verwerfe(url);
  }, [fotos, verwerfe]);

  const uebergib = useCallback(() => fotos.clear(), [fotos]);
  const raeumeAuf = useCallback(() => [...fotos.keys()].forEach(verwerfe), [fotos, verwerfe]);

  useEffect(() => {
    offen.current = true;
    return () => {
      offen.current = false;
      // Hochgeladen, aber noch nicht im Formular: Die übrigen aus derselben Auswahl laden noch
      [...fotos.keys()].filter((url) => !imFormular.current.some((bild) => bild.url === url)).forEach(verwerfe);
    };
  }, [fotos, verwerfe]);

  return { merke, verwerfe, uebergib, raeumeAuf };
}
