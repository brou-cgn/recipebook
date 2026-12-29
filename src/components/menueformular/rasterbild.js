import { buildMenuGridImage, convertImageUrlsToBase64, selectMenuGridImages } from '../../utils/imageUtils';
import { ladeKategorieBilder } from '../../utils/rezeptBilder';
import { uploadMenuGridImage } from '../../utils/storageUtils';

/** Zählt mit, wenn sich am Aussehen des Rasterbilds etwas ändert: Dann entsteht es beim nächsten Speichern eines Menüs neu */
const FASSUNG = 1;
const HELL = { width: 600, height: 300, gap: 0, quality: 0.8 };
const DUNKEL = { ...HELL, backgroundColor: '#1e1e1e', placeholderColor: '#2a2a2a' };

/** Kurze Kennung der Fotos. Sie steht im Dateinamen: Daran ist beim nächsten Speichern zu sehen, ob das Bild noch stimmt */
const kennungVon = (fotos) => {
  let zahl = FASSUNG;
  for (const zeichen of fotos.join(' ')) zahl = (zahl * 31 + zeichen.codePointAt(0)) % 4294967291;
  return zahl.toString(36);
};

async function erstelle(fotos, name) {
  const bilder = await Promise.all([buildMenuGridImage(fotos, HELL), buildMenuGridImage(fotos, DUNKEL)]);
  if (bilder.some((bild) => !bild)) throw new Error('Kein Foto ließ sich laden');
  const [gridImage, gridImageDark] = await Promise.all([uploadMenuGridImage(bilder[0], name), uploadMenuGridImage(bilder[1], `dark-${name}`)]);
  return { gridImage, gridImageDark };
}

/**
 * Das Rasterbild eines Menüs, hell und dunkel, aus bis zu sechs Fotos seiner Rezepte. Neu entsteht es nur, wenn sich die Fotos geändert haben;
 * scheitert das, behält das Menü sein bisheriges. Bilder, die kein Menü mehr zeigt, löscht nachts der Server (functions/shared/menueCollagen.js).
 *
 * @param {object|null} menu
 * @param {Array<object>} sections
 * @param {Array<object>} recipes
 * @returns {Promise<{gridImage: string|null, gridImageDark: string|null}>} Felder fürs Menü
 */
export default async function baueRasterbild(menu, sections, recipes) {
  const bisher = { gridImage: menu?.gridImage || null, gridImageDark: menu?.gridImageDark || null };
  try {
    const urls = selectMenuGridImages(sections, recipes, await ladeKategorieBilder());
    const kennung = kennungVon(urls);
    if (Object.values(bisher).every((url) => url?.includes(`-${kennung}-`))) return bisher;
    if (urls.length === 0) return { gridImage: null, gridImageDark: null };

    const fotos = await convertImageUrlsToBase64(urls);
    // Ließ sich ein Foto nicht laden, fehlt die Kennung: So entsteht das Bild beim nächsten Speichern noch einmal
    const vollstaendig = fotos.every((foto) => foto.startsWith('data:'));
    return await erstelle(fotos, [menu?.id ?? 'neu', ...(vollstaendig ? [kennung] : []), Date.now()].join('-'));
  } catch (err) {
    console.error('[MenuForm] Rasterbild nicht erneuert:', err);
    return bisher;
  }
}
