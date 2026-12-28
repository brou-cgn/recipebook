import { useCallback, useEffect, useRef } from 'react';
import { deleteRecipeImage } from '../utils/storageUtils';

/**
 * Merkt sich Fotos, die in einem Formular hochgeladen, aber noch nicht gespeichert wurden, und löscht sie, wenn sie
 * dort wieder entfernt werden oder das Formular ohne Speichern verschwindet (Abbrechen, andere Seite).
 *
 * Gespeicherte Fotos löscht die App nie: Bricht jemand das Bearbeiten ab, fehlte sonst das Bild, und eine andere
 * Version des Rezepts kann es noch zeigen. Das erledigt der Server (functions/shared/rezeptFotos.js).
 * @returns {{merke: Function, verwerfe: Function, uebergib: Function}}
 *   merke(url, thumbnailUrl): Foto wurde gerade hochgeladen
 *   verwerfe(url): Foto wurde entfernt; wirkt nur auf gemerkte
 *   uebergib(): das Rezept wird gespeichert, ab jetzt gehören die Fotos ihm
 */
export function useUngespeicherteFotos() {
  const fotos = useRef(new Map());
  const offen = useRef(true);

  const verwerfe = useCallback((url) => {
    if (!fotos.current.has(url)) return;
    const adressen = [url, fotos.current.get(url)].filter(Boolean);
    fotos.current.delete(url);
    adressen.forEach((adresse) => deleteRecipeImage(adresse));
  }, []);

  const merke = useCallback((url, thumbnailUrl) => {
    fotos.current.set(url, thumbnailUrl);
    // Das Hochladen lief noch, als das Formular schon weg war
    if (!offen.current) verwerfe(url);
  }, [verwerfe]);

  const uebergib = useCallback(() => fotos.current.clear(), []);

  useEffect(() => {
    offen.current = true;
    const gemerkt = fotos.current;
    return () => {
      offen.current = false;
      [...gemerkt.keys()].forEach(verwerfe);
    };
  }, [verwerfe]);

  return { merke, verwerfe, uebergib };
}
