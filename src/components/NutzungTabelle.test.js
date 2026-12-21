import React from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react';
import NutzungTabelle from './NutzungTabelle';
import { getNutzungTage } from '../utils/nutzungFirestore';
import { berlinTag, verschiebeTag } from '../utils/nutzungTage';

jest.mock('../utils/nutzungFirestore', () => ({
  getNutzungTage: jest.fn(),
}));

const gestern = verschiebeTag(berlinTag(new Date()), -1);

function dok(tag, werte) {
  return {
    tag,
    berechnetAm: new Date(`${tag}T03:45:00Z`),
    menues: { neu: 0, fuerSpaeter: 0, mitEvent: 0, abDreiGerichten: 0 },
    abende: { geplant: 0, gekocht: 0, gerichteGeplant: 0, gerichteGekocht: 0, ...werte.abende },
    kochtagebuch: { neu: 0 },
    events: { neu: 0, amTag: 0, mitMenue: 0 },
    kochsitzungen: { mehrereRezepte: 0 },
    rezepte: { neu: 0, perLink: { instagram: 0, tiktok: 0, youtube: 0, pinterest: 0, facebook: 0, web: 0 } },
    importFehler: { instagram: 0, tiktok: 0, youtube: 0, pinterest: 0, facebook: 0, web: 0, ohneLink: 0 },
    ki: { scanAufrufe: 0 },
    personen: { aktiv7Tage: 0, planend7Tage: 0 },
  };
}

const zeileVon = (label) => screen.getByRole('row', { name: new RegExp(`^${label}`) });

describe('NutzungTabelle', () => {
  beforeEach(() => jest.clearAllMocks());

  it('zeigt Wochensummen und wechselt in die Tagesansicht; ein fehlender Tag fällt auf', async () => {
    getNutzungTage.mockResolvedValue([dok(gestern, { abende: { geplant: 3, gekocht: 2 } })]);
    render(<NutzungTabelle />);

    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Wochen' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getAllByRole('columnheader')).toHaveLength(9); // Kennzahl + 8 Wochen
    expect(within(zeileVon('Abende mit Menü')).getAllByRole('cell')[0]).toHaveTextContent('3');

    fireEvent.click(screen.getByRole('radio', { name: 'Tage' }));
    expect(screen.getAllByRole('columnheader')).toHaveLength(15); // Kennzahl + 14 Tage
    const nachtlauf = within(zeileVon('gerechnet um')).getAllByRole('cell');
    expect(nachtlauf[0]).not.toHaveTextContent('fehlt');
    expect(nachtlauf[1]).toHaveTextContent('fehlt');
    expect(within(zeileVon('davon gekocht laut Kochtagebuch')).getAllByRole('cell')[0]).toHaveTextContent('2');
    expect(getNutzungTage).toHaveBeenCalledTimes(1);
  });

  it('ohne Dokumente sagt sie, wann der erste Lauf kommt', async () => {
    getNutzungTage.mockResolvedValue([]);
    render(<NutzungTabelle />);
    expect(await screen.findByText(/Noch keine Zähler/)).toBeInTheDocument();
  });

  it('ein Ladefehler wird angezeigt, nicht verschluckt', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    getNutzungTage.mockRejectedValue(new Error('permission-denied'));
    render(<NutzungTabelle />);
    expect(await screen.findByRole('alert')).toHaveTextContent('konnten nicht geladen werden');
    console.error.mockRestore();
  });
});
