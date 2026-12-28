import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import AtelierTasteIntroOverlay from './AtelierTasteIntroOverlay';

describe('AtelierTasteIntroOverlay', () => {
  test('renders the first card (Let\'s Taste) and the continue button', () => {
    render(<AtelierTasteIntroOverlay onContinue={() => {}} />);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText("Let's Taste")).toBeInTheDocument();
    expect(screen.getByText('7 Tage, 6 Rezepte')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Weiter: Nach dem Kochen/i })).toBeInTheDocument();
  });

  test('tapping the body text switches to the second card (The Final Bite)', () => {
    render(<AtelierTasteIntroOverlay onContinue={() => {}} />);

    fireEvent.click(screen.getByText(/Atelier-Grid/));

    expect(screen.getByText('The Final Bite')).toBeInTheDocument();
    expect(screen.getByText('Ein Rezept, dein Urteil')).toBeInTheDocument();
    expect(screen.queryByText("Let's Taste")).not.toBeInTheDocument();
  });

  // Früher markierte die zweite Karte den Such-Knopf, den es im Atelier nicht gibt: Sie stand ohne Abdunklung da (Tech-Check P20)
  test('dims the atelier behind both cards', () => {
    render(<AtelierTasteIntroOverlay onContinue={() => {}} />);
    expect(screen.getByTestId('atelier-taste-intro-scrim')).toBeInTheDocument();

    fireEvent.click(screen.getByText(/Atelier-Grid/));

    expect(screen.getByTestId('atelier-taste-intro-card-bite')).toBeInTheDocument();
    expect(screen.getByTestId('atelier-taste-intro-scrim')).toBeInTheDocument();
  });

  test('calls onContinue when the button is clicked', () => {
    const onContinue = jest.fn();
    render(<AtelierTasteIntroOverlay onContinue={onContinue} />);

    fireEvent.click(screen.getByRole('button', { name: /Weiter: Nach dem Kochen/i }));

    expect(onContinue).toHaveBeenCalledTimes(1);
  });
});
