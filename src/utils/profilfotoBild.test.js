import { erstelleProfilfoto, quadratAusschnitt, PROFILFOTO_KANTE } from './profilfotoBild';

describe('quadratAusschnitt', () => {
  test('Querformat: aus der Mitte', () => {
    expect(quadratAusschnitt(4000, 3000)).toEqual({ x: 500, y: 0, kante: 3000 });
  });

  test('Hochformat: etwas über der Mitte, dort ist das Gesicht', () => {
    expect(quadratAusschnitt(3000, 4200)).toEqual({ x: 0, y: 400, kante: 3000 });
  });
});

describe('erstelleProfilfoto', () => {
  const ImageVorher = global.Image;
  const { createObjectURL, revokeObjectURL } = URL;
  let gezeichnet;
  let canvas;

  const mitBild = (bild) => {
    global.Image = function Bild() {
      Object.assign(this, bild);
      Object.defineProperty(this, 'src', {
        set: () => { setTimeout(() => (bild ? this.onload() : this.onerror())); },
      });
    };
  };

  beforeEach(() => {
    gezeichnet = [];
    const ctx = {
      fillRect: (...mass) => gezeichnet.push(['fillRect', ctx.fillStyle, ...mass]),
      drawImage: (_bild, ...mass) => gezeichnet.push(['drawImage', ...mass]),
    };
    canvas = { getContext: () => ctx, toDataURL: (typ) => `data:${typ};base64,klein` };
    const createElement = document.createElement.bind(document);
    jest.spyOn(document, 'createElement').mockImplementation((tag) => (tag === 'canvas' ? canvas : createElement(tag)));
    URL.createObjectURL = jest.fn(() => 'blob:foto');
    URL.revokeObjectURL = jest.fn();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    global.Image = ImageVorher;
    Object.assign(URL, { createObjectURL, revokeObjectURL });
  });

  const datei = (typ, groesse = 10) => {
    const file = new File(['x'], 'foto', { type: typ });
    Object.defineProperty(file, 'size', { value: groesse });
    return file;
  };

  test('schneidet quadratisch zu, auf weißem Grund, und liefert ein JPEG', async () => {
    mitBild({ width: 4000, height: 3000 });
    await expect(erstelleProfilfoto(datei('image/png'))).resolves.toBe('data:image/jpeg;base64,klein');
    expect([canvas.width, canvas.height]).toEqual([PROFILFOTO_KANTE, PROFILFOTO_KANTE]);
    expect(gezeichnet).toEqual([
      ['fillRect', 'white', 0, 0, PROFILFOTO_KANTE, PROFILFOTO_KANTE],
      ['drawImage', 500, 0, 3000, 3000, 0, 0, PROFILFOTO_KANTE, PROFILFOTO_KANTE],
    ]);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:foto');
  });

  test('ein Foto über 5 MB geht, hochgeladen wird nur das kleine', async () => {
    mitBild({ width: 8064, height: 6048 });
    await expect(erstelleProfilfoto(datei('image/jpeg', 12 * 1024 * 1024))).resolves.toMatch(/^data:image\/jpeg/);
  });

  test('anderes Format und unlesbare Datei: Fehler mit Schlüssel', async () => {
    mitBild(null);
    await expect(erstelleProfilfoto(datei('application/pdf'))).rejects.toMatchObject({ schluessel: 'bildTypUngueltig' });
    await expect(erstelleProfilfoto(datei('image/jpeg'))).rejects.toMatchObject({ schluessel: 'bildHochladenFehlgeschlagen' });
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:foto');
  });
});
