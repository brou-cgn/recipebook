import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import FuerDichEntdecktKachel from './FuerDichEntdecktKachel';
import { renderWithProviders } from '../test-utils';

const list = { id: 'fuerDichEntdeckt_u1', name: 'Für dich entdeckt', description: '' };

describe('FuerDichEntdecktKachel', () => {
  test('rendert ohne Liste nichts', () => {
    const { container } = render(<FuerDichEntdecktKachel list={null} />);
    expect(container).toBeEmptyDOMElement();
  });

  test('zeigt bei leerer Liste einen Hinweis und keinen Einstieg', () => {
    const onOpen = jest.fn();
    render(<FuerDichEntdecktKachel list={list} recipes={[]} onOpen={onOpen} />);
    expect(screen.getByRole('heading', { name: 'Für dich entdeckt' })).toBeInTheDocument();
    expect(screen.getByText('Hier tauchen bald Rezepte zu wechselnden Themen auf.')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  test('öffnet mit Rezepten den Swipestapel der Liste', () => {
    const onOpen = jest.fn();
    const recipes = [
      { id: 'r1', title: 'Kürbis-Curry', images: [{ url: 'a.jpg', isDefault: true }] },
      { id: 'r2', title: 'Zwiebelkuchen', image: 'b.jpg' },
    ];
    render(<FuerDichEntdecktKachel list={{ ...list, description: 'Letztes Jahr im Oktober' }} recipes={recipes} onOpen={onOpen} />);

    const card = screen.getByRole('button', { name: 'Letztes Jahr im Oktober, 2 Rezepte – Swipestapel öffnen' });
    fireEvent.click(card);
    expect(onOpen).toHaveBeenCalledWith('fuerDichEntdeckt_u1');
  });

  test('zeigt höchstens drei Bilder in der Collage', () => {
    const recipes = ['1', '2', '3', '4'].map((id) => ({ id, title: id, image: `${id}.jpg` }));
    const { container } = render(<FuerDichEntdecktKachel list={list} recipes={recipes} />);
    expect(container.querySelectorAll('.fuer-dich-entdeckt-collage-cell')).toHaveLength(3);
    expect(screen.getByText('4 Rezepte')).toBeInTheDocument();
  });

  test('zeigt Rubrik über dem Titel und den Monat in der Meta-Zeile', () => {
    const recipes = [{ id: 'r1', title: 'Kürbis-Curry', image: 'a.jpg' }];
    const themed = {
      ...list,
      description: 'Kürbis-Zeit',
      themeLabel: 'Saison',
      rotatedAt: { toDate: () => new Date(2026, 9, 11) },
    };
    render(<FuerDichEntdecktKachel list={themed} recipes={recipes} />);
    expect(screen.getByText('Saison')).toHaveClass('fuer-dich-entdeckt-eyebrow');
    expect(screen.getByText('Kürbis-Zeit')).toBeInTheDocument();
    expect(screen.getByText('1 Rezept · Oktober 2026')).toBeInTheDocument();
  });

  test('ohne themeLabel keine Rubrik', () => {
    const { container } = render(<FuerDichEntdecktKachel list={list} recipes={[{ id: 'r1', title: 'x' }]} />);
    expect(container.querySelector('.fuer-dich-entdeckt-eyebrow')).toBeNull();
  });

  test('themeImage ersetzt die Rezeptbild-Collage', () => {
    const recipes = ['1', '2', '3'].map((id) => ({ id, title: id, image: `${id}.jpg` }));
    const { container } = render(
      <FuerDichEntdecktKachel list={{ ...list, themeImage: 'https://x/thema.jpg' }} recipes={recipes} />
    );
    const imgs = container.querySelectorAll('.fuer-dich-entdeckt-collage img');
    expect(imgs).toHaveLength(1);
    expect(imgs[0]).toHaveAttribute('src', 'https://x/thema.jpg');
  });

  test('übernommene Kandidaten zählen nicht in die Rezeptanzahl', () => {
    const recipes = [
      { id: 'r1', title: 'Pilzpfanne', image: 'a.jpg' },
      { id: 'r2', title: 'Pilzsuppe', image: 'b.jpg' },
      { id: 'alt', title: 'Altes Thema', image: 'c.jpg' },
    ];
    render(<FuerDichEntdecktKachel list={{ ...list, description: 'Pilze', carriedRecipeIds: ['alt'] }} recipes={recipes} />);
    expect(screen.getByRole('button', { name: 'Pilze, 2 Rezepte – Swipestapel öffnen' })).toBeInTheDocument();
  });

  test('besteht die Liste nur aus übernommenen Kandidaten, zeigt die Kachel sie weiterhin', () => {
    const recipes = [{ id: 'alt', title: 'Altes Thema', image: 'c.jpg' }];
    render(<FuerDichEntdecktKachel list={{ ...list, description: 'Pilze', carriedRecipeIds: ['alt'] }} recipes={recipes} />);
    expect(screen.getByRole('button', { name: 'Pilze, 1 Rezept – Swipestapel öffnen' })).toBeInTheDocument();
  });
});

describe('FuerDichEntdecktKachel in anderer Sprache (Mehrsprachigkeit PR 6e)', () => {
  const systemListe = { id: 'fuerDichEntdeckt_u1', name: 'Für dich entdeckt', systemKey: 'fuerDichEntdeckt', description: '', rotatedAt: { toDate: () => new Date(2026, 9, 11) } };

  test('Englisch: Systemname, Ersatzthema, Anzahl und Monat in der Sprache', () => {
    renderWithProviders(<FuerDichEntdecktKachel list={systemListe} recipes={[{ id: 'r1', title: 'Suppe' }]} onOpen={() => {}} />, { sprache: 'en' });
    expect(screen.getByRole('heading', { name: 'Discovered for you' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Recipes on changing themes, 1 recipe – open swipe stack' })).toBeInTheDocument();
    expect(screen.getByText('1 recipe · October 2026')).toBeInTheDocument();
  });

  test('Rubrik und Thema erscheinen übersetzt, eine Rubrik ohne Übersetzung im Original', () => {
    const thema = {
      ...systemListe,
      description: 'Lange nicht gesehen',
      themeLabel: 'Erinnerung',
      textUebersetzung: {
        quelle: { name: 'Für dich entdeckt', description: 'Lange nicht gesehen', rubrik: 'Erinnerung' },
        en: { name: 'Discovered for you', description: 'Long time no see', rubrik: 'Memory' },
      },
    };
    const { unmount } = renderWithProviders(<FuerDichEntdecktKachel list={thema} recipes={[{ id: 'r1' }]} />, { sprache: 'en', inhalteUebersetzen: true });
    expect(screen.getByText('Memory')).toHaveClass('fuer-dich-entdeckt-eyebrow');
    expect(screen.getByText('Long time no see')).toBeInTheDocument();
    expect(screen.queryByText('Erinnerung')).not.toBeInTheDocument();
    unmount();
    renderWithProviders(<FuerDichEntdecktKachel list={{ ...thema, themeLabel: 'Saison' }} recipes={[{ id: 'r1' }]} />, { sprache: 'en', inhalteUebersetzen: true });
    expect(screen.getByText('Saison')).toHaveClass('fuer-dich-entdeckt-eyebrow');
  });

  test('eigene Listennamen und gepflegte Themen bleiben', () => {
    renderWithProviders(
      <FuerDichEntdecktKachel list={{ ...systemListe, systemKey: undefined, name: 'Meine Liste', description: 'Kürbis-Zeit' }} recipes={[{ id: 'r1' }, { id: 'r2' }]} />,
      { sprache: 'fr' }
    );
    expect(screen.getByRole('heading', { name: 'Meine Liste' })).toBeInTheDocument();
    expect(screen.getByText('Kürbis-Zeit')).toBeInTheDocument();
    expect(screen.getByText('2 recettes · octobre 2026')).toBeInTheDocument();
  });
});
