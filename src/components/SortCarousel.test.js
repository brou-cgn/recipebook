import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import SortCarousel, { SORT_OPTIONS } from './SortCarousel';
import { renderWithProviders } from '../test-utils';

describe('SortCarousel', () => {
  test('renders all option labels', () => {
    render(<SortCarousel activeSort="alphabetical" onSortChange={() => {}} />);
    SORT_OPTIONS.forEach(opt => {
      expect(screen.getByText(opt.label)).toBeInTheDocument();
    });
  });

  test('active item has aria-selected=true', () => {
    render(<SortCarousel activeSort="newest" onSortChange={() => {}} />);
    const activeItem = screen.getByRole('tab', { name: 'Neue Rezepte' });
    expect(activeItem).toHaveAttribute('aria-selected', 'true');
    expect(activeItem).toHaveClass('sort-carousel-item--active');
  });

  test('non-active items have aria-selected=false', () => {
    render(<SortCarousel activeSort="newest" onSortChange={() => {}} />);
    const inactiveItem = screen.getByRole('tab', { name: 'Alphabetisch' });
    expect(inactiveItem).toHaveAttribute('aria-selected', 'false');
    expect(inactiveItem).not.toHaveClass('sort-carousel-item--active');
  });

  test('sagt der Einführung des Kochbuchs, welche Pille welche Sortierung ist und welche gerade kein Rezept zeigt', () => {
    render(<SortCarousel activeSort="alphabetical" onSortChange={() => {}} leer={['newest']} />);
    expect(screen.getAllByRole('tab').map((pille) => pille.dataset.sortierung)).toEqual(SORT_OPTIONS.map((o) => o.id));
    expect(screen.getByRole('tab', { name: 'Neue Rezepte' })).toHaveAttribute('data-leer');
    expect(screen.getByRole('tab', { name: 'Nach Bewertung' })).not.toHaveAttribute('data-leer');
  });

  test('clicking an option selects it directly', () => {
    const handleChange = jest.fn();
    render(<SortCarousel activeSort="alphabetical" onSortChange={handleChange} />);

    fireEvent.click(screen.getByRole('tab', { name: 'Im Trend' }));

    expect(handleChange).toHaveBeenCalledWith('trending');
  });

  test('clicking the already-active option does not call onSortChange', () => {
    const handleChange = jest.fn();
    render(<SortCarousel activeSort="alphabetical" onSortChange={handleChange} />);

    fireEvent.click(screen.getByRole('tab', { name: 'Alphabetisch' }));

    expect(handleChange).not.toHaveBeenCalled();
  });

  test('only the active option is reachable via Tab (roving tabindex)', () => {
    render(<SortCarousel activeSort="rating" onSortChange={() => {}} />);

    expect(screen.getByRole('tab', { name: 'Nach Bewertung' })).toHaveAttribute('tabIndex', '0');
    expect(screen.getByRole('tab', { name: 'Alphabetisch' })).toHaveAttribute('tabIndex', '-1');
  });

  test('keyboard: ArrowRight selects the next option', () => {
    const handleChange = jest.fn();
    render(<SortCarousel activeSort="alphabetical" onSortChange={handleChange} />);

    fireEvent.keyDown(screen.getByRole('tab', { name: 'Alphabetisch' }), { key: 'ArrowRight' });

    expect(handleChange).toHaveBeenCalledWith('trending');
  });

  test('keyboard: ArrowLeft wraps around to the last option', () => {
    const handleChange = jest.fn();
    render(<SortCarousel activeSort="alphabetical" onSortChange={handleChange} />);

    fireEvent.keyDown(screen.getByRole('tab', { name: 'Alphabetisch' }), { key: 'ArrowLeft' });

    expect(handleChange).toHaveBeenCalledWith(SORT_OPTIONS[SORT_OPTIONS.length - 1].id);
  });

  test('has an accessible tablist role', () => {
    render(<SortCarousel activeSort="alphabetical" onSortChange={() => {}} />);
    expect(screen.getByRole('tablist', { name: 'Sortierung' })).toBeInTheDocument();
  });
});

describe('SortCarousel: gewählte Sortierung in der Mitte (Tech-Check P77)', () => {
  const lage = (el, werte) => Object.entries(werte).forEach(([name, value]) => Object.defineProperty(el, name, { configurable: true, value }));

  afterEach(() => { delete Element.prototype.scrollTo; delete Element.prototype.scrollIntoView; });

  test('bewegt nur die Leiste, nie die Seite, und gleitet erst beim Umschalten', () => {
    Element.prototype.scrollTo = jest.fn();
    Element.prototype.scrollIntoView = jest.fn();
    const { rerender } = render(<SortCarousel activeSort="alphabetical" onSortChange={() => {}} />);
    const leiste = screen.getByRole('tablist');
    expect(Element.prototype.scrollTo.mock.contexts[0]).toBe(leiste);
    expect(Element.prototype.scrollTo).toHaveBeenLastCalledWith({ left: 0, behavior: 'auto' });

    lage(leiste, { offsetLeft: 10, clientWidth: 300 });
    lage(screen.getByRole('tab', { name: 'Nach Bewertung' }), { offsetLeft: 410, offsetWidth: 100 });
    rerender(<SortCarousel activeSort="rating" onSortChange={() => {}} />);
    expect(Element.prototype.scrollTo.mock.contexts[1]).toBe(leiste);
    expect(Element.prototype.scrollTo).toHaveBeenLastCalledWith({ left: 300, behavior: 'smooth' });
    expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
  });
});

describe('SortCarousel in anderer Sprache (Mehrsprachigkeit PR 6d)', () => {
  test('zeigt die Sortierungen auf Englisch, die IDs bleiben', () => {
    const onSortChange = jest.fn();
    renderWithProviders(<SortCarousel activeSort="newest" onSortChange={onSortChange} />, { sprache: 'en' });
    expect(screen.getByRole('tablist', { name: 'Sort order' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'New recipes' })).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(screen.getByRole('tab', { name: 'By rating' }));
    expect(onSortChange).toHaveBeenCalledWith('rating');
  });
});
