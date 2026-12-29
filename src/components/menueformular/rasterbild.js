import { buildMenuGridImage, convertImageUrlsToBase64, selectMenuGridImages } from '../../utils/imageUtils';
import { ladeKategorieBilder } from '../../utils/rezeptBilder';
import { deleteMenuGridImage, uploadMenuGridImage } from '../../utils/storageUtils';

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

const loesche = (urls) => Promise.all(urls.filter(Boolean).map((url) => deleteMenuGridImage(url)));

async function erstelle(fotos, name) {
  const bilder = await Promise.all([buildMenuGridImage(fotos, HELL), buildMenuGridImage(fotos, DUNKEL)]);
  if (bilder.some((bild) => !bild)) throw new Error('Kein Foto ließ sich laden');
  const [hell, dunkel] = await Promise.allSettled([uploadMenuGridImage(bilder[0], name), uploadMenuGridImage(bilder[1], `dark-${name}`)]);
  if (hell.reason || dunkel.reason) {
    await loesche([hell.value, dunkel.value]);
    throw hell.reason || dunkel.reason;
  }
  return { gridImage: hell.value, gridImageDark: dunkel.value };
}

/**
 * Das Rasterbild eines Menüs, hell und dunkel, aus bis zu sechs Fotos seiner Rezepte. Neu entsteht es nur, wenn sich die Fotos geändert haben;
 * scheitert das, behält das Menü sein bisheriges.
 *
 * @param {object|null} menu
 * @param {Array<object>} sections
 * @param {Array<object>} recipes
 * @returns {Promise<{felder: {gridImage: string|null, gridImageDark: string|null}, raeumeAuf: function(boolean): Promise<*>}>} `felder` fürs Menü.
 *   Ist es gespeichert, löscht `raeumeAuf(true)` das bisherige Bild, scheiterte das Speichern, `raeumeAuf(false)` das neue
 */
export default async function baueRasterbild(menu, sections, recipes) {
  const bisher = { gridImage: menu?.gridImage || null, gridImageDark: menu?.gridImageDark || null };
  const bleibt = { felder: bisher, raeumeAuf: async () => {} };
  try {
    const urls = selectMenuGridImages(sections, recipes, await ladeKategorieBilder());
    const kennung = kennungVon(urls);
    if (Object.values(bisher).every((url) => url?.includes(`-${kennung}-`))) return bleibt;

    let neu = { gridImage: null, gridImageDark: null };
    if (urls.length > 0) {
      const fotos = await convertImageUrlsToBase64(urls);
      // Ließ sich ein Foto nicht laden, fehlt die Kennung: So entsteht das Bild beim nächsten Speichern noch einmal
      const vollstaendig = fotos.every((foto) => foto.startsWith('data:'));
      neu = await erstelle(fotos, [menu?.id ?? 'neu', ...(vollstaendig ? [kennung] : []), Date.now()].join('-'));
    }
    return { felder: neu, raeumeAuf: (gespeichert) => loesche(Object.values(gespeichert ? bisher : neu)) };
  } catch (err) {
    console.error('[MenuForm] Rasterbild nicht erneuert:', err);
    return bleibt;
  }
}
