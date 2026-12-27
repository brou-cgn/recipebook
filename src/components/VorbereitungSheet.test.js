import { act, fireEvent, screen, within } from '@testing-library/react';
import { renderWithProviders } from '../test-utils';
import VorbereitungSheet from './VorbereitungSheet';

const werkzeug = {
  t: (name, werte = {}) => [name, ...Object.values(werte)].join(' '),
  dauer: (minuten) => `${minuten} min`,
  kurz: ({ id }) => id,
  titelVon: (id) => `Rezept ${id}`,
  tagMitDatum: (tag) => `Tag ${tag}`,
};
const schritt = (id, minuten, tag) => ({ kennung: id, minuten, abschnitt: { id }, tag });
/** Die Suppe hält sich einen Tag, der Fond zwei. Das Reh muss immer am Vortag in die Marinade, der Salat geht nur frisch */
const vorschau = ({ vorbereitung: { tage, amTag } }) => {
  const frueh = (id, hoechstens) => (amTag.includes(id) ? 0 : -Math.min(tage, hoechstens));
  return [
    { id: 'suppe', zurWahl: tage > 0, arbeit: [schritt('Schneiden', 20, frueh('suppe', 1)), schritt('Anrichten', 5, 0)] },
    { id: 'fond', zurWahl: tage > 0, arbeit: [schritt('Knochen rösten', 15, frueh('fond', 2))] },
    { id: 'reh', zurWahl: false, arbeit: [schritt('Marinieren', 25, -1), schritt('Braten', 10, 0)] },
    { id: 'salat', zurWahl: false, arbeit: [schritt('Putzen', 30, 0)] },
  ];
};
const arbeit = (gericht, von, mehr) => ({ art: 'abschnitt', gang: 'g', gericht, abschnitt: 'x', von, bis: von + 10, ...mehr });
/** Am ersten Tag Fond und Suppe, am zweiten das Reh, der Salat am Tag des Essens */
const plan = {
  zeilen: [arbeit('fond', -2000), arbeit('suppe', -1900), arbeit('reh', -200), arbeit('salat', 900)],
  rezepte: Object.fromEntries(['fond', 'suppe', 'reh', 'salat'].map((id) => [id, { abschnitte: { x: { id: `Schritt ${id}`, haende: true } } }])),
};

const zeige = async (props = {}) => {
  const [onUebernehmen, onClose, berechne] = [jest.fn(), jest.fn(), jest.fn(vorschau)];
  const laden = jest.fn(async () => berechne);
  const fenster = (mehr) => (
    <VorbereitungSheet plan={null} vorbereitung={{ tage: 0, amTag: [] }} jetzt={null} laden={laden} werkzeug={werkzeug} onUebernehmen={onUebernehmen} onClose={onClose} {...props} {...mehr} />
  );
  let ansicht;
  await act(async () => { ansicht = renderWithProviders(fenster()); });
  return { onUebernehmen, onClose, berechne, laden, aendere: (mehr) => act(async () => { ansicht.rerender(fenster(mehr)); }) };
};
const tippe = (role, name) => act(async () => { fireEvent.click(screen.getByRole(role, { name })); });
const zurAuswahl = () => within(screen.getByRole('radiogroup')).getAllByRole('radio').map((radio) => radio.textContent);
const abschnitt = (name) => within(screen.getByRole('heading', { name }).closest('section'));
const jeTag = () => abschnitt('vorbereitungJeTag').getAllByRole('listitem').map((zeile) => zeile.textContent);

it('zeigt zu jeder Zahl von Tagen gleich, wie sich die Handarbeit verteilt', async () => {
  const { onUebernehmen, onClose } = await zeige();
  expect(zurAuswahl()).toEqual(['vorbereitungKeinen', '1', '2', '3']);
  expect(screen.getByText('vorbereitungOhne')).toBeInTheDocument();
  expect(jeTag()).toEqual(['Tag -125 min', 'amTag80 min']);
  await tippe('radio', '1');
  expect(screen.getByText('vorbereitungText')).toBeInTheDocument();
  expect(jeTag()).toEqual(['Tag -160 min', 'amTag45 min']);
  await tippe('radio', '3');
  expect(jeTag()).toEqual(['Tag -3vorbereitungLeer', 'Tag -215 min', 'Tag -145 min', 'amTag45 min']);
  // Der Balken misst sich am vollsten Tag
  expect(abschnitt('vorbereitungJeTag').getAllByRole('listitem').map((zeile) => Number(zeile.style.getPropertyValue('--anteil')))).toEqual([0, 15 / 45, 1, 1]);
  await tippe('button', 'uebernehmen');
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(onUebernehmen.mock.calls).toEqual([[{ vorbereitung: { tage: 3, amTag: [] }, fehlt: [] }]]);
});

it('ohne Haken bleibt ein Rezept am Tag selbst; was nicht anders geht, hat keinen', async () => {
  const { onUebernehmen } = await zeige({ vorbereitung: { tage: 2, amTag: ['suppe'] } });
  const liste = abschnitt('vorbereitungRezepte');
  expect(liste.getAllByRole('listitem').map((zeile) => zeile.textContent)).toEqual([
    'Rezept suppevorbereitungAmTag', 'Rezept fondvorbereitungSchritte Tag -2 Knochen rösten 15 min', 'Rezept rehvorbereitungSchritte Tag -1 Marinieren 25 min',
  ]);
  expect(liste.getAllByRole('checkbox').map((haken) => haken.checked)).toEqual([false, true]);
  expect(liste.getByText('vorbereitungRest Rezept salat')).toBeInTheDocument();
  await tippe('checkbox', /^Rezept suppe/);
  await tippe('checkbox', /^Rezept fond/);
  expect(liste.getByRole('checkbox', { name: /^Rezept suppe/ })).toHaveAccessibleName('Rezept suppe vorbereitungSchritte Tag -1 Schneiden 20 min');
  expect(jeTag()).toEqual(['Tag -2vorbereitungLeer', 'Tag -145 min', 'amTag60 min']);
  await tippe('button', 'uebernehmen');
  expect(onUebernehmen.mock.calls).toEqual([[{ vorbereitung: { tage: 2, amTag: ['fond'] }, fehlt: [] }]]);
});

it('ohne Änderung bleibt der Plan, wie er ist, auch wenn jemand hin und her schaltet', async () => {
  const { onUebernehmen, onClose } = await zeige({ vorbereitung: { tage: 1, amTag: ['fond'] } });
  await tippe('radio', '2');
  await tippe('radio', '1');
  await tippe('checkbox', /^Rezept suppe/);
  await tippe('checkbox', /^Rezept suppe/);
  await tippe('button', 'uebernehmen');
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(onUebernehmen).not.toHaveBeenCalled();
});

it('hält sich nichts bis zum Essen, sagt es das Fenster', async () => {
  const laden = async () => () => [{ id: 'salat', zurWahl: false, arbeit: [schritt('Putzen', 30, 0)] }];
  await zeige({ laden });
  expect(screen.getByText('vorbereitungOhne')).toBeInTheDocument();
  await tippe('radio', '2');
  expect(screen.getByText('vorbereitungNichts')).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'vorbereitungRezepte' })).not.toBeInTheDocument();
});

describe('Mitten in der Vorbereitung', () => {
  const amZweitenTag = { plan, vorbereitung: { tage: 2, amTag: ['salat'] }, jetzt: -900 };

  it('fragt nach dem ersten Tag und bietet nur an, was noch kommt', async () => {
    const { onUebernehmen, berechne } = await zeige(amZweitenTag);
    const fertig = abschnitt('vorbereitungFertig');
    expect(fertig.getAllByRole('checkbox', { checked: true }).map((haken) => haken.closest('li').textContent)).toEqual(['Rezept fondSchritt fond', 'Rezept suppeSchritt suppe']);
    expect(zurAuswahl()).toEqual(['vorbereitungKeinen', '1']);
    expect(screen.getByRole('radio', { name: '1' })).toBeChecked();
    await tippe('checkbox', 'Rezept fond Schritt fond');
    // Die Vorschau rechnet mit dem, was fehlt, und der Plan behält beide eingestellten Tage
    expect(berechne).toHaveBeenLastCalledWith({ vorbereitung: { tage: 2, amTag: ['salat'] }, fehlt: ['fond'] });
    await tippe('button', 'uebernehmen');
    expect(onUebernehmen.mock.calls).toEqual([[{ vorbereitung: { tage: 2, amTag: ['salat'] }, fehlt: ['fond'] }]]);
  });

  it('lässt sich der Rest ganz auf den Tag selbst legen', async () => {
    const { onUebernehmen } = await zeige(amZweitenTag);
    await tippe('radio', 'vorbereitungKeinen');
    await tippe('button', 'uebernehmen');
    expect(onUebernehmen.mock.calls).toEqual([[{ vorbereitung: { tage: 0, amTag: ['salat'] }, fehlt: [] }]]);
  });

  it('bleibt es bei den Tagen, die beim Öffnen noch kamen, auch wenn die Uhr weiterläuft', async () => {
    const { aendere, laden } = await zeige(amZweitenTag);
    await aendere({ jetzt: -60 });
    expect(zurAuswahl()).toEqual(['vorbereitungKeinen', '1']);
    expect(abschnitt('vorbereitungFertig').getAllByRole('checkbox')).toHaveLength(2);
    expect(laden).toHaveBeenCalledTimes(1);
  });

  it('am Tag selbst bleibt nur die Frage, was fertig geworden ist', async () => {
    const { onUebernehmen, laden } = await zeige({ ...amZweitenTag, jetzt: 600 });
    expect(laden).not.toHaveBeenCalled();
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();
    expect(screen.getAllByRole('checkbox', { checked: true })).toHaveLength(3); // der Salat kommt erst noch
    await tippe('checkbox', 'Rezept reh Schritt reh');
    await tippe('button', 'uebernehmen');
    expect(onUebernehmen.mock.calls).toEqual([[{ vorbereitung: { tage: 2, amTag: ['salat'] }, fehlt: ['reh'] }]]);
  });

  it('nennt, was dort mit Händen zu tun war; nur wenn es nichts gab, was von allein lief', async () => {
    const mitZeilen = (...abschnitte) => ({
      zeilen: abschnitte.map((id, i) => arbeit('fond', -200 + i, { abschnitt: id })),
      rezepte: { fond: { abschnitte: { kalt: { id: 'Kühlen', haende: false, betreuung: 'keine' }, hand: { id: 'Abschöpfen', haende: true, betreuung: 'dauernd' } } } },
    });
    const { aendere } = await zeige({ ...amZweitenTag, jetzt: 600, plan: mitZeilen('kalt') });
    expect(screen.getByRole('checkbox', { name: 'Rezept fond Kühlen' })).toBeInTheDocument();
    await aendere({ plan: mitZeilen('kalt', 'hand') });
    expect(screen.getByRole('checkbox', { name: 'Rezept fond Abschöpfen' })).toBeInTheDocument();
  });
});

describe('Laden', () => {
  it('bis die Abläufe da sind, lässt sich nichts übernehmen', async () => {
    let fertig;
    await zeige({ laden: () => new Promise((melde) => { fertig = melde; }) });
    expect(screen.getByRole('status')).toHaveTextContent('laedt');
    expect(screen.queryByRole('button', { name: 'uebernehmen' })).not.toBeInTheDocument();
    await act(async () => { fertig(vorschau); });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'uebernehmen' })).toBeInTheDocument();
  });

  it('klappt es nicht, sagt es das Fenster', async () => {
    await zeige({ laden: () => Promise.reject(new Error('offline')) });
    expect(screen.getByRole('alert')).toHaveTextContent('fehlerLaden');
    expect(screen.queryByRole('button', { name: 'uebernehmen' })).not.toBeInTheDocument();
  });
});
