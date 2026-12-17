import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../test-utils';
import { SpracheProvider } from '../contexts/SpracheContext';
import WeinAnalyseModal from './WeinAnalyseModal';

const mockAnalysiereWeinUrl = jest.fn();
jest.mock('../utils/weinAnalyseService', () => ({
  analysiereWeinUrl: (...args) => mockAnalysiereWeinUrl(...args),
}));

const ERKANNT = {
  erkannt: true,
  name: 'Riesling Kabinett',
  art: 'weisswein',
  herkunftsland: 'DE',
  rebsorten: ['Riesling'],
  geschmacksprofil: ['feinherb'],
  geschaetzt: false,
  seiteGelesen: true,
  url: 'https://weingut.example/riesling',
};

// Wie in src/index.js: StrictMode an der Wurzel. Darunter verschachtelt (innerhalb der Test-Provider) simuliert
// React das Aus- und Wiedereinhängen nicht, der Test sähe den Fehler dann nicht.
function renderStrict(ui) {
  return render(
    <React.StrictMode>
      <SpracheProvider profilSprache="de" speicher={null}>{ui}</SpracheProvider>
    </React.StrictMode>
  );
}

describe('WeinAnalyseModal', () => {
  beforeEach(() => {
    mockAnalysiereWeinUrl.mockReset();
  });

  // StrictMode hängt im Dev-Modus einmal aus und wieder ein. Blieb der Merker „Fenster offen“ danach auf false,
  // fiel jedes Ergebnis weg und der Spinner lief endlos (im Dev-Server und in den Screenshots aufgefallen).
  it('liefert das Ergebnis auch unter StrictMode an onErgebnis', async () => {
    mockAnalysiereWeinUrl.mockResolvedValue(ERKANNT);
    const onErgebnis = jest.fn();
    renderStrict(
      <WeinAnalyseModal initialUrl="https://weingut.example/riesling" onCancel={jest.fn()} onErgebnis={onErgebnis} />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Analysieren' }));

    await waitFor(() => expect(onErgebnis).toHaveBeenCalledTimes(1));
    expect(onErgebnis.mock.calls[0][0]).toMatchObject({ name: 'Riesling Kabinett', url: 'https://weingut.example/riesling' });
  });

  it('zeigt Fehler auch unter StrictMode und beendet das Laden', async () => {
    mockAnalysiereWeinUrl.mockRejectedValue(Object.assign(new Error('x'), { grund: 'tageslimit' }));
    renderStrict(
      <WeinAnalyseModal initialUrl="https://weingut.example/riesling" onCancel={jest.fn()} onErgebnis={jest.fn()} />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Analysieren' }));

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByLabelText('Weblink')).not.toBeDisabled();
  });

  it('gibt eine späte Antwort nach dem Schließen nicht mehr weiter', async () => {
    let antworten;
    mockAnalysiereWeinUrl.mockReturnValue(new Promise((resolve) => { antworten = resolve; }));
    const onErgebnis = jest.fn();
    const { unmount } = renderWithProviders(
      <WeinAnalyseModal initialUrl="https://weingut.example/riesling" onCancel={jest.fn()} onErgebnis={onErgebnis} />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Analysieren' }));
    unmount();
    await act(async () => { antworten(ERKANNT); });

    expect(onErgebnis).not.toHaveBeenCalled();
  });
});
