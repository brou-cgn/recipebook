import React from 'react';
import { render, fireEvent, screen, within } from '@testing-library/react';
import RecipeCard from './RecipeCard';
import { SpracheProvider } from '../contexts/SpracheContext';
import { aktuellerHinweis, schliesseHinweis } from '../utils/hinweis';
import { GEUEBT, beendeUebung, beginneUebung } from './einfuehrung/uebung';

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

  test('das eigene Vorschaubild geht vor dem zum Teilen (Tech-Check P54)', () => {
    render(
      <RecipeCard
        recipe={{
          id: 'r3',
          title: 'Mit Vorschaubild',
          images: [{ url: 'https://example.com/foto.jpg', thumbnailUrl: 'https://example.com/karte-1.jpg', isDefault: true }],
          imageThumbnail: 'https://example.com/teilen.jpg',
        }}
        onClick={jest.fn()}
      />
    );

    const carouselProps = mockRecipeImageCarousel.mock.calls[0][0];
    expect(carouselProps.images[0].thumbnailUrl).toBe('https://example.com/karte-1.jpg');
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
describe('RecipeCard – Markierung für die Einführung des Kochbuchs', () => {
  const liste = { id: 'l1', name: 'Meine Liste', recipeIds: [] };
  const huelle = (recipe, privateLists = [liste]) => render(<RecipeCard recipe={{ id: 'r1', title: 'Test', ...recipe }} onClick={jest.fn()} privateLists={privateLists} />)
    .container.querySelector('.recipe-card-swipe-wrapper');

  test('eine Kachel, deren Rezept jede Liste einfach aufnimmt, ist markiert; aufgedeckt erst nach dem Wisch', () => {
    const wrapper = huelle({});
    expect(wrapper).toHaveAttribute('data-einfuehrung', 'kachel');
    expect(wrapper).not.toHaveAttribute('data-aufgedeckt');

    const card = wrapper.querySelector('.recipe-card');
    fireEvent.touchStart(card, { touches: [{ clientX: 0, clientY: 0 }] });
    fireEvent.touchMove(card, { touches: [{ clientX: 60, clientY: 0 }] });
    // Solange der Finger noch zieht, ist nichts aufgedeckt
    expect(wrapper).not.toHaveAttribute('data-aufgedeckt');
    fireEvent.touchEnd(card);
    expect(wrapper).toHaveAttribute('data-aufgedeckt');
  });

  test.each([
    ['ohne eigene Liste gibt es nichts aufzudecken', {}, []],
    ['ein privates Rezept bleibt in seiner Liste', { isPrivate: true }, [liste]],
    ['ein Rezept, das fest zu einer eigenen Liste gehört, fragte beim Herausnehmen nach', { groupId: 'l1' }, [liste]],
    ['ein Rezept, das schon in einer eigenen Liste liegt, nähme die Auswahl wieder heraus', {}, [{ ...liste, recipeIds: ['r1'] }]],
  ])('nicht markiert: %s', (_warum, recipe, privateLists) => {
    expect(huelle(recipe, privateLists)).not.toHaveAttribute('data-einfuehrung');
  });
});

describe('RecipeCard – die Wahl der Liste als Übung in der Einführung des Kochbuchs', () => {
  const listen = [{ id: 'l1', name: 'Meine Liste', recipeIds: [] }, { id: 'l2', name: 'Feste', recipeIds: [] }];
  const zeige = () => {
    const befehle = { onAddToPrivateList: jest.fn(), onRemoveFromPrivateList: jest.fn(), onMoveRecipeToPublic: jest.fn() };
    const { container } = render(<RecipeCard recipe={{ id: 'r1', title: 'Test' }} onClick={jest.fn()} privateLists={listen} {...befehle} />);
    // Die Einführung kennzeichnet, was die Berührung bekommt: die Fläche um die unsichtbare Auswahl (einfuehrung/kochbuch.js)
    const stelle = container.querySelector('.recipe-card-list-reveal-button');
    const auswahl = container.querySelector('.recipe-card-list-reveal-select');
    const gemeldet = jest.fn();
    stelle.addEventListener(GEUEBT, (ereignis) => gemeldet(ereignis.detail));
    return { ...befehle, stelle, auswahl, gemeldet };
  };
  const waehle = (auswahl, liste) => fireEvent.change(auswahl, { target: { value: liste } });

  test('in der Übung legt die Wahl das Rezept in keine Liste und meldet sich bei der Einführung', () => {
    const { stelle, auswahl, gemeldet, onAddToPrivateList, onRemoveFromPrivateList, onMoveRecipeToPublic } = zeige();
    beginneUebung(stelle);
    waehle(auswahl, 'l2');

    expect(onAddToPrivateList).not.toHaveBeenCalled();
    expect(onRemoveFromPrivateList).not.toHaveBeenCalled();
    expect(onMoveRecipeToPublic).not.toHaveBeenCalled();
    expect(gemeldet).toHaveBeenCalledTimes(1);
    expect(gemeldet).toHaveBeenCalledWith('l2');
    // Die Auswahl steht wieder auf ihrem Platzhalter, wie nach jeder Wahl
    expect(auswahl).toHaveValue('');
  });

  test('ist die Übung vorbei, legt dieselbe Wahl das Rezept wirklich in die Liste', () => {
    const { stelle, auswahl, gemeldet, onAddToPrivateList } = zeige();
    beginneUebung(stelle);
    waehle(auswahl, 'l1');
    beendeUebung(stelle);
    waehle(auswahl, 'l1');

    expect(onAddToPrivateList).toHaveBeenCalledTimes(1);
    expect(onAddToPrivateList).toHaveBeenCalledWith('l1', 'r1');
    expect(gemeldet).toHaveBeenCalledTimes(1);
  });

  test('ohne Einführung meldet die Kachel nichts und speichert wie immer', () => {
    const { auswahl, gemeldet, onAddToPrivateList } = zeige();
    waehle(auswahl, 'l1');

    expect(onAddToPrivateList).toHaveBeenCalledWith('l1', 'r1');
    expect(gemeldet).not.toHaveBeenCalled();
  });
});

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

// Über groupId gehört ein Rezept fest zu einer privaten Liste. Es herauszunehmen heißt, es für alle
// sichtbar zu machen (Tech-Check S40): nur Autor, Listenbesitzer und Admins, und nur nach Rückfrage.
describe('RecipeCard – aus der eigenen Liste herausnehmen', () => {
  const familie = { id: 'l1', name: 'Familie', ownerId: 'besitzer', memberIds: ['besitzer', 'autor', 'mitglied'], recipeIds: [] };
  const rezept = { id: 'r1', title: 'Omas Rouladen', authorId: 'autor', groupId: 'l1' };
  const zeige = (props = {}) => {
    const onMoveRecipeToPublic = jest.fn();
    const onRemoveFromPrivateList = jest.fn();
    const { container } = render(
      <RecipeCard
        recipe={rezept}
        privateLists={[familie]}
        onMoveRecipeToPublic={onMoveRecipeToPublic}
        onRemoveFromPrivateList={onRemoveFromPrivateList}
        {...props}
      />
    );
    fireEvent.change(container.querySelector('.recipe-card-list-reveal-select'), { target: { value: 'l1' } });
    return { onMoveRecipeToPublic, onRemoveFromPrivateList };
  };
  afterEach(() => schliesseHinweis());

  test.each([
    ['dem Autor', { id: 'autor', role: 'edit' }],
    ['dem Besitzer der Liste', { id: 'besitzer', role: 'edit' }],
    ['einem Admin', { id: 'chef', role: 'admin' }],
  ])('fragt bei %s nach und veröffentlicht erst nach der Bestätigung', (_wer, currentUser) => {
    const { onMoveRecipeToPublic } = zeige({ currentUser });
    const dialog = screen.getByRole('alertdialog', { name: 'Aus „Familie“ herausnehmen?' });
    expect(dialog).toHaveTextContent('Nimmst du es heraus, wird es für alle sichtbar.');
    expect(onMoveRecipeToPublic).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Veröffentlichen' }));
    expect(onMoveRecipeToPublic).toHaveBeenCalledWith('r1');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  test('Abbrechen lässt das Rezept, wo es ist', () => {
    const { onMoveRecipeToPublic } = zeige({ currentUser: { id: 'autor', role: 'edit' } });
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(onMoveRecipeToPublic).not.toHaveBeenCalled();
  });

  test('andere Mitglieder lesen, wer es darf, statt zu veröffentlichen', () => {
    const { onMoveRecipeToPublic } = zeige({ currentUser: { id: 'mitglied', role: 'edit' } });
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(aktuellerHinweis().text).toMatch(/nur der Autor und der Besitzer der Liste/);
    expect(onMoveRecipeToPublic).not.toHaveBeenCalled();
  });

  test('wer ein Rezept nur dazugelegt hat (recipeIds), nimmt es ohne Rückfrage wieder heraus', () => {
    const { onMoveRecipeToPublic, onRemoveFromPrivateList } = zeige({
      currentUser: { id: 'mitglied', role: 'edit' },
      recipe: { ...rezept, groupId: 'oeffentlich' },
      privateLists: [{ ...familie, recipeIds: ['r1'] }],
    });
    expect(onRemoveFromPrivateList).toHaveBeenCalledWith('l1', 'r1');
    expect(onMoveRecipeToPublic).not.toHaveBeenCalled();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  test('ein schon veröffentlichtes Rezept geht ohne Rückfrage heraus, denn es sehen längst alle', () => {
    const { onMoveRecipeToPublic } = zeige({ currentUser: { id: 'autor', role: 'edit' }, recipe: { ...rezept, publishedToPublic: true } });
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(onMoveRecipeToPublic).toHaveBeenCalledWith('r1');
  });

  test('bei einem schon veröffentlichten Rezept behauptet der Hinweis nicht, es würde erst sichtbar', () => {
    const { onMoveRecipeToPublic } = zeige({ currentUser: { id: 'mitglied', role: 'edit' }, recipe: { ...rezept, publishedToPublic: true } });
    expect(aktuellerHinweis().text).toBe('Dieses Rezept können nur der Autor und der Besitzer der Liste herausnehmen.');
    expect(onMoveRecipeToPublic).not.toHaveBeenCalled();
  });

  test('ein Entwurf bleibt in seiner Liste, mit Hinweis', () => {
    const { onMoveRecipeToPublic } = zeige({ currentUser: { id: 'autor', role: 'edit' }, recipe: { ...rezept, isPrivate: true } });
    expect(aktuellerHinweis().text).toMatch(/^Private Rezepte können nicht/);
    expect(onMoveRecipeToPublic).not.toHaveBeenCalled();
  });
});
