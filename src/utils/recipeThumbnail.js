import { rezeptBilder } from './rezeptBilder';

const isRemoteUrl = (url) => url?.startsWith('https://') || url?.startsWith('http://');

/**
 * Small preview image of a recipe, chosen like the recipe card does: the default
 * image (else the first one, else the legacy `image` field, else the category
 * image, rezeptBilder.js), replaced by the stored thumbnail when both are remote
 * URLs. Empty string when there is none.
 * @param {Object} recipe
 * @param {Array} [kategorieBilder] - from useKategorieBilder
 * @returns {string}
 */
export function getRecipeThumbnail(recipe, kategorieBilder) {
  const images = rezeptBilder(recipe, kategorieBilder);
  const main = images.find((img) => img.isDefault) || images[0];
  if (!main?.url) return '';
  // Das gespeicherte Vorschaubild gehört zu einem eigenen Bild, nie zum Kategoriebild
  return !main.kategoriebild && recipe?.imageThumbnail && isRemoteUrl(recipe.imageThumbnail) && isRemoteUrl(main.url)
    ? recipe.imageThumbnail
    : main.url;
}
