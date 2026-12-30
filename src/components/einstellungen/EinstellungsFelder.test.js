import { useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { BildFeld, TextFeld, ZahlFeld } from './EinstellungsFelder';
import { fileToBase64, compressImage } from '../../utils/imageUtils';
import { zeigeHinweis } from '../../utils/hinweis';

jest.mock('../../utils/imageUtils');
jest.mock('../../utils/hinweis');

let werte;
function Seite({ Feld, anfang, ...props }) {
  const [stand, setStand] = useState(anfang);
  werte = stand;
  return <Feld label="Wert:" hinweis="Hinweis" {...props} feld="x" werte={stand} setze={(feld, wert) => setStand((bisher) => ({ ...bisher, [feld]: wert }))} />;
}
const tippe = (text) => fireEvent.change(screen.getByLabelText('Wert:'), { target: { value: text } });

describe('ZahlFeld', () => {
  test('lässt sich leeren und neu beschreiben; was unterwegs nicht gilt, wird nicht übernommen', () => {
    render(<Seite Feld={ZahlFeld} anfang={{ x: 30 }} min={5} max={365} />);
    const feld = screen.getByLabelText('Wert:');
    tippe('');
    expect(feld).toHaveValue(null);
    tippe('1');
    expect(feld).toHaveValue(1);
    expect(werte.x).toBe(30);
    tippe('14');
    expect(werte.x).toBe(14);
    tippe('999');
    fireEvent.blur(feld);
    expect(feld).toHaveValue(14);
  });

  test('mit einem Text für „kein Wert“ heißt leer null', () => {
    render(<Seite Feld={ZahlFeld} anfang={{ x: 7 }} min={1} leer="∞ permanent" />);
    tippe('');
    expect(werte.x).toBeNull();
    fireEvent.blur(screen.getByLabelText('Wert:'));
    expect(screen.getByPlaceholderText('∞ permanent')).toHaveValue(null);
  });

  test('Nachkommastellen nur, wo es sie gibt', () => {
    const { unmount } = render(<Seite Feld={ZahlFeld} anfang={{ x: 1 }} min={0} />);
    tippe('2.7');
    expect(werte.x).toBe(2);
    unmount();
    render(<Seite Feld={ZahlFeld} anfang={{ x: 1 }} min={0} step="0.5" />);
    tippe('2.5');
    expect(werte.x).toBe(2.5);
  });
});

test('TextFeld: ein- oder mehrzeilig, nicht gepflegt bleibt leer', () => {
  const { unmount } = render(<Seite Feld={TextFeld} anfang={{ x: null }} />);
  expect(screen.getByLabelText('Wert:')).toHaveValue('');
  tippe('Neu');
  expect(werte.x).toBe('Neu');
  unmount();
  render(<Seite Feld={TextFeld} anfang={{ x: 'Zeile' }} mehrzeilig />);
  expect(screen.getByLabelText('Wert:').tagName).toBe('TEXTAREA');
});

describe('BildFeld', () => {
  const datei = new File(['x'], 'logo.png', { type: 'image/png' });
  const oeffne = (props) => render(<Seite Feld={BildFeld} anfang={{ x: null }} alt="Logo" hochladen="Logo hochladen" vorschau={32} {...props} />);
  const waehle = () => fireEvent.change(document.getElementById('xFile'), { target: { files: [datei] } });

  test('zeigt das verkleinerte Bild und nimmt es wieder weg', async () => {
    fileToBase64.mockResolvedValue('data:gross');
    compressImage.mockResolvedValue('data:klein');
    oeffne();
    waehle();
    expect(await screen.findByRole('img', { name: 'Logo' })).toHaveAttribute('src', 'data:klein');
    fireEvent.click(screen.getByRole('button', { name: 'Entfernen' }));
    expect(werte.x).toBeNull();
    expect(screen.getByText('Logo hochladen')).toBeInTheDocument();
  });

  test('ein Fehler wird gemeldet und lässt das bisherige Bild stehen', async () => {
    fileToBase64.mockRejectedValue(new Error('Bild ist zu groß'));
    oeffne({ anfang: { x: 'data:alt' } });
    waehle();
    await waitFor(() => expect(zeigeHinweis).toHaveBeenCalledWith('Bild ist zu groß', { art: 'fehler' }));
    expect(screen.getByRole('img', { name: 'Logo' })).toHaveAttribute('src', 'data:alt');
  });
});
