/**
 * Teilen-Dialog (Paket 4): Geteilte Links landen im Link-Feld, auch wenn Android sie im Text mitgibt. Was der Import
 * aus Link und Text macht, sagt der Dialog vorher (zerlegeEingabe in linkQuelle.js).
 */
import React from 'react';
import { screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import UniversalImportModal from './UniversalImportModal';
import { renderWithProviders } from '../test-utils';

jest.mock('../utils/imageUtils', () => ({
  fileToBase64: jest.fn(),
}));

jest.mock('../utils/importRunners', () => ({
  runUniversalImport: jest.fn(),
}));

const mockEnqueueImportJob = jest.fn();
jest.mock('../contexts/RecipeImportQueueContext', () => ({
  useRecipeImportQueue: () => ({ enqueueImportJob: mockEnqueueImportJob }),
}));

const REEL = 'https://www.instagram.com/kochprofi/reel/DTXPDu9DHHb/?igsh=MWx0';
const LANGER_TEXT = `Zutaten\n${'200 g Mehl\n'.repeat(30)}Zubereitung\nAlles verrühren.`;

const feld = (bezeichnung) => screen.getByText(bezeichnung).parentElement.querySelector('input, textarea');

function oeffne(props) {
  return renderWithProviders(<UniversalImportModal onCancel={jest.fn()} userId="u1" {...props} />);
}

beforeEach(() => {
  mockEnqueueImportJob.mockReset();
});

describe('UniversalImportModal', () => {
  test('Link im geteilten Text kommt ins Link-Feld, der kurze Titel fällt weg', () => {
    oeffne({ initialTitle: 'Pasta-Reel', initialText: REEL });
    expect(feld('URL')).toHaveValue(REEL);
    expect(feld('Text')).toHaveValue('');
    expect(screen.queryByText(/nur als Quelle/)).not.toBeInTheDocument();
  });

  test('langer Text mit Link: Hinweis, dass der Link nur Quelle ist', () => {
    oeffne({ initialText: `${LANGER_TEXT}\n${REEL}` });
    expect(feld('URL')).toHaveValue('');
    expect(feld('Text')).toHaveValue(`${LANGER_TEXT}\n${REEL}`);
    expect(screen.getByText(/Der Link wird nur als Quelle gespeichert/)).toBeInTheDocument();
  });

  test('Link im Feld und kurzer Text: Hinweis, dass der Text nicht ausgewertet wird', () => {
    oeffne({ initialUrl: 'https://www.chefkoch.de/rezepte/1/x.html', initialText: 'Unbedingt probieren!' });
    expect(screen.getByText(/Der kurze Text daneben wird nicht ausgewertet/)).toBeInTheDocument();
  });

  test('Start gibt Link und Text so weiter, wie sie im Dialog stehen, Bezeichnung ist der Link', () => {
    oeffne({ initialText: `Schau mal ${REEL}` });
    fireEvent.click(screen.getByRole('button', { name: 'Import starten' }));
    expect(mockEnqueueImportJob).toHaveBeenCalledTimes(1);
    const auftrag = mockEnqueueImportJob.mock.calls[0][0];
    expect(auftrag.label).toBe(REEL);
    expect(auftrag.source).toEqual({ type: 'universal', images: [], text: '', url: REEL });
  });

  test('Adresse ohne https wird ergänzt', () => {
    oeffne({});
    fireEvent.change(feld('URL'), { target: { value: 'www.chefkoch.de/rezepte/1/x.html' } });
    fireEvent.click(screen.getByRole('button', { name: 'Import starten' }));
    expect(mockEnqueueImportJob.mock.calls[0][0].source.url).toBe('https://www.chefkoch.de/rezepte/1/x.html');
  });

  test('ungültiger Link: Meldung statt Import', () => {
    oeffne({});
    fireEvent.change(feld('URL'), { target: { value: 'kein link' } });
    fireEvent.click(screen.getByRole('button', { name: 'Import starten' }));
    expect(mockEnqueueImportJob).not.toHaveBeenCalled();
    expect(screen.getByText(/gültige URL/)).toBeInTheDocument();
  });
});
