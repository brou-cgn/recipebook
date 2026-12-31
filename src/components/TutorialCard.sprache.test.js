import React from 'react';
import { screen, fireEvent } from '@testing-library/react';
import TutorialCard from './TutorialCard';
import { renderWithProviders } from '../test-utils';

// Mehrsprachigkeit PR 6w: Der Titel erscheint übersetzt, auf der Karte wie im Video-Fenster.
const tutorial = {
  id: 'tut-1',
  title: 'Pizzateig schleifen',
  videoUrl: 'https://www.youtube.com/watch?v=abcdefghijk',
  category: 'teig',
  textUebersetzung: {
    quelle: { name: 'Pizzateig schleifen', description: '' },
    en: { name: 'Shaping pizza dough', description: '' },
  },
};

describe('TutorialCard in anderer Sprache', () => {
  test('Englisch: Titel und Vorlesename der Karte, Titel des Video-Fensters', () => {
    renderWithProviders(<TutorialCard tutorial={tutorial} onEdit={() => {}} />, { sprache: 'en', inhalteUebersetzen: true });
    expect(screen.getByRole('heading', { name: 'Shaping pizza dough' })).toBeInTheDocument();
    const karte = screen.getByRole('button', { name: 'Play video “Shaping pizza dough”' });
    expect(karte).toHaveAttribute('title', 'Shaping pizza dough (long press to edit)');
    fireEvent.click(karte);
    expect(screen.getByRole('dialog')).toHaveTextContent('Shaping pizza dough');
    expect(document.body).not.toHaveTextContent('Pizzateig');
  });

  test('Deutsch und ohne passende Übersetzung: das Original', () => {
    const { unmount } = renderWithProviders(<TutorialCard tutorial={tutorial} />, { inhalteUebersetzen: true });
    expect(screen.getByRole('heading', { name: 'Pizzateig schleifen' })).toBeInTheDocument();
    unmount();
    renderWithProviders(<TutorialCard tutorial={{ ...tutorial, title: 'Teig kneten' }} />, { sprache: 'en', inhalteUebersetzen: true });
    expect(screen.getByRole('heading', { name: 'Teig kneten' })).toBeInTheDocument();
  });
});
