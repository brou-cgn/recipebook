import { fileToBase64, isBase64Image, isValidImageSource, compressImage, compressAlsJpeg, analyzeImageBrightness, selectMenuGridImages, convertFirebaseImageToBase64, generateThumbnailBlob, bildInErlaubtesFormat } from './imageUtils';

describe('imageUtils', () => {
  describe('isBase64Image', () => {
    test('returns true for valid base64 data URL', () => {
      expect(isBase64Image('data:image/png;base64,abc123')).toBe(true);
      expect(isBase64Image('data:image/jpeg;base64,xyz789')).toBe(true);
    });

    test('returns false for non-base64 strings', () => {
      expect(isBase64Image('https://example.com/image.png')).toBe(false);
      expect(isBase64Image('not an image')).toBe(false);
    });
    
    test('returns false for empty or null values', () => {
      expect(isBase64Image('')).toBeFalsy();
      expect(isBase64Image(null)).toBeFalsy();
    });
  });

  describe('isValidImageSource', () => {
    test('returns true for valid base64 data URL', () => {
      expect(isValidImageSource('data:image/png;base64,abc123')).toBe(true);
    });

    test('returns true for valid URL', () => {
      expect(isValidImageSource('https://example.com/image.png')).toBe(true);
      expect(isValidImageSource('http://example.com/image.jpg')).toBe(true);
    });

    test('returns false for invalid strings', () => {
      expect(isValidImageSource('not a url')).toBe(false);
      expect(isValidImageSource('')).toBe(false);
      expect(isValidImageSource(null)).toBe(false);
    });
  });

  describe('compressImage', () => {
    test('rejects invalid base64 input', async () => {
      await expect(compressImage('not-a-base64-image')).rejects.toThrow('Invalid base64 image');
      await expect(compressImage('')).rejects.toThrow('Invalid base64 image');
      await expect(compressImage(null)).rejects.toThrow('Invalid base64 image');
    });

    test('processes valid base64 images', async () => {
      // Mock Image and canvas operations
      const mockCanvas = {
        width: 0,
        height: 0,
        getContext: jest.fn(() => ({
          drawImage: jest.fn(),
        })),
        toDataURL: jest.fn(() => 'data:image/png;base64,compressed'),
      };

      const originalCreateElement = document.createElement;
      document.createElement = jest.fn((tag) => {
        if (tag === 'canvas') {
          return mockCanvas;
        }
        return originalCreateElement.call(document, tag);
      });

      // Create a mock Image constructor
      const mockImage = {
        onload: null,
        onerror: null,
        src: '',
      };

      global.Image = jest.fn(() => mockImage);

      const promise = compressImage('data:image/png;base64,test');
      
      // Simulate image load
      setTimeout(() => {
        if (mockImage.onload) {
          mockImage.width = 1600;
          mockImage.height = 1200;
          mockImage.onload();
        }
      }, 0);

      const result = await promise;
      expect(result).toBe('data:image/png;base64,compressed');
      // PNG input should produce PNG output to preserve transparency
      expect(mockCanvas.toDataURL).toHaveBeenCalledWith('image/png');

      // Restore original functions
      document.createElement = originalCreateElement;
    });

    test('compressAlsJpeg macht aus einem PNG ein JPEG auf weißem Grund (Tech-Check F34)', async () => {
      const zeichnen = [];
      const ctx = {
        fillRect: jest.fn((...mass) => zeichnen.push(['fillRect', ctx.fillStyle, ...mass])),
        drawImage: jest.fn(() => zeichnen.push(['drawImage'])),
      };
      const canvas = { getContext: () => ctx, toDataURL: jest.fn((typ) => `data:${typ};base64,klein`) };
      const createElement = jest.spyOn(document, 'createElement').mockImplementation(() => canvas);
      const bild = { width: 1170, height: 2532 };
      const BildVorher = global.Image;
      global.Image = jest.fn(() => bild);

      const ergebnis = compressAlsJpeg('data:image/png;base64,test', 1000, 1400, 0.5);
      bild.onload();

      await expect(ergebnis).resolves.toBe('data:image/jpeg;base64,klein');
      expect(canvas.toDataURL).toHaveBeenCalledWith('image/jpeg', 0.5);
      expect([canvas.width, canvas.height]).toEqual([647, 1400]);
      expect(zeichnen).toEqual([['fillRect', 'white', 0, 0, 647, 1400], ['drawImage']]);
      createElement.mockRestore();
      global.Image = BildVorher;
    });

    test('processes JPEG images with compression', async () => {
      // Mock Image and canvas operations
      const mockCanvas = {
        width: 0,
        height: 0,
        getContext: jest.fn(() => ({
          drawImage: jest.fn(),
        })),
        toDataURL: jest.fn(() => 'data:image/jpeg;base64,compressed'),
      };

      const originalCreateElement = document.createElement;
      document.createElement = jest.fn((tag) => {
        if (tag === 'canvas') {
          return mockCanvas;
        }
        return originalCreateElement.call(document, tag);
      });

      // Create a mock Image constructor
      const mockImage = {
        onload: null,
        onerror: null,
        src: '',
      };

      global.Image = jest.fn(() => mockImage);

      const promise = compressImage('data:image/jpeg;base64,test');
      
      // Simulate image load
      setTimeout(() => {
        if (mockImage.onload) {
          mockImage.width = 1600;
          mockImage.height = 1200;
          mockImage.onload();
        }
      }, 0);

      const result = await promise;
      expect(result).toBe('data:image/jpeg;base64,compressed');
      // JPEG input should produce JPEG output with quality parameter
      expect(mockCanvas.toDataURL).toHaveBeenCalledWith('image/jpeg', 0.7);

      // Restore original functions
      document.createElement = originalCreateElement;
    });

    test('respects preserveTransparency parameter for non-PNG images', async () => {
      // Mock Image and canvas operations
      const mockCanvas = {
        width: 0,
        height: 0,
        getContext: jest.fn(() => ({
          drawImage: jest.fn(),
        })),
        toDataURL: jest.fn(() => 'data:image/png;base64,compressed'),
      };

      const originalCreateElement = document.createElement;
      document.createElement = jest.fn((tag) => {
        if (tag === 'canvas') {
          return mockCanvas;
        }
        return originalCreateElement.call(document, tag);
      });

      // Create a mock Image constructor
      const mockImage = {
        onload: null,
        onerror: null,
        src: '',
      };

      global.Image = jest.fn(() => mockImage);

      // Pass preserveTransparency=true for a JPEG input
      const promise = compressImage('data:image/jpeg;base64,test', 800, 600, 0.7, true);
      
      // Simulate image load
      setTimeout(() => {
        if (mockImage.onload) {
          mockImage.width = 1600;
          mockImage.height = 1200;
          mockImage.onload();
        }
      }, 0);

      const result = await promise;
      expect(result).toBe('data:image/png;base64,compressed');
      // When preserveTransparency=true, should output PNG regardless of input format
      expect(mockCanvas.toDataURL).toHaveBeenCalledWith('image/png');

      // Restore original functions
      document.createElement = originalCreateElement;
    });

    test('handles image load errors', async () => {
      // Mock Image constructor
      const mockImage = {
        onload: null,
        onerror: null,
        src: '',
      };

      global.Image = jest.fn(() => mockImage);

      const promise = compressImage('data:image/png;base64,invalid');
      
      // Simulate image error
      setTimeout(() => {
        if (mockImage.onerror) {
          mockImage.onerror();
        }
      }, 0);

      await expect(promise).rejects.toThrow('Failed to load image');
    });
  });

  // JPEG kennt keine Transparenz: Freigestellte Getränkebilder bekamen als JPEG-Vorschau einen schwarzen Grund
  describe('generateThumbnailBlob', () => {
    let originalCreateElement;
    let originalImage;
    let originalCreateObjectURL;
    let originalRevokeObjectURL;
    let canvas;
    let grund;
    let mass;

    beforeEach(() => {
      originalCreateElement = document.createElement;
      originalImage = global.Image;
      originalCreateObjectURL = URL.createObjectURL;
      originalRevokeObjectURL = URL.revokeObjectURL;
      grund = jest.fn();
      mass = { width: 300, height: 1000 };
      canvas = {
        getContext: jest.fn(() => ({ drawImage: jest.fn(), fillRect: grund })),
        toBlob: jest.fn((callback, type) => callback(new Blob(['t'], { type }))),
      };
      document.createElement = jest.fn((tag) => (tag === 'canvas' ? canvas : originalCreateElement.call(document, tag)));
      global.Image = jest.fn(function MockImage() {
        const img = { ...mass };
        Object.defineProperty(img, 'src', { set() { setTimeout(() => img.onload(), 0); } });
        return img;
      });
      URL.createObjectURL = jest.fn(() => 'blob:test');
      URL.revokeObjectURL = jest.fn();
    });

    afterEach(() => {
      document.createElement = originalCreateElement;
      global.Image = originalImage;
      URL.createObjectURL = originalCreateObjectURL;
      URL.revokeObjectURL = originalRevokeObjectURL;
    });

    test('erzeugt ohne preserveTransparency ein JPEG, aus einem PNG auf weißem Grund', async () => {
      const blob = await generateThumbnailBlob(new File(['x'], 'a.png', { type: 'image/png' }));
      expect(canvas.toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/jpeg', 0.72);
      expect(blob.type).toBe('image/jpeg');
      expect(grund).toHaveBeenCalledTimes(1);
      await generateThumbnailBlob(new File(['x'], 'a.jpg', { type: 'image/jpeg' }));
      expect(grund).toHaveBeenCalledTimes(1);
    });

    test.each(['image/png', 'image/webp', 'image/gif'])('behält mit preserveTransparency bei %s die Transparenz (PNG)', async (type) => {
      const blob = await generateThumbnailBlob(new File(['x'], 'a', { type }), 400, 300, 0.75, true);
      expect(canvas.toBlob.mock.calls[0][1]).toBe('image/png');
      expect(blob.type).toBe('image/png');
      expect(grund).not.toHaveBeenCalled();
    });

    test('bleibt bei einem JPEG auch mit preserveTransparency JPEG', async () => {
      await generateThumbnailBlob(new File(['x'], 'a.jpg', { type: 'image/jpeg' }), 400, 300, 0.75, true);
      expect(canvas.toBlob.mock.calls[0][1]).toBe('image/jpeg');
    });

    test('verkleinert im Seitenverhältnis', async () => {
      await generateThumbnailBlob(new File(['x'], 'a.png', { type: 'image/png' }), 400, 300);
      expect(canvas.width).toBe(90);
      expect(canvas.height).toBe(300);
    });

    test('ohne Maße entsteht das Vorschaubild einer Rezeptkarte: 1.000 Pixel breit, nie vergrößert (Tech-Check P54)', async () => {
      mass = { width: 3024, height: 4032 };
      await generateThumbnailBlob(new File(['x'], 'a.jpg', { type: 'image/jpeg' }));
      expect([canvas.width, canvas.height]).toEqual([1000, 1333]);
      mass = { width: 800, height: 600 };
      await generateThumbnailBlob(new File(['x'], 'a.jpg', { type: 'image/jpeg' }));
      expect([canvas.width, canvas.height]).toEqual([800, 600]);
    });
  });

  // iPhone über „Dateien“: HEIC/HEIF kennt BILD_TYPEN nicht, Safari kann es aber lesen
  describe('bildInErlaubtesFormat', () => {
    let originalCreateElement;
    let originalImage;
    let originalCreateObjectURL;
    let originalRevokeObjectURL;
    let canvas;
    let bild;
    let alpha;

    beforeEach(() => {
      originalCreateElement = document.createElement;
      originalImage = global.Image;
      originalCreateObjectURL = URL.createObjectURL;
      originalRevokeObjectURL = URL.revokeObjectURL;
      bild = { width: 840, height: 840, lesbar: true };
      alpha = 255;
      canvas = {
        getContext: jest.fn(() => ({
          drawImage: jest.fn(),
          getImageData: jest.fn(() => ({ data: new Uint8ClampedArray([0, 0, 0, 255, 0, 0, 0, alpha]) })),
        })),
        toBlob: jest.fn((callback, type) => callback(new Blob(['t'], { type }))),
      };
      document.createElement = jest.fn((tag) => (tag === 'canvas' ? canvas : originalCreateElement.call(document, tag)));
      global.Image = jest.fn(function MockImage() {
        const img = { width: bild.width, height: bild.height };
        Object.defineProperty(img, 'src', {
          set() { setTimeout(() => (bild.lesbar ? img.onload() : img.onerror()), 0); },
        });
        return img;
      });
      URL.createObjectURL = jest.fn(() => 'blob:test');
      URL.revokeObjectURL = jest.fn();
    });

    afterEach(() => {
      document.createElement = originalCreateElement;
      global.Image = originalImage;
      URL.createObjectURL = originalCreateObjectURL;
      URL.revokeObjectURL = originalRevokeObjectURL;
    });

    test.each(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])('lässt %s unverändert', async (type) => {
      const file = new File(['x'], 'a', { type });
      expect(await bildInErlaubtesFormat(file)).toBe(file);
      expect(URL.createObjectURL).not.toHaveBeenCalled();
    });

    test('lässt eine Datei ohne Bildtyp unverändert', async () => {
      const file = new File(['x'], 'karte.pdf', { type: 'application/pdf' });
      expect(await bildInErlaubtesFormat(file)).toBe(file);
    });

    test('macht aus einem freigestellten HEIC ein PNG', async () => {
      alpha = 0;
      const ergebnis = await bildInErlaubtesFormat(new File(['x'], 'IMG_9873.HEIC', { type: 'image/heic' }));
      expect(ergebnis.type).toBe('image/png');
      expect(ergebnis.name).toBe('IMG_9873.png');
      expect(canvas.toBlob.mock.calls[0][1]).toBe('image/png');
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:test');
    });

    test('macht aus einem HEIC ohne Transparenz ein JPEG', async () => {
      const ergebnis = await bildInErlaubtesFormat(new File(['x'], 'foto.heic', { type: 'image/heic' }));
      expect(ergebnis.type).toBe('image/jpeg');
      expect(ergebnis.name).toBe('foto.jpg');
      expect(canvas.toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/jpeg', 0.9);
    });

    test('erkennt HEIF an der Endung, wenn der Browser keinen Typ meldet', async () => {
      alpha = 0;
      const ergebnis = await bildInErlaubtesFormat(new File(['x'], 'flasche.heif', { type: '' }));
      expect(ergebnis.type).toBe('image/png');
    });

    test('verkleinert auf höchstens 1600 Pixel an der langen Kante', async () => {
      bild.width = 3024;
      bild.height = 4032;
      await bildInErlaubtesFormat(new File(['x'], 'foto.heic', { type: 'image/heic' }));
      expect(canvas.height).toBe(1600);
      expect(canvas.width).toBe(1200);
    });

    test('lässt ein Bild, das der Browser nicht lesen kann, unverändert (die Upload-Prüfung weist es ab)', async () => {
      bild.lesbar = false;
      const file = new File(['x'], 'foto.heic', { type: 'image/heic' });
      expect(await bildInErlaubtesFormat(file)).toBe(file);
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:test');
    });
  });

  describe('fileToBase64', () => {
    // Meldungen deutsch mit Schlüssel für ergebnisText (Mehrsprachigkeit PR 6o)
    test('rejects when no file provided', async () => {
      await expect(fileToBase64(null)).rejects.toMatchObject({
        message: 'Es wurde keine Datei ausgewählt.', schluessel: 'bildFehlt',
      });
    });

    test('rejects when file is too large', async () => {
      const largeFile = new File(['x'.repeat(6 * 1024 * 1024)], 'large.jpg', { type: 'image/jpeg' });
      await expect(fileToBase64(largeFile)).rejects.toMatchObject({
        message: 'Das Bild darf höchstens 5 MB groß sein.', schluessel: 'bildZuGross',
      });
    });

    test('rejects invalid file types', async () => {
      const invalidFile = new File(['test'], 'test.txt', { type: 'text/plain' });
      await expect(fileToBase64(invalidFile)).rejects.toMatchObject({
        message: 'Dieses Dateiformat geht nicht. Bitte wähle ein Bild im Format JPEG, PNG, GIF oder WebP.',
        schluessel: 'bildTypUngueltig',
      });
    });

    test('Meldung in der geltenden Sprache über ergebnisText', async () => {
      const { ergebnisText, erstelleT } = require('../i18n/texte');
      const allgemeinTexte = require('../i18n/texte/allgemein').default;
      const fehler = await fileToBase64(new File(['test'], 'test.txt', { type: 'text/plain' })).catch((e) => e);
      expect(ergebnisText(fehler, erstelleT(allgemeinTexte, 'en')))
        .toBe('This file type isn’t supported. Please choose a JPEG, PNG, GIF or WebP image.');
      expect(ergebnisText(fehler, erstelleT(allgemeinTexte, 'fr')))
        .toBe('Ce format de fichier n’est pas pris en charge. Choisis une image JPEG, PNG, GIF ou WebP.');
    });

    test('accepts valid image types', async () => {
      // Create a minimal valid image file
      const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
      
      for (const type of validTypes) {
        const file = new File(['fake-image-data'], 'test.jpg', { type });
        // We expect it to start processing (though it may fail on actual decoding)
        const promise = fileToBase64(file);
        expect(promise).toBeInstanceOf(Promise);
      }
    });
  });

  describe('analyzeImageBrightness', () => {
    let originalCreateElement;
    let originalImage;

    beforeEach(() => {
      originalCreateElement = document.createElement.bind(document);
      originalImage = global.Image;
    });

    afterEach(() => {
      document.createElement = originalCreateElement;
      global.Image = originalImage;
    });

    function mockCanvasWithLuminance(luminance) {
      const pixelValue = Math.round(luminance);
      document.createElement = jest.fn((tag) => {
        if (tag === 'canvas') {
          const mockCtx = {
            drawImage: jest.fn(),
            getImageData: jest.fn(() => ({
              data: new Uint8ClampedArray([
                pixelValue, pixelValue, pixelValue, 255,
                pixelValue, pixelValue, pixelValue, 255,
              ]),
            })),
          };
          return { width: 0, height: 0, getContext: jest.fn(() => mockCtx) };
        }
        return originalCreateElement(tag);
      });
    }

    function mockImageLoad(triggerOnLoad = true) {
      const mockImg = { onload: null, onerror: null, src: '', crossOrigin: null };
      global.Image = jest.fn(() => {
        setTimeout(() => {
          if (triggerOnLoad && mockImg.onload) mockImg.onload();
        }, 0);
        return mockImg;
      });
      return mockImg;
    }

    test('resolves { isBright: true } when both corners exceed the threshold', async () => {
      mockCanvasWithLuminance(200); // well above 180
      mockImageLoad();

      const result = await analyzeImageBrightness('data:image/png;base64,abc');
      expect(result).toEqual({ isBright: true });
    });

    test('resolves { isBright: false } when both corners are below the threshold', async () => {
      mockCanvasWithLuminance(100); // well below 180
      mockImageLoad();

      const result = await analyzeImageBrightness('data:image/png;base64,abc');
      expect(result).toEqual({ isBright: false });
    });

    test('resolves { isBright: false } when imageSrc is empty', async () => {
      const result = await analyzeImageBrightness('');
      expect(result).toEqual({ isBright: false });
    });

    test('resolves { isBright: false } when imageSrc is null', async () => {
      const result = await analyzeImageBrightness(null);
      expect(result).toEqual({ isBright: false });
    });

    test('resolves { isBright: false } when image fails to load', async () => {
      const mockImg = { onload: null, onerror: null, src: '', crossOrigin: null };
      global.Image = jest.fn(() => {
        setTimeout(() => { if (mockImg.onerror) mockImg.onerror(); }, 0);
        return mockImg;
      });

      const result = await analyzeImageBrightness('https://example.com/bad-image.jpg');
      expect(result).toEqual({ isBright: false });
    });

    test('sets crossOrigin to anonymous for non-base64 URLs', async () => {
      mockCanvasWithLuminance(100);
      const mockImg = mockImageLoad();

      await analyzeImageBrightness('https://example.com/photo.jpg');
      expect(mockImg.crossOrigin).toBe('anonymous');
    });

    test('does not set crossOrigin for base64 data URLs', async () => {
      mockCanvasWithLuminance(100);
      const mockImg = mockImageLoad();

      await analyzeImageBrightness('data:image/png;base64,test');
      expect(mockImg.crossOrigin).toBeNull();
    });
  });

  describe('convertFirebaseImageToBase64', () => {
    const originalFetch = global.fetch;

    afterEach(() => {
      global.fetch = originalFetch;
    });

    test('returns null for null or non-string input', async () => {
      expect(await convertFirebaseImageToBase64(null)).toBeNull();
      expect(await convertFirebaseImageToBase64(undefined)).toBeNull();
      expect(await convertFirebaseImageToBase64('')).toBeNull();
      expect(await convertFirebaseImageToBase64(42)).toBeNull();
    });

    test('returns data-URL as-is without fetching', async () => {
      const dataUrl = 'data:image/png;base64,abc123';
      global.fetch = jest.fn();
      const result = await convertFirebaseImageToBase64(dataUrl);
      expect(result).toBe(dataUrl);
      expect(global.fetch).not.toHaveBeenCalled();
    });

    test('returns null when fetch responds with non-ok status', async () => {
      global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 403 });
      const result = await convertFirebaseImageToBase64('https://firebasestorage.googleapis.com/image.jpg');
      expect(result).toBeNull();
    });

    test('converts remote URL to Base64 data-URL via fetch + FileReader', async () => {
      const fakeBlob = new Blob(['fake-image-bytes'], { type: 'image/jpeg' });
      global.fetch = jest.fn().mockResolvedValue({ ok: true, blob: () => Promise.resolve(fakeBlob) });

      // Mock FileReader so it returns a predictable data-URL
      const fakeDataUrl = 'data:image/jpeg;base64,ZmFrZS1pbWFnZS1ieXRlcw==';
      const mockReader = {
        result: fakeDataUrl,
        onloadend: null,
        onerror: null,
        readAsDataURL: jest.fn(function () {
          setTimeout(() => { if (this.onloadend) this.onloadend(); }, 0);
        }),
      };
      global.FileReader = jest.fn(() => mockReader);

      const result = await convertFirebaseImageToBase64('https://firebasestorage.googleapis.com/image.jpg');
      expect(result).toBe(fakeDataUrl);
      expect(global.fetch).toHaveBeenCalledWith('https://firebasestorage.googleapis.com/image.jpg');
    });

    test('returns null when FileReader triggers onerror', async () => {
      const fakeBlob = new Blob(['bytes'], { type: 'image/jpeg' });
      global.fetch = jest.fn().mockResolvedValue({ ok: true, blob: () => Promise.resolve(fakeBlob) });

      const mockReader = {
        result: null,
        onloadend: null,
        onerror: null,
        readAsDataURL: jest.fn(function () {
          setTimeout(() => { if (mockReader.onerror) mockReader.onerror(new Error('FileReader error')); }, 0);
        }),
      };
      global.FileReader = jest.fn(() => mockReader);

      const result = await convertFirebaseImageToBase64('https://firebasestorage.googleapis.com/image.jpg');
      expect(result).toBeNull();
    });

    test('returns null when fetch throws an error', async () => {
      global.fetch = jest.fn().mockRejectedValue(new Error('Network error'));
      const result = await convertFirebaseImageToBase64('https://firebasestorage.googleapis.com/image.jpg');
      expect(result).toBeNull();
    });
  });

  describe('selectMenuGridImages', () => {
    const makeRecipe = (id, imageUrl) => ({ id, image: imageUrl, images: [] });
    const makeRecipeWithImages = (id, imageUrl, isDefault = true) => ({
      id,
      image: imageUrl,
      images: [{ url: imageUrl, isDefault }],
    });

    const catImg = 'data:image/png;base64,CATEGORY_IMAGE';
    const customImg1 = 'data:image/jpeg;base64,CUSTOM_1';
    const customImg2 = 'data:image/jpeg;base64,CUSTOM_2';
    const customImg3 = 'data:image/jpeg;base64,CUSTOM_3';
    const categoryImages = [{ image: catImg }];

    test('returns empty array when no sections or recipes have images', () => {
      const sections = [{ name: 'Hauptspeise', recipeIds: ['r1'] }];
      const recipes = [makeRecipe('r1', '')];
      expect(selectMenuGridImages(sections, recipes, [])).toEqual([]);
    });

    test('returns at most maxImages images', () => {
      const sections = [
        { name: 'A', recipeIds: ['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7'] },
      ];
      const recipes = Array.from({ length: 7 }, (_, i) =>
        makeRecipe(`r${i + 1}`, `data:image/jpeg;base64,IMG${i + 1}`)
      );
      const result = selectMenuGridImages(sections, recipes, [], 6);
      expect(result.length).toBeLessThanOrEqual(6);
    });

    test('prefers custom images over category images', () => {
      const sections = [{ name: 'Hauptspeise', recipeIds: ['r1', 'r2'] }];
      const recipes = [
        makeRecipe('r1', catImg),
        makeRecipe('r2', customImg1),
      ];
      const result = selectMenuGridImages(sections, recipes, categoryImages, 1);
      expect(result).toEqual([customImg1]);
    });

    test('falls back to category image when no custom image is available', () => {
      const sections = [{ name: 'Hauptspeise', recipeIds: ['r1'] }];
      const recipes = [makeRecipe('r1', catImg)];
      const result = selectMenuGridImages(sections, recipes, categoryImages, 6);
      expect(result).toEqual([catImg]);
    });

    test('picks one image per section in first pass', () => {
      const sections = [
        { name: 'Vorspeise', recipeIds: ['r1'] },
        { name: 'Hauptspeise', recipeIds: ['r2'] },
        { name: 'Dessert', recipeIds: ['r3'] },
      ];
      const recipes = [
        makeRecipe('r1', customImg1),
        makeRecipe('r2', customImg2),
        makeRecipe('r3', customImg3),
      ];
      const result = selectMenuGridImages(sections, recipes, [], 6);
      expect(result).toHaveLength(3);
      expect(result).toContain(customImg1);
      expect(result).toContain(customImg2);
      expect(result).toContain(customImg3);
    });

    test('does not include the same recipe image twice', () => {
      const sections = [
        { name: 'A', recipeIds: ['r1'] },
        { name: 'B', recipeIds: ['r1'] }, // same recipe in two sections
      ];
      const recipes = [makeRecipe('r1', customImg1)];
      const result = selectMenuGridImages(sections, recipes, [], 6);
      expect(result).toHaveLength(1);
    });

    test('uses images from recipe.images array (isDefault)', () => {
      const sections = [{ name: 'Hauptspeise', recipeIds: ['r1'] }];
      const recipes = [makeRecipeWithImages('r1', customImg1)];
      const result = selectMenuGridImages(sections, recipes, [], 6);
      expect(result).toEqual([customImg1]);
    });

    test('respects maxImages across sections', () => {
      const sections = [
        { name: 'A', recipeIds: ['r1', 'r2'] },
        { name: 'B', recipeIds: ['r3', 'r4'] },
      ];
      const recipes = Array.from({ length: 4 }, (_, i) =>
        makeRecipe(`r${i + 1}`, `data:image/jpeg;base64,IMG${i + 1}`)
      );
      const result = selectMenuGridImages(sections, recipes, [], 2);
      expect(result).toHaveLength(2);
    });
  });
});

describe('getRecipeCardImageUrl', () => {
  const { getRecipeCardImageUrl } = require('./imageUtils');

  test('bevorzugt das Vorschaubild des Standardbilds', () => {
    const recipe = { images: [
      { url: 'https://x/a.jpg', thumbnailUrl: 'https://x/a-t.jpg' },
      { url: 'https://x/b.jpg', thumbnailUrl: 'https://x/b-t.jpg', isDefault: true },
    ] };
    expect(getRecipeCardImageUrl(recipe)).toBe('https://x/b-t.jpg');
  });

  test('fällt auf imageThumbnail, dann auf das Original zurück', () => {
    expect(getRecipeCardImageUrl({ images: [{ url: 'https://x/a.jpg' }], imageThumbnail: 'https://x/t.jpg' })).toBe('https://x/t.jpg');
    expect(getRecipeCardImageUrl({ images: [{ url: 'https://x/a.jpg' }] })).toBe('https://x/a.jpg');
    expect(getRecipeCardImageUrl({ image: 'https://x/legacy.jpg' })).toBe('https://x/legacy.jpg');
  });

  test('lässt Base64-Bilder und fehlende Bilder unverändert', () => {
    expect(getRecipeCardImageUrl({ image: 'data:image/png;base64,AAA', imageThumbnail: 'https://x/t.jpg' })).toBe('data:image/png;base64,AAA');
    expect(getRecipeCardImageUrl({})).toBeNull();
    expect(getRecipeCardImageUrl(null)).toBeNull();
  });
});

// Tech-Check P34, PR 2a: Rezepte ohne image und images
describe('Rezepte ohne eigenes Bild', () => {
  const { selectMenuGridImages, getRecipeCardImageUrl } = require('./imageUtils');
  const KUCHEN_BILD = 'https://storage.example.com/kategorie-kuchen.jpg';
  const kategorieBilder = [{ id: 'kat-kuchen', image: KUCHEN_BILD, categories: ['Kuchen'] }];

  test('Menü-Raster: Kategoriebild für ein Rezept ohne eigenes Bild, eigene Bilder zuerst', () => {
    const sections = [{ name: 'Dessert', recipeIds: ['ohne', 'eigen'] }];
    const recipes = [
      { id: 'ohne', speisekategorie: ['Kuchen'] },
      { id: 'eigen', speisekategorie: ['Kuchen'], image: 'https://example.com/eigen.jpg' },
    ];
    expect(selectMenuGridImages(sections, recipes, kategorieBilder)).toEqual(['https://example.com/eigen.jpg', KUCHEN_BILD]);
    expect(selectMenuGridImages([{ name: 'Dessert', recipeIds: ['ohne'] }], recipes, kategorieBilder)).toEqual([KUCHEN_BILD]);
  });

  test('Kachel: das Kategoriebild, nie ein altes gespeichertes Vorschaubild', () => {
    expect(getRecipeCardImageUrl({ speisekategorie: ['Kuchen'], imageThumbnail: 'https://example.com/alt-t.jpg' }, kategorieBilder))
      .toBe(KUCHEN_BILD);
  });
});
