import { useEffect, useSyncExternalStore } from 'react';
import {
  abonniereKategorieBilder,
  bekannteKategorieBilder,
  hatEigenesBild,
  kategorieBilderGeladen,
  ladeKategorieBilder,
} from '../utils/rezeptBilder';

/**
 * Kategoriebilder für die Anzeige von Rezepten (rezeptBilder.js). Lädt sie erst, wenn
 * eines der übergebenen Rezepte kein eigenes Bild hat, höchstens einmal je Anmeldung,
 * und zeichnet neu, sobald sie da sind.
 *
 * @param {Object|Array<Object>} [rezepte] - die angezeigten Rezepte; ohne Angabe nur
 *   abonnieren, nicht laden
 * @returns {Array} Kategoriebilder für rezeptBilder(rezept, kategorieBilder)
 */
export default function useKategorieBilder(rezepte) {
  const liste = Array.isArray(rezepte) ? rezepte : [rezepte];
  const benoetigt = liste.some((rezept) => rezept && !hatEigenesBild(rezept));
  const kategorieBilder = useSyncExternalStore(abonniereKategorieBilder, bekannteKategorieBilder);
  const geladen = useSyncExternalStore(abonniereKategorieBilder, kategorieBilderGeladen);

  useEffect(() => {
    if (benoetigt && !geladen) ladeKategorieBilder();
  }, [benoetigt, geladen]);

  return kategorieBilder;
}
