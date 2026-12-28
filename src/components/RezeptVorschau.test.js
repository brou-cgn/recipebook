import { screen, fireEvent, act } from '@testing-library/react';
import { renderWithProviders } from '../test-utils';
import RezeptVorschau, { vorschauBild, vorschauZutaten, MAX_ZUTATEN } from './RezeptVorschau';

const rezept = {
  id: 'r1',
  title: 'Winterlicher Feldsalat',
  portionen: 4,
  kochdauer: 20,
  image: 'https://example.test/feldsalat.jpg',
  ingredients: [
    { type: 'heading', text: 'Salat' },
    '200 g Feldsalat',
    { type: 'ingredient', text: '1 Birne' },
    { type: 'heading', text: 'Dressing' },
    '2 EL #recipe:abc:Senf-Vinaigrette',
  ],
};

describe('vorschauZutaten', () => {
  test('Überschriften vor ihren Zutaten, verlinkte Rezepte mit Menge und Namen', () => {
    const { zeilen, rest } = vorschauZutaten(rezept.ingredients);
    expect(zeilen).toEqual([
      { art: 'ueberschrift', text: 'Salat' },
      { art: 'zutat', text: '200 g Feldsalat' },
      { art: 'zutat', text: '1 Birne' },
      { art: 'ueberschrift', text: 'Dressing' },
      { art: 'zutat', text: '2 EL Senf-Vinaigrette' },
    ]);
    expect(rest).toBe(0);
  });

  test('zeigt höchstens MAX_ZUTATEN, den Rest als Zahl; keine Überschrift ohne Platz für Zutaten', () => {
    const viele = Array.from({ length: MAX_ZUTATEN + 3 }, (_, i) => `Zutat ${i + 1}`);
    const { zeilen, rest } = vorschauZutaten([...viele.slice(0, MAX_ZUTATEN), { type: 'heading', text: 'Später' }, ...viele.slice(MAX_ZUTATEN)]);
    expect(zeilen.filter((z) => z.art === 'zutat')).toHaveLength(MAX_ZUTATEN);
    expect(zeilen.some((z) => z.text === 'Später')).toBe(false);
    expect(rest).toBe(3);
  });

  test('übersteht leere und fehlerhafte Einträge', () => {
    expect(vorschauZutaten(undefined)).toEqual({ zeilen: [], rest: 0 });
    expect(vorschauZutaten([null, '', { text: '  ' }, 'Salz'])).toEqual({ zeilen: [{ art: 'zutat', text: 'Salz' }], rest: 0 });
  });
});

describe('vorschauBild', () => {
  // Dieselbe Regel wie alle Ansichten (rezeptBilder.js): die Galerie geht vor dem alten Einzelfeld.
  // Bis PR 2a (Tech-Check P34) nahm die Vorschau das Einzelfeld zuerst; in den Daten stimmen beide
  // überein, die Anzeige ändert sich dadurch nicht.
  test('nimmt das Standardbild der Galerie, sonst das einzelne Bild', () => {
    expect(vorschauBild({ image: 'a.jpg', images: [{ url: 'b.jpg', isDefault: true }] })).toBe('b.jpg');
    expect(vorschauBild({ images: [{ url: 'b.jpg' }, { url: 'c.jpg', isDefault: true }] })).toBe('c.jpg');
    expect(vorschauBild({ image: 'a.jpg' })).toBe('a.jpg');
    expect(vorschauBild({})).toBeNull();
  });

  test('zeigt ohne eigenes Bild das Kategoriebild', () => {
    const kategorieBilder = [{ id: 'k1', image: 'kategorie.jpg', categories: ['Dessert'] }];
    expect(vorschauBild({ speisekategorie: ['Dessert'] }, kategorieBilder)).toBe('kategorie.jpg');
    expect(vorschauBild({ speisekategorie: ['Suppe'] }, kategorieBilder)).toBeNull();
  });
});

describe('RezeptVorschau', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  const zeige = (props = {}, sprache = 'de') => {
    const onSchliessen = jest.fn();
    const onHinzufuegen = jest.fn();
    renderWithProviders(
      <RezeptVorschau
        rezept={rezept}
        hinweis="Version 2 · von Ben"
        onSchliessen={onSchliessen}
        aktionen={[{ id: 'hinzufuegen', label: 'Zum Menü hinzufügen', onClick: onHinzufuegen }]}
        {...props}
      />,
      { sprache }
    );
    return { onSchliessen, onHinzufuegen };
  };

  test('zeigt Bild, Titel, Hinweis, Eckdaten und Zutaten als modalen Dialog', () => {
    zeige();
    const dialog = screen.getByRole('dialog', { name: 'Vorschau: Winterlicher Feldsalat' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByRole('heading', { name: 'Winterlicher Feldsalat' })).toBeInTheDocument();
    expect(screen.getByText('Version 2 · von Ben')).toBeInTheDocument();
    expect(screen.getByText('4 Portionen · 20 Min.')).toBeInTheDocument();
    expect(screen.getByText('2 EL Senf-Vinaigrette')).toBeInTheDocument();
    expect(dialog.querySelector('img.rezept-vorschau-bild')).toHaveAttribute('src', rezept.image);
  });

  test('die erste Aktion bekommt den Fokus; Tippen führt sie aus und schließt', () => {
    jest.useFakeTimers();
    const { onSchliessen, onHinzufuegen } = zeige();
    const aktion = screen.getByRole('menuitem', { name: 'Zum Menü hinzufügen' });
    expect(aktion).toHaveFocus();

    fireEvent.click(aktion);
    expect(onHinzufuegen).toHaveBeenCalledTimes(1);
    act(() => { jest.advanceTimersByTime(300); });
    expect(onSchliessen).toHaveBeenCalledTimes(1);
  });

  test('Fokusring erst nach einer Taste, nicht schon nach langem Druck oder Rechtsklick', () => {
    zeige();
    const dialog = screen.getByRole('dialog');
    expect(screen.getByRole('menuitem', { name: 'Zum Menü hinzufügen' })).toHaveFocus();
    expect(dialog).not.toHaveClass('rezept-vorschau--tastatur');

    fireEvent.keyDown(document.activeElement, { key: 'Tab' });
    expect(dialog).toHaveClass('rezept-vorschau--tastatur');
  });

  test('Tippen neben die Karte und Escape schließen, Tippen auf die Karte nicht', () => {
    jest.useFakeTimers();
    const { onSchliessen } = zeige();

    fireEvent.click(screen.getByRole('dialog'));
    act(() => { jest.advanceTimersByTime(300); });
    expect(onSchliessen).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId('rezept-vorschau-overlay'));
    act(() => { jest.advanceTimersByTime(300); });
    expect(onSchliessen).toHaveBeenCalledTimes(1);
  });

  test('Escape schließt', () => {
    jest.useFakeTimers();
    const { onSchliessen } = zeige();
    fireEvent.keyDown(document, { key: 'Escape' });
    act(() => { jest.advanceTimersByTime(300); });
    expect(onSchliessen).toHaveBeenCalledTimes(1);
  });

  test('ohne Zutaten und Bild ein Hinweis statt leerer Liste', () => {
    zeige({ rezept: { id: 'x', title: 'Leer' }, hinweis: null, aktionen: [] });
    expect(screen.getByText('Keine Zutaten aufgelistet')).toBeInTheDocument();
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(document.querySelector('img')).toBeNull();
  });

  test('auf Englisch', () => {
    zeige({}, 'en');
    expect(screen.getByRole('dialog', { name: 'Preview: Winterlicher Feldsalat' })).toBeInTheDocument();
    expect(screen.getByText('4 servings · 20 min')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Close preview' })).toBeInTheDocument();
  });
});
