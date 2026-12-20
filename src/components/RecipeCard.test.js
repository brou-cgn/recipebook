import React from 'react';
import { render, fireEvent } from '@testing-library/react';
import RecipeCard from './RecipeCard';
import { SpracheProvider } from '../contexts/SpracheContext';

const mockRecipeImageCarousel = jest.fn();

// Der Ersatz trägt die Klasse der Spur des echten Karussells: Daran erkennt die Kachel, dass eine
// Berührung im Karussell beginnt (utils/bildkarussell.js)
jest.mock('./RecipeImageCarousel', () => (props) => {
  mockRecipeImageCarousel(props);
  return require('react').createElement('div', { className: 'ric-track', 'data-testid': 'mock-carousel' });
});
jest.mock('./RecipeRating', () => () => <div data-testid="mock-rating" />);

describe('RecipeCard thumbnail handling', () => {
  beforeEach(() => {
    mockRecipeImageCarousel.mockClear();
  });

  test('does not inject recipe.imageThumbnail for default category images', () => {
    render(
      <RecipeCard
        recipe={{
          id: 'r1',
          title: 'Kategorie-Rezept',
          image: 'data:image/png;base64,category-default',
          imageThumbnail: 'https://example.com/thumb.jpg',
        }}
        onClick={jest.fn()}
      />
    );

    const carouselProps = mockRecipeImageCarousel.mock.calls[0][0];
    expect(carouselProps.images[0].thumbnailUrl).toBeUndefined();
  });

  test('keeps recipe.imageThumbnail for custom remote images', () => {
    render(
      <RecipeCard
        recipe={{
          id: 'r2',
          title: 'Eigenes Rezeptbild',
          image: 'https://example.com/custom.jpg',
          imageThumbnail: 'https://example.com/custom-thumb.jpg',
        }}
        onClick={jest.fn()}
      />
    );

    const carouselProps = mockRecipeImageCarousel.mock.calls[0][0];
    expect(carouselProps.images[0].thumbnailUrl).toBe('https://example.com/custom-thumb.jpg');
  });
});

describe('RecipeCard swipe-to-reveal list button', () => {
  const privateLists = [{ id: 'l1', name: 'Meine Liste', recipeIds: [] }];

  const swipe = (card, points) => {
    fireEvent.touchStart(card, { touches: [{ clientX: points[0].x, clientY: points[0].y }] });
    points.slice(1).forEach(({ x, y }) => {
      fireEvent.touchMove(card, { touches: [{ clientX: x, clientY: y }] });
    });
    fireEvent.touchEnd(card);
  };

  test('right swipe past threshold reveals the list button', () => {
    const { container } = render(
      <RecipeCard
        recipe={{ id: 'r1', title: 'Test' }}
        onClick={jest.fn()}
        privateLists={privateLists}
      />
    );
    const card = container.querySelector('.recipe-card');

    swipe(card, [{ x: 0, y: 0 }, { x: 60, y: 0 }]);

    expect(card).toHaveStyle('transform: translateX(80px)');
  });

  test('left swipe past threshold collapses a revealed card back', () => {
    const { container } = render(
      <RecipeCard
        recipe={{ id: 'r1', title: 'Test' }}
        onClick={jest.fn()}
        privateLists={privateLists}
      />
    );
    const card = container.querySelector('.recipe-card');

    swipe(card, [{ x: 0, y: 0 }, { x: 60, y: 0 }]);
    expect(card).toHaveStyle('transform: translateX(80px)');

    swipe(card, [{ x: 200, y: 0 }, { x: 140, y: 0 }]);

    expect(card).toHaveStyle('transform: translateX(0px)');
  });

  test('small left drag on a revealed card snaps back open', () => {
    const { container } = render(
      <RecipeCard
        recipe={{ id: 'r1', title: 'Test' }}
        onClick={jest.fn()}
        privateLists={privateLists}
      />
    );
    const card = container.querySelector('.recipe-card');

    swipe(card, [{ x: 0, y: 0 }, { x: 60, y: 0 }]);
    expect(card).toHaveStyle('transform: translateX(80px)');

    swipe(card, [{ x: 200, y: 0 }, { x: 185, y: 0 }]);

    expect(card).toHaveStyle('transform: translateX(80px)');
  });

  test('freezes carousel pointer events while the list button is revealed', () => {
    const { container } = render(
      <RecipeCard
        recipe={{ id: 'r1', title: 'Test', image: 'https://example.com/img.jpg' }}
        onClick={jest.fn()}
        privateLists={privateLists}
      />
    );
    const card = container.querySelector('.recipe-card');
    const imageWrapper = container.querySelector('.recipe-image');

    expect(imageWrapper).not.toHaveStyle('pointer-events: none');

    swipe(card, [{ x: 0, y: 0 }, { x: 60, y: 0 }]);

    expect(imageWrapper).toHaveStyle('pointer-events: none');
  });

  // Die Klasse begrenzt die App seitlich (RecipeList.css), solange die Karte über den
  // Bildschirmrand ragt; sonst ließ sich die ganze Seite nach links und rechts schieben.
  test('markiert die Karte als verschoben, solange sie zur Seite geschoben ist', () => {
    const { container } = render(
      <RecipeCard
        recipe={{ id: 'r1', title: 'Test' }}
        onClick={jest.fn()}
        privateLists={privateLists}
      />
    );
    const wrapper = container.querySelector('.recipe-card-swipe-wrapper');
    const card = container.querySelector('.recipe-card');

    expect(wrapper).not.toHaveClass('recipe-card-swipe-wrapper--verschoben');

    swipe(card, [{ x: 0, y: 0 }, { x: 60, y: 0 }]);
    expect(wrapper).toHaveClass('recipe-card-swipe-wrapper--verschoben');

    swipe(card, [{ x: 200, y: 0 }, { x: 140, y: 0 }]);
    expect(wrapper).not.toHaveClass('recipe-card-swipe-wrapper--verschoben');
  });
});

// Rückmeldung 20.12.2026: Zurückwischen im Bildkarussell und Wischen der Kachel nutzen dieselbe
// Fingerbewegung. Das Karussell gewinnt, solange es nicht auf dem ersten Bild steht.
describe('RecipeCard – Wischen im Bildkarussell', () => {
  const privateLists = [{ id: 'l1', name: 'Meine Liste', recipeIds: [] }];
  const recipe = {
    id: 'r1',
    title: 'Test',
    images: [
      { url: 'https://example.com/a.jpg', isDefault: true },
      { url: 'https://example.com/b.jpg' },
    ],
  };

  // Im Browser geht jedes touchmove an das Element, auf dem der Finger aufgesetzt hat
  const wischen = (ziel, points) => {
    fireEvent.touchStart(ziel, { touches: [{ clientX: points[0].x, clientY: points[0].y }] });
    points.slice(1).forEach(({ x, y }) => {
      fireEvent.touchMove(ziel, { touches: [{ clientX: x, clientY: y }] });
    });
    fireEvent.touchEnd(ziel);
  };

  const aufBild = (spur, nummer) => {
    Object.defineProperty(spur, 'scrollLeft', { configurable: true, value: (nummer - 1) * 300 });
  };

  const rendern = () => {
    const { container, getByTestId } = render(
      <RecipeCard recipe={recipe} onClick={jest.fn()} privateLists={privateLists} />
    );
    return { card: container.querySelector('.recipe-card'), spur: getByTestId('mock-carousel') };
  };

  test('auf Bild 2 blättert das Karussell zurück, die Kachel bleibt stehen', () => {
    const { card, spur } = rendern();
    aufBild(spur, 2);

    wischen(spur, [{ x: 0, y: 0 }, { x: 60, y: 0 }]);

    expect(card).toHaveStyle('transform: translateX(0px)');
  });

  test('auf Bild 1 schiebt dasselbe Wischen die Kachel zur Seite', () => {
    const { card, spur } = rendern();
    aufBild(spur, 1);

    wischen(spur, [{ x: 0, y: 0 }, { x: 60, y: 0 }]);

    expect(card).toHaveStyle('transform: translateX(80px)');
  });

  test('außerhalb des Bildes schiebt das Wischen die Kachel, auch wenn das Karussell auf Bild 2 steht', () => {
    const { card, spur } = rendern();
    aufBild(spur, 2);

    wischen(card.querySelector('.recipe-card-content'), [{ x: 0, y: 0 }, { x: 60, y: 0 }]);

    expect(card).toHaveStyle('transform: translateX(80px)');
  });

  test('entschieden wird beim Aufsetzen: zurück auf Bild 1, erst das nächste Wischen schiebt die Kachel', () => {
    const { card, spur } = rendern();
    aufBild(spur, 2);

    wischen(spur, [{ x: 0, y: 0 }, { x: 60, y: 0 }]);
    expect(card).toHaveStyle('transform: translateX(0px)');

    aufBild(spur, 1);
    wischen(spur, [{ x: 0, y: 0 }, { x: 60, y: 0 }]);
    expect(card).toHaveStyle('transform: translateX(80px)');
  });
});

describe('RecipeCard – übersetzter Titel (Mehrsprachigkeit PR 3)', () => {
  const recipe = {
    id: 'r9',
    title: 'Omas Apfelkuchen',
    titelUebersetzung: { quelle: 'Omas Apfelkuchen', originalSprache: 'de', de: 'Omas Apfelkuchen', en: 'Grandma’s apple cake', fr: 'Gâteau de mamie' },
  };

  test('zeigt den Titel in der geltenden Sprache, wenn übersetzte Inhalte an sind', () => {
    const { container } = render(
      <SpracheProvider profilSprache="en" inhalteUebersetzen speicher={null}>
        <RecipeCard recipe={recipe} onClick={jest.fn()} />
      </SpracheProvider>
    );
    expect(container.querySelector('h3')).toHaveTextContent('Grandma’s apple cake');
  });

  test('sonst das Original', () => {
    const { container } = render(
      <SpracheProvider profilSprache="en" speicher={null}>
        <RecipeCard recipe={recipe} onClick={jest.fn()} />
      </SpracheProvider>
    );
    expect(container.querySelector('h3')).toHaveTextContent('Omas Apfelkuchen');
  });
});

describe('RecipeCard – übersetzte Kulinarik (Mehrsprachigkeit PR 5)', () => {
  test('zeigt die Kulinarik in der geltenden Sprache', () => {
    const { container } = render(
      <SpracheProvider
        profilSprache="fr"
        inhalteUebersetzen
        listenUebersetzungen={{ cuisineTypes: [{ wert: 'Italienische Küche', en: 'Italian cuisine', fr: 'Cuisine italienne' }] }}
        speicher={null}
      >
        <RecipeCard recipe={{ id: 'k1', title: 'Pasta', kulinarik: ['Italienische Küche', 'Deutsche Küche'] }} onClick={jest.fn()} />
      </SpracheProvider>
    );
    expect(Array.from(container.querySelectorAll('.kulinarik-tag')).map((tag) => tag.textContent))
      .toEqual(['Cuisine italienne', 'Deutsche Küche']);
  });
});

// Kategoriebilder (Tech-Check P34, PR 2a): Liste mit Rezepten ohne image und images
describe('RecipeCard – Rezept ohne eigenes Bild', () => {
  const { _kategorieBilderFuerTests } = require('../utils/rezeptBilder');
  const KUCHEN_BILD = 'https://storage.example.com/kategorie-kuchen.jpg';

  beforeEach(() => {
    mockRecipeImageCarousel.mockClear();
    _kategorieBilderFuerTests([{ id: 'kat-kuchen', image: KUCHEN_BILD, categories: ['Kuchen'], order: 0 }]);
  });

  test('zeigt das Kategoriebild, ohne ein altes Vorschaubild darüberzulegen', () => {
    render(
      <RecipeCard
        recipe={{
          id: 'r3',
          title: 'Apfelkuchen',
          speisekategorie: ['Kuchen'],
          imageThumbnail: 'https://example.com/altes-eigenes-foto-thumb.jpg',
        }}
        onClick={jest.fn()}
      />
    );

    const carouselProps = mockRecipeImageCarousel.mock.calls[0][0];
    expect(carouselProps.images).toEqual([{ url: KUCHEN_BILD, isDefault: true, kategoriebild: true }]);
  });

  test('ohne passendes Kategoriebild kein Bild (wie bisher)', () => {
    render(<RecipeCard recipe={{ id: 'r4', title: 'Brot', speisekategorie: ['Brot'] }} onClick={jest.fn()} />);
    expect(mockRecipeImageCarousel).not.toHaveBeenCalled();
  });

  test('eigene Bilder bleiben, wie sie sind', () => {
    const images = [{ url: 'https://example.com/b.jpg' }, { url: 'https://example.com/a.jpg', isDefault: true }];
    render(<RecipeCard recipe={{ id: 'r5', title: 'Tiramisu', speisekategorie: ['Kuchen'], images }} onClick={jest.fn()} />);
    const carouselProps = mockRecipeImageCarousel.mock.calls[0][0];
    expect(carouselProps.images.map((b) => b.url)).toEqual(['https://example.com/a.jpg', 'https://example.com/b.jpg']);
  });
});
