import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../test-utils';
import { SpracheProvider } from '../contexts/SpracheContext';
import WeinAnalyseEingabe from './WeinAnalyseEingabe';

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

describe('WeinAnalyseEingabe', () => {
  beforeEach(() => {
    mockAnalysiereWeinUrl.mockReset();
  });

  // StrictMode hängt im Dev-Modus einmal aus und wieder ein. Blieb der Merker „Fenster offen“ danach auf false,
  // fiel jedes Ergebnis weg und der Spinner lief endlos (im Dev-Server und in den Screenshots aufgefallen).
  it('liefert das Ergebnis auch unter StrictMode an onErgebnis', async () => {
    mockAnalysiereWeinUrl.mockResolvedValue(ERKANNT);
    const onErgebnis = jest.fn();
    renderStrict(
      <WeinAnalyseEingabe initialUrl="https://weingut.example/riesling" onCancel={jest.fn()} onErgebnis={onErgebnis} />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Analysieren' }));

    await waitFor(() => expect(onErgebnis).toHaveBeenCalledTimes(1));
    expect(onErgebnis.mock.calls[0][0]).toMatchObject({ name: 'Riesling Kabinett', url: 'https://weingut.example/riesling' });
  });

  it('zeigt Fehler auch unter StrictMode und beendet das Laden', async () => {
    mockAnalysiereWeinUrl.mockRejectedValue(Object.assign(new Error('x'), { grund: 'tageslimit' }));
    renderStrict(
      <WeinAnalyseEingabe initialUrl="https://weingut.example/riesling" onCancel={jest.fn()} onErgebnis={jest.fn()} />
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
      <WeinAnalyseEingabe initialUrl="https://weingut.example/riesling" onCancel={jest.fn()} onErgebnis={onErgebnis} />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Analysieren' }));
    unmount();
    await act(async () => { antworten(ERKANNT); });

    expect(onErgebnis).not.toHaveBeenCalled();
  });
  it('sieht aus und verhält sich wie „Rezept mit KI bearbeiten“: Pille am unteren Rand, Link-Tastatur', () => {
    renderWithProviders(<WeinAnalyseEingabe onCancel={jest.fn()} onErgebnis={jest.fn()} />);
    const dialog = screen.getByRole('dialog', { name: 'Wein oder Sekt per Weblink bestimmen' });
    expect(dialog).toHaveClass('version-describe-overlay');
    const feld = screen.getByLabelText('Weblink');
    expect(feld).toHaveClass('version-describe-textarea');
    expect(feld).toHaveAttribute('placeholder', 'Link zum Wein oder Sekt einfügen');
    expect(feld).toHaveAttribute('inputmode', 'url');
  });

  it('runder Button (continueRef): ohne Link schließen, mit Link analysieren; meldet, ob ein Link da ist', async () => {
    mockAnalysiereWeinUrl.mockResolvedValue(ERKANNT);
    const continueRef = { current: null };
    const onCancel = jest.fn();
    const onErgebnis = jest.fn();
    const onHasTextChange = jest.fn();
    renderWithProviders(
      <WeinAnalyseEingabe
        onCancel={onCancel}
        onErgebnis={onErgebnis}
        continueRef={continueRef}
        onHasTextChange={onHasTextChange}
        hasFab={() => true}
      />
    );
    // Mit rundem Button kein eigener Knopf in der Pille
    expect(screen.queryByRole('button')).toBeNull();
    expect(onHasTextChange).toHaveBeenLastCalledWith(false);

    act(() => { continueRef.current(); });
    expect(onCancel).toHaveBeenCalledWith('');
    expect(mockAnalysiereWeinUrl).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Weblink'), { target: { value: 'weingut.example/riesling' } });
    expect(onHasTextChange).toHaveBeenLastCalledWith(true);
    await act(async () => { continueRef.current(); });
    expect(mockAnalysiereWeinUrl).toHaveBeenCalledWith('https://weingut.example/riesling');
    expect(onErgebnis).toHaveBeenCalledTimes(1);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('Enter startet die Analyse, eingefügte Zeilenumbrüche fallen weg', async () => {
    mockAnalysiereWeinUrl.mockResolvedValue(ERKANNT);
    renderWithProviders(<WeinAnalyseEingabe onCancel={jest.fn()} onErgebnis={jest.fn()} />);
    const feld = screen.getByLabelText('Weblink');
    fireEvent.change(feld, { target: { value: 'https://weingut.example/riesling\n' } });
    expect(feld).toHaveValue('https://weingut.example/riesling ');
    await act(async () => { fireEvent.keyDown(feld, { key: 'Enter' }); });
    expect(mockAnalysiereWeinUrl).toHaveBeenCalledWith('https://weingut.example/riesling');
  });

  it('während der Analyse: Hinweis, Feld gesperrt, Klick daneben schließt nicht', async () => {
    mockAnalysiereWeinUrl.mockReturnValue(new Promise(() => {}));
    const onCancel = jest.fn();
    renderWithProviders(<WeinAnalyseEingabe initialUrl="https://weingut.example/riesling" onCancel={onCancel} onErgebnis={jest.fn()} />);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Analysieren' })); });

    expect(screen.getByText('Die KI liest die Seite …')).toBeInTheDocument();
    expect(screen.getByLabelText('Weblink')).toBeDisabled();
    fireEvent.click(screen.getByRole('dialog'));
    expect(onCancel).not.toHaveBeenCalled();
  });
  it('kein Wein erkannt: eigener Hinweis, wenn die Seite nicht lesbar war (z. B. JavaScript-Shop)', async () => {
    const leer = { erkannt: false, name: '', art: 'kein_wein', herkunftsland: '', rebsorten: [], geschmacksprofil: [], geschaetzt: false };
    mockAnalysiereWeinUrl.mockResolvedValueOnce({ ...leer, seiteGelesen: false });
    const onErgebnis = jest.fn();
    const { unmount } = renderWithProviders(
      <WeinAnalyseEingabe initialUrl="https://www.jacques.de/p/14702" onCancel={jest.fn()} onErgebnis={onErgebnis} />
    );
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Analysieren' })); });
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Die Seite ließ sich nicht lesen, und aus dem Link allein war kein Wein zu erkennen.'
    );
    expect(screen.getByRole('alert')).not.toHaveTextContent('Produktseite');
    expect(onErgebnis).not.toHaveBeenCalled();
    unmount();

    // Gelesene Seite ohne einzelnen Wein (Liste, Kategorie): weiter der Hinweis auf die Produktseite.
    mockAnalysiereWeinUrl.mockResolvedValueOnce({ ...leer, seiteGelesen: true });
    renderWithProviders(
      <WeinAnalyseEingabe initialUrl="https://www.jacques.de/rotweine" onCancel={jest.fn()} onErgebnis={jest.fn()} />,
      { sprache: 'en' }
    );
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Analyse' })); });
    expect(screen.getByRole('alert')).toHaveTextContent('Try the link to the product page.');
  });

  it('ist das Weblink-Feld: Schließen gibt den eingetragenen Link zurück, startFehler erscheint beim Öffnen', () => {
    const onCancel = jest.fn();
    renderWithProviders(
      <WeinAnalyseEingabe
        initialUrl="javascript:alert(1)"
        startFehler="Bitte gib einen gültigen Weblink ein (z. B. https://…)."
        onCancel={onCancel}
        onErgebnis={jest.fn()}
      />
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Bitte gib einen gültigen Weblink ein');

    fireEvent.change(screen.getByLabelText('Weblink'), { target: { value: '  weingut.example/riesling ' } });
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onCancel).toHaveBeenCalledWith('weingut.example/riesling');
  });
});
