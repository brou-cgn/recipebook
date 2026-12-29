import { isStorageUrl } from './storageUtils';

// Mock Firebase modules
jest.mock('../firebaseStorage', () => ({
  storage: {}
}));

jest.mock('firebase/storage', () => ({
  ref: jest.fn(),
  uploadBytes: jest.fn(),
  getDownloadURL: jest.fn(),
  deleteObject: jest.fn()
}));

const mockGenerateThumbnailBlob = jest.fn();
const mockCompressAlsJpeg = jest.fn();
jest.mock('./imageUtils', () => ({
  ...jest.requireActual('./imageUtils'),
  generateThumbnailBlob: (...args) => mockGenerateThumbnailBlob(...args),
  compressAlsJpeg: (...args) => mockCompressAlsJpeg(...args),
}));

// Test constants
const MOCK_STORAGE_URL = 'https://firebasestorage.googleapis.com/v0/b/project/o/recipes%2Ftest.jpg?alt=media';

/** Die kürzeste gültige Datei je Format: Kopf und Ende, kein Bild. */
const LEERE_BILDER = {
  'image/jpeg': [0xFF, 0xD8, 0xFF, 0xD9],
  'image/png': [0x89, 0x50, 0x4E, 0x47, 13, 10, 26, 10, 0, 0, 0, 0, 0x49, 0x45, 0x4E, 0x44, 0xAE, 0x42, 0x60, 0x82],
  'image/gif': [...'GIF89a'].map((z) => z.charCodeAt(0)),
  'image/webp': [0x52, 0x49, 0x46, 0x46, 4, 0, 0, 0, 0x57, 0x45, 0x42, 0x50],
};
const bildDatei = (type = 'image/jpeg', inhalt = LEERE_BILDER[type === 'image/jpg' ? 'image/jpeg' : type]) => (
  new File([Uint8Array.from(inhalt)], 'test', { type })
);

describe('Storage Utilities', () => {
  describe('isStorageUrl', () => {
    it('should return true for Firebase Storage URLs', () => {
      const storageUrl = 'https://firebasestorage.googleapis.com/v0/b/project/o/recipes%2Fimage.jpg?alt=media';
      expect(isStorageUrl(storageUrl)).toBe(true);
    });

    it('should return false for Base64 data URLs', () => {
      const base64Url = 'data:image/jpeg;base64,/9j/4AAQSkZJRg...';
      expect(isStorageUrl(base64Url)).toBe(false);
    });

    it('should return false for external HTTP URLs', () => {
      const externalUrl = 'https://example.com/image.jpg';
      expect(isStorageUrl(externalUrl)).toBe(false);
    });

    it('should return false for Unsplash URLs', () => {
      const unsplashUrl = 'https://images.unsplash.com/photo-12345?w=400';
      expect(isStorageUrl(unsplashUrl)).toBe(false);
    });

    it('should return false for null or undefined', () => {
      expect(isStorageUrl(null)).toBe(false);
      expect(isStorageUrl(undefined)).toBe(false);
    });

    it('should return false for empty string', () => {
      expect(isStorageUrl('')).toBe(false);
    });

    it('should return false for non-string values', () => {
      expect(isStorageUrl(123)).toBe(false);
      expect(isStorageUrl({})).toBe(false);
      expect(isStorageUrl([])).toBe(false);
    });

    it('should return false for malicious URLs with firebasestorage in path', () => {
      const maliciousUrl = 'https://evil.com/firebasestorage.googleapis.com/fake';
      expect(isStorageUrl(maliciousUrl)).toBe(false);
    });

    it('should return false for invalid URL strings', () => {
      expect(isStorageUrl('not a url')).toBe(false);
      expect(isStorageUrl('firebasestorage.googleapis.com')).toBe(false);
    });
  });

  describe('uploadDrinkImage', () => {
    it('lädt unter drinks/{uid}/ hoch und validiert Typ und Größe', async () => {
      const { uploadDrinkImage } = require('./storageUtils');
      const { ref, uploadBytes, getDownloadURL } = require('firebase/storage');
      ref.mockReturnValue({ path: 'drinks/u1/x.jpg' });
      uploadBytes.mockResolvedValue({ ref: { path: 'drinks/u1/x.jpg' } });
      getDownloadURL.mockResolvedValue(MOCK_STORAGE_URL);

      await expect(uploadDrinkImage({ size: 10, type: 'application/pdf' }, 'u1')).rejects.toMatchObject({ schluessel: 'bildTypUngueltig' });
      await expect(uploadDrinkImage({ size: 6 * 1024 * 1024, type: 'image/png' }, 'u1')).rejects.toThrow('höchstens 5 MB');

      await expect(uploadDrinkImage(bildDatei('image/png'), 'u1')).resolves.toBe(MOCK_STORAGE_URL);
      expect(ref.mock.calls[ref.mock.calls.length - 1][1]).toMatch(/^drinks\/u1\/[^/]+\.png$/);
    });

    // storage.rules erlaubt Uploads nur unter der eigenen uid (Tech-Check S25)
    it('lehnt Uploads ohne gültige Nutzer-ID ab', async () => {
      const { uploadDrinkImage } = require('./storageUtils');
      const { uploadBytes } = require('firebase/storage');
      uploadBytes.mockClear();

      for (const userId of [undefined, '', '../u2']) {
        await expect(uploadDrinkImage(bildDatei('image/png'), userId)).rejects.toThrow('valid user id');
      }
      expect(uploadBytes).not.toHaveBeenCalled();
    });
  });

  describe('uploadDrinkThumbnail', () => {
    it('lädt das Vorschaubild unter drinks/{uid}/ hoch', async () => {
      const { uploadDrinkThumbnail } = require('./storageUtils');
      const { ref, uploadBytes, getDownloadURL } = require('firebase/storage');
      ref.mockReturnValue({ path: 'drinks/u1/thumb.jpg' });
      uploadBytes.mockResolvedValue({ ref: { path: 'drinks/u1/thumb.jpg' } });
      getDownloadURL.mockResolvedValue(MOCK_STORAGE_URL);

      await expect(uploadDrinkThumbnail(new Blob(['x']), 'u1')).resolves.toBe(MOCK_STORAGE_URL);
      expect(ref.mock.calls[ref.mock.calls.length - 1][1]).toMatch(/^drinks\/u1\/thumb-[^/]+\.jpg$/);
      await expect(uploadDrinkThumbnail(new Blob(['x']))).rejects.toThrow('valid user id');
    });

    it('legt die Vorschau eines freigestellten Bildes als PNG ab, sonst als JPEG', async () => {
      const { uploadDrinkThumbnail } = require('./storageUtils');
      const { ref, uploadBytes, getDownloadURL } = require('firebase/storage');
      ref.mockReturnValue({ path: 'drinks/u1/thumb' });
      uploadBytes.mockResolvedValue({ ref: { path: 'drinks/u1/thumb' } });
      getDownloadURL.mockResolvedValue(MOCK_STORAGE_URL);

      await uploadDrinkThumbnail(new Blob(['x'], { type: 'image/png' }), 'u1');
      expect(ref.mock.calls[ref.mock.calls.length - 1][1]).toMatch(/^drinks\/u1\/thumb-[^/]+\.png$/);
      expect(uploadBytes.mock.calls[uploadBytes.mock.calls.length - 1][2]).toMatchObject({ contentType: 'image/png' });

      await uploadDrinkThumbnail(new Blob(['x'], { type: 'image/jpeg' }), 'u1');
      expect(ref.mock.calls[ref.mock.calls.length - 1][1]).toMatch(/^drinks\/u1\/thumb-[^/]+\.jpg$/);
      expect(uploadBytes.mock.calls[uploadBytes.mock.calls.length - 1][2]).toMatchObject({ contentType: 'image/jpeg' });
    });
  });

  describe('uploadDiscoverTopicImage', () => {
    it('lädt auch ein PNG verkleinert als JPEG hoch (Tech-Check P83)', async () => {
      const { ref, uploadBytes, getDownloadURL } = require('firebase/storage');
      const { uploadDiscoverTopicImage } = require('./storageUtils');
      const jpeg = new Blob(['klein'], { type: 'image/jpeg' });
      const vorher = global.fetch;
      global.fetch = jest.fn(async () => ({ blob: async () => jpeg }));
      ref.mockImplementation((_, pfad) => pfad);
      uploadBytes.mockResolvedValue({ ref: 'ablage' });
      getDownloadURL.mockResolvedValue(MOCK_STORAGE_URL);
      mockCompressAlsJpeg.mockResolvedValue('data:image/jpeg;base64,klein');
      try {
        expect(await uploadDiscoverTopicImage(bildDatei('image/png'))).toBe(MOCK_STORAGE_URL);
      } finally {
        global.fetch = vorher;
      }
      expect(mockCompressAlsJpeg).toHaveBeenCalledWith(expect.stringMatching(/^data:image\/png;/), 1200, 800, 0.8);
      expect(uploadBytes).toHaveBeenLastCalledWith(
        expect.stringMatching(/^thumbnails\/discover-topic-.*\.jpg$/), jpeg, expect.objectContaining({ contentType: 'image/jpeg' })
      );
    });
  });

  describe('uploadRecipeImage', () => {
    let uploadRecipeImage;
    let ref, uploadBytes, getDownloadURL;

    beforeEach(() => {
      jest.clearAllMocks();
      // Re-import to get fresh mocks
      ({ uploadRecipeImage } = require('./storageUtils'));
      ({ ref, uploadBytes, getDownloadURL } = require('firebase/storage'));
    });

    it('should throw error if no file is provided', async () => {
      await expect(uploadRecipeImage(null)).rejects.toThrow('Es wurde keine Datei ausgewählt.');
      await expect(uploadRecipeImage(undefined)).rejects.toMatchObject({ schluessel: 'bildFehlt' });
    });

    it('should throw error if file size exceeds 5MB', async () => {
      const largeFile = {
        size: 6 * 1024 * 1024, // 6MB
        type: 'image/jpeg',
        name: 'large.jpg'
      };

      await expect(uploadRecipeImage(largeFile)).rejects.toThrow(
        'Das Bild darf höchstens 5 MB groß sein.'
      );
    });

    it('should throw error for invalid file types', async () => {
      const invalidFile = {
        size: 1024,
        type: 'application/pdf',
        name: 'document.pdf'
      };

      await expect(uploadRecipeImage(invalidFile)).rejects.toThrow(
        'Dieses Dateiformat geht nicht. Bitte wähle ein Bild im Format JPEG, PNG, GIF oder WebP.'
      );
    });

    it('should successfully upload a valid image', async () => {
      const validFile = bildDatei();

      ref.mockReturnValue({ path: 'recipes/test.jpg' });
      uploadBytes.mockResolvedValue({ ref: { path: 'recipes/test.jpg' } });
      getDownloadURL.mockResolvedValue(MOCK_STORAGE_URL);

      const result = await uploadRecipeImage(validFile);

      expect(result).toBe(MOCK_STORAGE_URL);
      expect(ref).toHaveBeenCalled();
      expect(uploadBytes).toHaveBeenCalled();
      expect(getDownloadURL).toHaveBeenCalled();
    });

    it('should accept valid image types', async () => {
      const validTypes = [
        ['image/jpeg', 'jpg'], ['image/jpg', 'jpg'], ['image/png', 'png'], ['image/gif', 'gif'], ['image/webp', 'webp'],
      ];

      for (const [type, endung] of validTypes) {
        ref.mockReturnValue({ path: 'recipes/test' });
        uploadBytes.mockResolvedValue({ ref: { path: 'recipes/test' } });
        getDownloadURL.mockResolvedValue('https://firebasestorage.googleapis.com/test');

        await expect(uploadRecipeImage(bildDatei(type))).resolves.toBeDefined();
        expect(ref.mock.calls.at(-1)[1]).toMatch(new RegExp(`^recipes/[^/]+\\.${endung}$`));
        expect(uploadBytes.mock.calls.at(-1)[1].type).toBe(type);
      }
      expect(mockGenerateThumbnailBlob).not.toHaveBeenCalled();
    });

    // Tech-Check S46: Die Fotos sind öffentlich abrufbar, Handys schreiben den Aufnahmeort hinein
    describe('Aufnahmeort', () => {
      const exif = [...'Exif\0\0MM Koordinaten der Küche'].map((z) => z.charCodeAt(0));
      const mitOrt = [0xFF, 0xD8, 0xFF, 0xE1, 0, exif.length + 2, ...exif, 0xFF, 0xD9];
      const inhaltVon = async (blob) => String.fromCharCode(...new Uint8Array(await blob.arrayBuffer()));

      beforeEach(() => {
        ref.mockReturnValue({ path: 'recipes/test.jpg' });
        uploadBytes.mockResolvedValue({ ref: { path: 'recipes/test.jpg' } });
        getDownloadURL.mockResolvedValue(MOCK_STORAGE_URL);
      });

      it('geht vor dem Hochladen aus der Datei, und die Datei bekommt den Vermerk für den Wochenlauf', async () => {
        const datei = bildDatei('image/jpeg', mitOrt);
        expect(await inhaltVon(datei)).toContain('Koordinaten');

        await uploadRecipeImage(datei);

        const [, hochgeladen, angaben] = uploadBytes.mock.calls[0];
        expect(await inhaltVon(hochgeladen)).not.toContain('Koordinaten');
        expect(hochgeladen.type).toBe('image/jpeg');
        expect(hochgeladen.size).toBe(datei.size);
        expect(angaben).toEqual({ customMetadata: { ohneMetadaten: '1' } });
      });

      it('lässt sich die Datei nicht lesen, wird das Bild neu kodiert statt mit Ort hochgeladen', async () => {
        const kaputt = bildDatei('image/webp', mitOrt.slice(0, -2));
        const neu = new Blob(['neu'], { type: 'image/jpeg' });
        mockGenerateThumbnailBlob.mockResolvedValue(neu);

        await uploadRecipeImage(kaputt);

        expect(mockGenerateThumbnailBlob).toHaveBeenCalledWith(kaputt, Infinity, Infinity, 0.92, true);
        expect(uploadBytes.mock.calls[0][1]).toBe(neu);
        expect(ref.mock.calls[0][1]).toMatch(/\.jpg$/);
      });

      it('geht auch das nicht, wird nichts hochgeladen', async () => {
        erwarteMeldung('Error uploading image to Firebase Storage: Error: Failed to load image');
        mockGenerateThumbnailBlob.mockRejectedValue(new Error('Failed to load image'));
        await expect(uploadRecipeImage(bildDatei('image/jpeg', mitOrt.slice(0, -2))))
          .rejects.toMatchObject({ schluessel: 'bildHochladenFehlgeschlagen' });
        expect(uploadBytes).not.toHaveBeenCalled();
      });
    });

    it('should handle upload errors gracefully', async () => {
      erwarteMeldung('Error uploading image to Firebase Storage: Error: Network error');
      const validFile = bildDatei();

      ref.mockReturnValue({ path: 'recipes/test.jpg' });
      uploadBytes.mockRejectedValue(new Error('Network error'));

      await expect(uploadRecipeImage(validFile)).rejects.toMatchObject({
        message: 'Das Bild konnte nicht hochgeladen werden. Bitte versuch es noch einmal.',
        schluessel: 'bildHochladenFehlgeschlagen',
      });
    });
  });

  describe('deleteRecipeImage', () => {
    let deleteRecipeImage;
    let ref, deleteObject;

    beforeEach(() => {
      jest.clearAllMocks();
      // Re-import to get fresh mocks
      ({ deleteRecipeImage } = require('./storageUtils'));
      ({ ref, deleteObject } = require('firebase/storage'));
    });

    it('should delete image from Firebase Storage', async () => {
      ref.mockReturnValue({ path: 'recipes/test.jpg' });
      deleteObject.mockResolvedValue(undefined);

      await deleteRecipeImage(MOCK_STORAGE_URL);

      expect(ref).toHaveBeenCalled();
      expect(deleteObject).toHaveBeenCalled();
    });

    it('should not attempt to delete Base64 images', async () => {
      const base64Url = 'data:image/jpeg;base64,/9j/4AAQSkZJRg...';
      
      await deleteRecipeImage(base64Url);

      expect(ref).not.toHaveBeenCalled();
      expect(deleteObject).not.toHaveBeenCalled();
    });

    it('should not attempt to delete external URLs', async () => {
      const externalUrl = 'https://example.com/image.jpg';
      
      await deleteRecipeImage(externalUrl);

      expect(ref).not.toHaveBeenCalled();
      expect(deleteObject).not.toHaveBeenCalled();
    });

    it('should handle null or undefined gracefully', async () => {
      await expect(deleteRecipeImage(null)).resolves.toBeUndefined();
      await expect(deleteRecipeImage(undefined)).resolves.toBeUndefined();
      
      expect(ref).not.toHaveBeenCalled();
      expect(deleteObject).not.toHaveBeenCalled();
    });

    it('should handle deletion errors gracefully without throwing', async () => {
      erwarteMeldung('Error deleting image from Firebase Storage: Error: Permission denied');
      ref.mockReturnValue({ path: 'recipes/test.jpg' });
      deleteObject.mockRejectedValue(new Error('Permission denied'));

      // Should not throw
      await expect(deleteRecipeImage(MOCK_STORAGE_URL)).resolves.toBeUndefined();
    });

    it('should handle malformed Storage URLs gracefully', async () => {
      erwarteMeldung('Could not extract path from Storage URL');
      const malformedUrl = 'https://firebasestorage.googleapis.com/invalid';
      
      // Should not throw
      await expect(deleteRecipeImage(malformedUrl)).resolves.toBeUndefined();
    });
  });
});
