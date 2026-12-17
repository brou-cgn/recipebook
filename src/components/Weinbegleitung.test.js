import React from 'react';
import { screen, fireEvent, waitFor, within, act } from '@testing-library/react';
import { webcrypto } from 'crypto';
import { TextEncoder as NodeTextEncoder } from 'util';
import { renderWithProviders } from '../test-utils';
import { WeinbegleitungUebersicht, WeinbegleitungGang } from './Weinbegleitung';
import useMenueWeinbegleitung from '../hooks/useMenueWeinbegleitung';
import { generiereWeinprofile } from '../utils/weinbegleitung/weinprofilCallable';
import { saveMenuWeinbegleitung } from '../utils/menuFirestore';
import { berechneWeinbegleitung } from '../utils/weinbegleitung/engine';
import { erstelleSnapshot } from '../utils/weinbegleitung/menue';
import { weinprofilInputHash } from '../utils/weinbegleitung/profilHash';
import {
  rezept,
  festmenue,
  G1_LACHSTATAR,
  G5_RINDERSCHMORBRATEN,
  G6_SCHOKOLADENMOUSSE,
  E3_EXTREM,
} from '../utils/weinbegleitung/__fixtures__/profile';

jest.mock('../utils/weinbegleitung/weinprofilCallable', () => ({
  MAX_REZEPTE_JE_AUFRUF: 20,
  generiereWeinprofile: jest.fn(),
}));

jest.mock('../utils/menuFirestore', () => ({
  saveMenuWeinbegleitung: jest.fn(),
}));

// Wie in der App: Menü bearbeiten dürfen Admins und Autoren, KI ab Rolle edit
jest.mock('../utils/userManagement', () => ({
  canEditMenu: (user, menu) => user?.role === 'admin' || (Boolean(user) && menu?.authorId === user.id),
  canEditRecipes: (user) => ['edit', 'moderator', 'admin'].includes(user?.role),
}));

const AUTOR = { id: 'u1', role: 'edit' };
const LESER = { id: 'u2', role: 'read' };

function Menue({ menu, recipes, currentUser, isSharedView = false, icons = null, getraenke = null }) {
  const wein = useMenueWeinbegleitung({ menu, recipes, currentUser, isSharedView, getraenke });
  return (
    <div>
      <WeinbegleitungUebersicht wein={wein} icons={icons} />
      {menu.sections.map((sektion, index) => (
        <section key={sektion.name} aria-label={sektion.name}>
          <h2>{sektion.name}</h2>
          <WeinbegleitungGang wein={wein} sektionIndex={index} sektionName={sektion.name} icons={icons} />
        </section>
      ))}
    </div>
  );
}

const ohneProfile = (rezepte) => rezepte.map(({ weinprofil: _weinprofil, ...rest }) => rest);

const festtafel = (extra = {}) => {
  const { menu, rezepte } = festmenue();
  return { menu: { ...menu, authorId: 'u1', ...extra }, rezepte };
};

const mitSnapshot = (menu, rezepte, optionen = {}) => {
  const ergebnis = berechneWeinbegleitung({ menu, rezepte, ...optionen });
  return { ...menu, weinbegleitung: erstelleSnapshot({ ergebnis, inputHash: optionen.inputHash ?? null, nutzerId: 'u1', jetzt: 1 }) };
};

const zeige = ({ menu, rezepte, nutzer = AUTOR, isSharedView = false, icons = null, getraenke = null }) => renderWithProviders(
  <Menue menu={menu} recipes={rezepte} currentUser={nutzer} isSharedView={isSharedView} icons={icons} getraenke={getraenke} />,
);

const gespeicherterSnapshot = (aufruf = 0) => saveMenuWeinbegleitung.mock.calls[aufruf][1];

beforeEach(() => {
  saveMenuWeinbegleitung.mockResolvedValue(undefined);
});

describe('Weinbegleitung erstellen', () => {
  it('zeigt Lesern ohne gespeicherte Weinbegleitung nichts', () => {
    const { menu, rezepte } = festtafel();
    zeige({ menu, rezepte, nutzer: LESER });
    expect(screen.queryByRole('region', { name: 'Weinbegleitung' })).not.toBeInTheDocument();
  });

  it('bietet auf Freigabe-Seiten keinen Knopf an, auch nicht dem Autor', () => {
    const { menu, rezepte } = festtafel();
    zeige({ menu, rezepte, isSharedView: true });
    expect(screen.queryByRole('button', { name: 'Weinbegleitung erstellen' })).not.toBeInTheDocument();
  });

  it('schätzt fehlende Profile in einem Aufruf, speichert den Snapshot und zeigt je Gang den Wein', async () => {
    const { menu, rezepte } = festtafel();
    generiereWeinprofile.mockResolvedValue({
      profile: { lachstatar: G1_LACHSTATAR, schmorbraten: G5_RINDERSCHMORBRATEN, mousse: G6_SCHOKOLADENMOUSSE },
      uebersprungen: [],
      fehlgeschlagen: [],
      fehlerGruende: {},
    });
    zeige({ menu, rezepte: ohneProfile(rezepte) });

    fireEvent.click(screen.getByRole('button', { name: 'Weinbegleitung erstellen' }));

    await waitFor(() => expect(saveMenuWeinbegleitung).toHaveBeenCalledTimes(1));
    expect(generiereWeinprofile).toHaveBeenCalledTimes(1);
    expect(generiereWeinprofile).toHaveBeenCalledWith(['lachstatar', 'schmorbraten', 'mousse']);
    expect(saveMenuWeinbegleitung.mock.calls[0][0]).toBe('menu-1');
    expect(gespeicherterSnapshot()).toEqual(expect.objectContaining({ modus: 'proGang', erstelltVon: 'u1' }));
    expect(gespeicherterSnapshot().gaenge.map((gang) => gang.stilId)).toEqual(['weiss_leicht_frisch', 'rot_kraeftig', 'likoerwein']);

    expect(await within(screen.getByRole('region', { name: 'Hauptgang' })).findByText('Rotwein, kräftig')).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Drinks' })).queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByText('3 Weine für 3 Gänge')).toBeInTheDocument();
  });

  it('teilt mehr als 20 Rezepte auf mehrere Aufrufe auf', async () => {
    const ids = Array.from({ length: 25 }, (_, i) => `r${i}`);
    const menu = { id: 'm2', authorId: 'u1', sections: [{ name: 'Büfett', recipeIds: ids }] };
    generiereWeinprofile.mockImplementation(async (block) => ({
      profile: Object.fromEntries(block.map((id) => [id, G5_RINDERSCHMORBRATEN])),
      uebersprungen: [],
      fehlgeschlagen: [],
      fehlerGruende: {},
    }));
    zeige({ menu, rezepte: ids.map((id) => rezept(id)) });

    fireEvent.click(screen.getByRole('button', { name: 'Weinbegleitung erstellen' }));

    await waitFor(() => expect(saveMenuWeinbegleitung).toHaveBeenCalledTimes(1));
    expect(generiereWeinprofile.mock.calls.map(([block]) => block.length)).toEqual([20, 5]);
  });

  it('meldet teilweise fehlgeschlagene Einschätzungen und speichert trotzdem', async () => {
    const { menu, rezepte } = festtafel();
    generiereWeinprofile.mockResolvedValue({
      profile: { lachstatar: G1_LACHSTATAR, schmorbraten: G5_RINDERSCHMORBRATEN },
      uebersprungen: [],
      fehlgeschlagen: ['mousse'],
      fehlerGruende: { mousse: 'tageslimit' },
    });
    zeige({ menu, rezepte: ohneProfile(rezepte) });

    fireEvent.click(screen.getByRole('button', { name: 'Weinbegleitung erstellen' }));

    expect(await screen.findByText(/Ein Gericht konnte nicht eingeschätzt werden\. Das Tageslimit/)).toBeInTheDocument();
    expect(saveMenuWeinbegleitung).toHaveBeenCalledTimes(1);
    expect(within(screen.getByRole('region', { name: 'Dessert' })).getByText('Noch nicht eingeschätzt.')).toBeInTheDocument();
  });

  it('speichert nichts, wenn kein Gericht eingeschätzt werden konnte', async () => {
    const { menu, rezepte } = festtafel();
    generiereWeinprofile.mockRejectedValue(Object.assign(new Error('limit'), { code: 'functions/resource-exhausted' }));
    zeige({ menu, rezepte: ohneProfile(rezepte) });

    fireEvent.click(screen.getByRole('button', { name: 'Weinbegleitung erstellen' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Tageslimit');
    expect(saveMenuWeinbegleitung).not.toHaveBeenCalled();
  });
});

describe('Gespeicherte Weinbegleitung', () => {
  it('zeigt Lesern das Ergebnis ohne KI-Aufruf und ohne Knöpfe', () => {
    const { menu, rezepte } = festtafel();
    zeige({ menu: mitSnapshot(menu, rezepte), rezepte, nutzer: LESER });

    expect(screen.getByText('3 Weine für 3 Gänge')).toBeInTheDocument();
    expect(screen.getByText('Pro Gang')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ein Wein für alles' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Weinbegleitung erstellen' })).not.toBeInTheDocument();

    const hauptgang = within(screen.getByRole('region', { name: 'Hauptgang' }));
    // Empfehlung und Weißwein-Option stehen offen da, jede mit drei Rebsorten
    const weine = hauptgang.getByRole('list', { name: 'Weine zu Hauptgang' });
    expect(within(weine).getAllByRole('listitem')).toHaveLength(2);
    expect(hauptgang.getByText('Weißwein, vollmundig')).toBeInTheDocument();
    expect(hauptgang.getByText(/Cabernet Sauvignon, Syrah, Malbec/)).toBeInTheDocument();
    expect(hauptgang.getByText(/Grauburgunder, Chardonnay mit Holz, Viognier/)).toBeInTheDocument();
    expect(hauptgang.getByText('Empfehlung · passt hervorragend')).toBeInTheDocument();
    expect(hauptgang.getByText('passt bedingt')).toBeInTheDocument();

    const zeile = hauptgang.getByRole('button', { name: /Rotwein, kräftig/ });
    expect(zeile).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(zeile);
    expect(zeile).toHaveAttribute('aria-expanded', 'true');
    expect(hauptgang.getByRole('heading', { name: 'Warum passt das?' })).toBeInTheDocument();
    // Ohne Quellen, wie im Rezept-Sheet
    expect(hauptgang.queryAllByRole('link')).toHaveLength(0);
    expect(hauptgang.queryByRole('button', { name: /als Empfehlung festlegen/ })).not.toBeInTheDocument();

    // Die Option unter S_MIN erklärt ihr „passt bedingt“
    fireEvent.click(hauptgang.getByRole('button', { name: /Weißwein, vollmundig/ }));
    expect(hauptgang.getByText(/Die beste Wahl in dieser Farbe/)).toBeInTheDocument();
    expect(zeile).toHaveAttribute('aria-expanded', 'false');

    expect(generiereWeinprofile).not.toHaveBeenCalled();
    expect(saveMenuWeinbegleitung).not.toHaveBeenCalled();
  });

  it('wechselt für Bearbeiter den Modus ohne KI-Aufruf', async () => {
    const { menu, rezepte } = festtafel();
    zeige({ menu: mitSnapshot(menu, rezepte), rezepte });

    fireEvent.click(screen.getByRole('button', { name: 'Ein Wein für alles' }));

    await waitFor(() => expect(saveMenuWeinbegleitung).toHaveBeenCalledTimes(1));
    expect(gespeicherterSnapshot().modus).toBe('einWein');
    expect(await screen.findByText('Ein Wein für alle Gänge außer dem Dessert: Weiß oder Rot.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ein Wein für alles' })).toHaveAttribute('aria-pressed', 'true');
    // Die Weine stehen jetzt im Kopf, nicht mehr unter den Gängen
    expect(screen.getByRole('list', { name: 'Ein Wein für alle Gänge' })).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Hauptgang' })).queryByRole('list')).not.toBeInTheDocument();
    expect(generiereWeinprofile).not.toHaveBeenCalled();
  });

  it('legt eine Option als Empfehlung fest (fixiert), „Fixierung lösen“ hebt es auf', async () => {
    const { menu, rezepte } = festtafel();
    zeige({ menu: mitSnapshot(menu, rezepte), rezepte });
    const vorspeise = within(screen.getByRole('region', { name: 'Vorspeise' }));

    fireEvent.click(vorspeise.getByRole('button', { name: /Rotwein, leicht/ }));
    fireEvent.click(vorspeise.getByRole('button', { name: '„Rotwein, leicht“ als Empfehlung festlegen' }));

    await waitFor(() => expect(saveMenuWeinbegleitung).toHaveBeenCalledTimes(1));
    expect(gespeicherterSnapshot().fixierungen).toEqual([{ sektionIndex: 0, sektionName: 'Vorspeise', stilId: 'rot_leicht' }]);
    expect(gespeicherterSnapshot().gaenge[0]).toEqual(expect.objectContaining({ stilId: 'rot_leicht', fixiert: true }));
    // Jetzt rückt eine Weißwein-Option nach
    expect(gespeicherterSnapshot().gaenge[0].optionen.map((option) => option.farbe)).toEqual(['weiss']);
    expect(await vorspeise.findByText('· fixiert')).toBeInTheDocument();
    expect(generiereWeinprofile).not.toHaveBeenCalled();

    const zeile = vorspeise.getByRole('button', { name: /Rotwein, leicht/ });
    if (zeile.getAttribute('aria-expanded') === 'false') fireEvent.click(zeile);
    fireEvent.click(await vorspeise.findByRole('button', { name: 'Fixierung lösen' }));

    await waitFor(() => expect(saveMenuWeinbegleitung).toHaveBeenCalledTimes(2));
    expect(gespeicherterSnapshot(1).fixierungen).toEqual([]);
    expect(gespeicherterSnapshot(1).gaenge[0].stilId).toBe('weiss_leicht_frisch');
  });

  it('zeigt einen Gang ohne passenden Stil als „Hier lieber Bier oder Wasser“', () => {
    const menu = { id: 'm3', authorId: 'u1', sections: [{ name: 'Zwischengang', recipeIds: ['extrem'] }, { name: 'Hauptgang', recipeIds: ['braten'] }] };
    const rezepte = [rezept('extrem', E3_EXTREM), rezept('braten', G5_RINDERSCHMORBRATEN)];
    zeige({ menu: mitSnapshot(menu, rezepte), rezepte, nutzer: LESER });
    const zwischengang = within(screen.getByRole('region', { name: 'Zwischengang' }));
    expect(zwischengang.getByText(/Hier lieber Bier oder Wasser\. Wer trotzdem Wein möchte:/)).toBeInTheDocument();
    // Auch hier je eine Rot- und eine Weißwein-Option, ehrlich als „passt bedingt“
    expect(zwischengang.getAllByRole('listitem')).toHaveLength(2);
    expect(zwischengang.getAllByText('passt bedingt')).toHaveLength(2);
    expect(zwischengang.queryByText(/Empfehlung ·/)).not.toBeInTheDocument();
  });
});

describe('Eingerichtete Icons (wie im Rezept-Sheet)', () => {
  const ICONS = {
    rot: 'data:image/png;base64,ROT',
    weiss: 'data:image/png;base64,WEISS',
    suess: 'data:image/png;base64,SUESS',
    keinStil: 'data:image/png;base64,BIER',
  };
  const bildIn = (element) => element.querySelector('img')?.getAttribute('src') ?? null;

  it('zeigt je Weinzeile das Icon der Weinfarbe, zum Dessert das für Süßwein', () => {
    const { menu, rezepte } = festtafel();
    zeige({ menu: mitSnapshot(menu, rezepte), rezepte, nutzer: LESER, icons: ICONS });
    const hauptgang = within(screen.getByRole('region', { name: 'Hauptgang' }));
    expect(bildIn(hauptgang.getByRole('button', { name: /Rotwein, kräftig/ }))).toBe(ICONS.rot);
    expect(bildIn(hauptgang.getByRole('button', { name: /Weißwein, vollmundig/ }))).toBe(ICONS.weiss);
    // Likörwein ist rot, bekommt aber das Süßwein-Icon
    const dessert = within(screen.getByRole('region', { name: 'Dessert' }));
    expect(bildIn(dessert.getByRole('button', { name: /Likörwein/ }))).toBe(ICONS.suess);
  });

  it('zeigt auch im Kopf („Ein Wein für alles“) die Icons, das Glas des Kopfs bleibt eingebaut', () => {
    const { menu, rezepte } = festtafel();
    zeige({ menu: mitSnapshot(menu, rezepte, { modus: 'einWein' }), rezepte, nutzer: LESER, icons: ICONS });
    const kopf = screen.getByRole('region', { name: 'Weinbegleitung' });
    const optionen = within(screen.getByRole('list', { name: 'Ein Wein für alle Gänge' })).getAllByRole('button');
    expect(optionen.map(bildIn).sort()).toEqual([ICONS.rot, ICONS.weiss].sort());
    expect(bildIn(within(kopf).getByRole('button', { name: /Likörwein/ }))).toBe(ICONS.suess);
    expect(kopf.querySelector('.weinbegleitung-kopf > svg.wein-glas')).not.toBeNull();
  });

  it('zeigt „Hier lieber Bier oder Wasser“ mit dem Icon dafür, ohne Icon mit dem leeren Glas', () => {
    const menu = { id: 'm3', authorId: 'u1', sections: [{ name: 'Zwischengang', recipeIds: ['extrem'] }, { name: 'Hauptgang', recipeIds: ['braten'] }] };
    const rezepte = [rezept('extrem', E3_EXTREM), rezept('braten', G5_RINDERSCHMORBRATEN)];
    const { unmount } = zeige({ menu: mitSnapshot(menu, rezepte), rezepte, nutzer: LESER, icons: ICONS });
    const hinweis = () => within(screen.getByRole('region', { name: 'Zwischengang' })).getByText(/Hier lieber Bier oder Wasser/);
    expect(bildIn(hinweis())).toBe(ICONS.keinStil);
    unmount();

    zeige({ menu: mitSnapshot(menu, rezepte), rezepte, nutzer: LESER });
    expect(hinweis().querySelector('img')).toBeNull();
    expect(hinweis().querySelector('svg.wein-glas')).not.toBeNull();
  });

  it('bleibt ohne eingerichtete Icons beim Glas in der Weinfarbe', () => {
    const { menu, rezepte } = festtafel();
    zeige({ menu: mitSnapshot(menu, rezepte), rezepte, nutzer: LESER, icons: { rot: '', weiss: '', suess: '', keinStil: '' } });
    const dessert = within(screen.getByRole('region', { name: 'Dessert' }));
    const zeile = dessert.getByRole('button', { name: /Likörwein/ });
    expect(zeile.querySelector('img')).toBeNull();
    expect(zeile.querySelector('.wein-glas-fuellung--suess')).not.toBeNull();
  });
});

describe('Kulinarik', () => {
  const kueche = (rezepte, nachId) => rezepte.map((r) => (nachId[r.id] ? { ...r, kulinarik: nachId[r.id] } : r));

  it('zeigt je Gang Rebsorten aus der Weinregion seiner Küche, der Stil bleibt', () => {
    const { menu, rezepte: basis } = festtafel();
    const rezepte = kueche(basis, { lachstatar: ['Französische Küche'], schmorbraten: ['Italienische Küche'] });
    zeige({ menu: mitSnapshot(menu, rezepte), rezepte, nutzer: LESER });

    const hauptgang = within(screen.getByRole('region', { name: 'Hauptgang' }));
    expect(hauptgang.getByText('Rotwein, kräftig')).toBeInTheDocument();
    expect(hauptgang.getByText(/Barolo, Brunello di Montalcino, Primitivo/)).toBeInTheDocument();
    fireEvent.click(hauptgang.getByRole('button', { name: /Rotwein, kräftig/ }));
    expect(hauptgang.getByText('Beispiele passend zur italienischen Küche')).toBeInTheDocument();

    const vorspeise = within(screen.getByRole('region', { name: 'Vorspeise' }));
    expect(vorspeise.getByText(/Muscadet, Chablis, Picpoul de Pinet/)).toBeInTheDocument();
    // Dessert ohne Kulinarik: allgemeine Beispiele
    expect(within(screen.getByRole('region', { name: 'Dessert' })).getByText(/Portwein, Sherry, Madeira/)).toBeInTheDocument();
  });

  it('nimmt im Modus „Ein Wein für alles“ die Region des ganzen Menüs', () => {
    const { menu, rezepte: basis } = festtafel();
    const rezepte = kueche(basis, { lachstatar: ['Italienische Küche'], schmorbraten: ['Italienische Küche'] });
    zeige({ menu: mitSnapshot(menu, rezepte, { modus: 'einWein' }), rezepte, nutzer: LESER });

    const kopf = within(screen.getByRole('list', { name: 'Ein Wein für alle Gänge' }));
    expect(kopf.getByText(/Chianti, Barbera/)).toBeInTheDocument();
  });
});

describe('Ein Wein für alles', () => {
  const einWein = (menu, rezepte, optionen = {}) => mitSnapshot(menu, rezepte, { modus: 'einWein', ...optionen });

  it('zeigt im Kopf je eine Weiß- und eine Rotwein-Option mit dem Gang, zu dem sie am besten passt, und keine Weine je Gang', () => {
    const { menu, rezepte } = festtafel();
    zeige({ menu: einWein(menu, rezepte), rezepte, nutzer: LESER });

    const kopf = within(screen.getByRole('region', { name: 'Weinbegleitung' }));
    expect(kopf.getByText('Ein Wein für alle Gänge außer dem Dessert: Weiß oder Rot.')).toBeInTheDocument();
    expect(kopf.getByText('Ein Wein für alles')).toBeInTheDocument();

    const weine = within(kopf.getByRole('list', { name: 'Ein Wein für alle Gänge' }));
    const [rot, weiss] = weine.getAllByRole('listitem');
    expect(weine.getAllByRole('listitem')).toHaveLength(2);
    expect(within(rot).getByText('Rotwein, mittelkräftig')).toBeInTheDocument();
    expect(within(rot).getByText('Empfehlung · passt')).toBeInTheDocument();
    expect(within(rot).getByText('Am besten zu: Hauptgang')).toBeInTheDocument();
    expect(within(weiss).getByText('Weißwein, vollmundig')).toBeInTheDocument();
    expect(within(weiss).getByText('passt bedingt')).toBeInTheDocument();
    expect(within(weiss).getByText(/Grauburgunder, Chardonnay mit Holz, Viognier/)).toBeInTheDocument();

    // Das Dessert bekommt seinen eigenen Wein, ebenfalls im Kopf
    expect(within(kopf.getByRole('list', { name: 'Wein zu Dessert' })).getByText('Likörwein')).toBeInTheDocument();

    // Unter den Gängen keine Weinzeilen mehr
    ['Vorspeise', 'Hauptgang', 'Dessert'].forEach((name) => {
      const gang = within(screen.getByRole('region', { name }));
      expect(gang.queryByRole('list')).not.toBeInTheDocument();
      expect(gang.queryByRole('button')).not.toBeInTheDocument();
    });

    // Aufgeklappt: Label und Gründe je Gang, ohne Quellen und für Leser ohne Knöpfe
    fireEvent.click(within(rot).getByRole('button', { name: /Rotwein, mittelkräftig/ }));
    expect(within(rot).getByRole('heading', { name: 'Warum passt das?' })).toBeInTheDocument();
    expect(within(rot).getByRole('heading', { name: 'Vorspeise: passt' })).toBeInTheDocument();
    expect(within(rot).getByRole('heading', { name: 'Hauptgang: passt' })).toBeInTheDocument();
    expect(within(rot).queryAllByRole('link')).toHaveLength(0);
    expect(kopf.queryByRole('button', { name: /als Empfehlung festlegen/ })).not.toBeInTheDocument();

    expect(generiereWeinprofile).not.toHaveBeenCalled();
    expect(saveMenuWeinbegleitung).not.toHaveBeenCalled();
  });

  it('legt im Kopf die andere Farbe als Empfehlung fest, „Fixierung lösen“ hebt es auf', async () => {
    const { menu, rezepte } = festtafel();
    zeige({ menu: einWein(menu, rezepte), rezepte });
    const kopf = within(screen.getByRole('region', { name: 'Weinbegleitung' }));

    fireEvent.click(kopf.getByRole('button', { name: /Weißwein, vollmundig/ }));
    expect(kopf.getByText(/Die beste Wahl in dieser Farbe, aber nicht zu jedem Gang/)).toBeInTheDocument();
    fireEvent.click(kopf.getByRole('button', { name: '„Weißwein, vollmundig“ als Empfehlung festlegen' }));

    await waitFor(() => expect(saveMenuWeinbegleitung).toHaveBeenCalledTimes(1));
    expect(gespeicherterSnapshot()).toEqual(expect.objectContaining({
      modus: 'einWein',
      gemeinsamerStilId: 'weiss_voll',
      gewaehlterGemeinsamerStilId: 'weiss_voll',
    }));
    expect(gespeicherterSnapshot().einWeinOptionen.map((option) => option.stilId)).toEqual(['weiss_voll', 'rot_mittel']);
    expect(await kopf.findByText('· fixiert')).toBeInTheDocument();
    expect(generiereWeinprofile).not.toHaveBeenCalled();

    const zeile = kopf.getByRole('button', { name: /Weißwein, vollmundig/ });
    if (zeile.getAttribute('aria-expanded') === 'false') fireEvent.click(zeile);
    fireEvent.click(await kopf.findByRole('button', { name: 'Fixierung lösen' }));

    await waitFor(() => expect(saveMenuWeinbegleitung).toHaveBeenCalledTimes(2));
    expect(gespeicherterSnapshot(1).gewaehlterGemeinsamerStilId).toBeNull();
    expect(gespeicherterSnapshot(1).gemeinsamerStilId).toBe('rot_mittel');
  });

  it('zeigt am Gang nur den Hinweis, wenn er ohne Wein bleibt', () => {
    const menu = { id: 'm3', authorId: 'u1', sections: [{ name: 'Zwischengang', recipeIds: ['extrem'] }, { name: 'Hauptgang', recipeIds: ['braten'] }] };
    const rezepte = [rezept('extrem', E3_EXTREM), rezept('braten', G5_RINDERSCHMORBRATEN)];
    zeige({ menu: einWein(menu, rezepte), rezepte, nutzer: LESER });

    const zwischengang = within(screen.getByRole('region', { name: 'Zwischengang' }));
    expect(zwischengang.getByText('Hier lieber Bier oder Wasser.')).toBeInTheDocument();
    expect(zwischengang.queryByRole('list')).not.toBeInTheDocument();
    // Mit nur einem Gang im Kopf gibt es kein „Am besten zu“
    expect(screen.getByText('Rotwein, kräftig')).toBeInTheDocument();
    expect(screen.queryByText(/Am besten zu/)).not.toBeInTheDocument();
  });

  it('zeigt einen älteren Snapshot ohne Optionen im Kopf bis „Neu berechnen“ wie bisher je Gang', () => {
    const { menu, rezepte } = festtafel();
    const neu = einWein(menu, rezepte);
    const { einWeinOptionen: _optionen, ...alt } = neu.weinbegleitung;
    zeige({ menu: { ...neu, weinbegleitung: alt }, rezepte, nutzer: LESER });

    expect(screen.getByText('Ein Wein für alles: Rotwein, mittelkräftig')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Ein Wein für alle Gänge' })).not.toBeInTheDocument();
    const hauptgang = within(screen.getByRole('region', { name: 'Hauptgang' }));
    expect(hauptgang.getByText('Rotwein, mittelkräftig')).toBeInTheDocument();
    expect(hauptgang.getByText('Empfehlung · passt')).toBeInTheDocument();
  });
});

describe('Veraltete Weinbegleitung', () => {
  beforeAll(() => {
    if (typeof globalThis.TextEncoder === 'undefined') globalThis.TextEncoder = NodeTextEncoder;
  });

  beforeEach(() => {
    global.crypto = { subtle: webcrypto.subtle };
  });

  afterEach(() => {
    global.crypto = undefined;
  });

  // Profile mit echtem inputHash, damit sie als aktuell gelten
  const mitAktuellenProfilen = async (rezepte) => Promise.all(rezepte.map(async (r) => ({
    ...r,
    weinprofil: { ...r.weinprofil, inputHash: await weinprofilInputHash(r, { subtle: webcrypto.subtle }) },
  })));

  it('bietet „Neu berechnen“ an und schätzt nur das geänderte Rezept neu', async () => {
    const { menu, rezepte } = festtafel();
    const aktuell = await mitAktuellenProfilen(rezepte);
    const geaendert = aktuell.map((r) => (r.id === 'schmorbraten' ? { ...r, title: 'Schmorbraten mit Pilzen' } : r));
    generiereWeinprofile.mockResolvedValue({
      profile: { schmorbraten: { ...G5_RINDERSCHMORBRATEN, erstelltAm: 99 } },
      uebersprungen: [],
      fehlgeschlagen: [],
      fehlerGruende: {},
    });
    zeige({ menu: mitSnapshot(menu, aktuell, { inputHash: 'alt' }), rezepte: geaendert });

    fireEvent.click(await screen.findByRole('button', { name: 'Neu berechnen' }));

    await waitFor(() => expect(saveMenuWeinbegleitung).toHaveBeenCalledTimes(1));
    expect(generiereWeinprofile).toHaveBeenCalledWith(['schmorbraten']);
    expect(gespeicherterSnapshot().inputHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('zeigt Lesern nur den Hinweis', async () => {
    const { menu, rezepte } = festtafel();
    zeige({ menu: mitSnapshot(menu, rezepte, { inputHash: 'alt' }), rezepte, nutzer: LESER });
    expect(await screen.findByText('Menü oder Rezepte wurden seit der Berechnung geändert.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Neu berechnen' })).not.toBeInTheDocument();
  });

  it('zeigt Gästen auf der Freigabe-Seite das Ergebnis, ohne Hinweis, Knöpfe und KI-Aufruf', async () => {
    const { menu, rezepte } = festtafel();
    zeige({ menu: mitSnapshot(menu, rezepte, { inputHash: 'alt' }), rezepte, nutzer: null, isSharedView: true });

    expect(screen.getByText('3 Weine für 3 Gänge')).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Hauptgang' })).getByText('Rotwein, kräftig')).toBeInTheDocument();
    // Ohne Freigabe-Seite käme der Hinweis nach der asynchronen Hash-Prüfung
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 100)); });
    expect(screen.queryByText('Menü oder Rezepte wurden seit der Berechnung geändert.')).not.toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Weinbegleitung' })).queryByRole('button')).not.toBeInTheDocument();
    expect(generiereWeinprofile).not.toHaveBeenCalled();
    expect(saveMenuWeinbegleitung).not.toHaveBeenCalled();
  });

  it('zeigt keinen Hinweis, wenn Menü und Profile zum Snapshot passen', async () => {
    const { menu, rezepte } = festtafel();
    const aktuell = await mitAktuellenProfilen(rezepte);
    const { menueInputHash } = jest.requireActual('../utils/weinbegleitung/menue');
    const inputHash = await menueInputHash(menu, aktuell, { subtle: webcrypto.subtle });
    zeige({ menu: mitSnapshot(menu, aktuell, { inputHash }), rezepte: aktuell });
    await screen.findByText('3 Weine für 3 Gänge');
    // Die Prüfung läuft asynchron (Web Crypto): erst abwarten, dann prüfen
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 100)); });
    expect(screen.queryByText('Menü oder Rezepte wurden seit der Berechnung geändert.')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Neu berechnen' })).not.toBeInTheDocument();
  });
});

describe('Weinbegleitung in anderer Sprache (Mehrsprachigkeit PR 6g)', () => {
  it('Englisch: Zusammenfassung, Stil, Label und Gang unter seinem Standardnamen', () => {
    const { menu, rezepte } = festtafel();
    renderWithProviders(<Menue menu={mitSnapshot(menu, rezepte)} recipes={rezepte} currentUser={AUTOR} />, { sprache: 'en' });

    expect(screen.getByRole('heading', { level: 2, name: 'Wine pairing' })).toBeInTheDocument();
    expect(screen.getByText('3 wines for 3 courses')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Per course' })).toBeInTheDocument();
    // „Vorspeise“ ist ein Standardname, „Hauptgang“ ein eigener Name
    expect(screen.getByRole('list', { name: 'Wines with Starter' })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Wines with Hauptgang' })).toBeInTheDocument();
    expect(screen.getAllByText('Recommendation · excellent match').length).toBeGreaterThan(0);
  });

  it('Englisch: Meldung, wenn ein Gericht nicht eingeschätzt werden konnte', async () => {
    const { menu, rezepte } = festtafel();
    generiereWeinprofile.mockResolvedValue({
      profile: { lachstatar: G1_LACHSTATAR, schmorbraten: G5_RINDERSCHMORBRATEN },
      uebersprungen: [],
      fehlgeschlagen: ['mousse'],
      fehlerGruende: { mousse: 'tageslimit' },
    });
    renderWithProviders(<Menue menu={menu} recipes={ohneProfile(rezepte)} currentUser={AUTOR} />, { sprache: 'en' });

    fireEvent.click(screen.getByRole('button', { name: 'Create wine pairing' }));

    expect(await screen.findByText(/^One dish could not be assessed\. /)).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Dessert' })).getByText('Not assessed yet.')).toBeInTheDocument();
  });

  it('Französisch: ein Wein für alles mit „Idéal avec“', () => {
    const { menu, rezepte } = festtafel();
    renderWithProviders(
      <Menue menu={mitSnapshot(menu, rezepte, { modus: 'einWein' })} recipes={rezepte} currentUser={AUTOR} />,
      { sprache: 'fr' },
    );

    expect(screen.getByText('Un vin pour tous les plats sauf le dessert : blanc ou rouge.')).toBeInTheDocument();
    expect(screen.getAllByText('Idéal avec : Hauptgang').length).toBeGreaterThan(0);
  });
});

describe('Konkrete Weine im Menü (Getränkekacheln statt Weinstil)', () => {
  // Getränke wie MenuDetail sie aus dem Abschnitt „Drinks“ und dem Event reicht
  const getraenk = (id, displayName, kategorie, felder = {}) => ({
    id, displayName, name: displayName, kategorie, photoUrl: `https://bilder.test/${id}.jpg`, imageUrl: null, ...felder,
  });
  const RIESLING = getraenk('riesling', 'Riesling vom Testweingut', 'wein_weisswein', { rebsorten: ['Riesling'] });
  const CHIANTI = getraenk('chianti', 'Chianti Classico', 'wein_rotwein', { rebsorten: ['Sangiovese'] });
  const CABERNET = getraenk('cabernet', 'Napa Cabernet', 'wein_rotwein', { rebsorten: ['Cabernet Sauvignon'], photoUrl: null, imageUrl: 'https://bilder.test/drinks.jpg' });
  const PORT = getraenk('port', 'Ruby Portwein', 'wein_rotwein');
  const PILS = getraenk('pils', 'Pils', 'bier_pils');
  const ROSE = getraenk('rose', 'Rosé vom Testweingut', 'wein_rose');
  const SEKT = getraenk('sekt', 'Winzersekt', 'sekt');
  // „Wein“ ohne Farbe und ohne Rebsorte: keinem Stil zuordenbar
  const OHNE_STIL = getraenk('hauswein', 'Hauswein', 'wein');
  const ALLE = [RIESLING, CHIANTI, CABERNET, PORT, PILS];
  const zwischenmenue = () => ({
    menu: { id: 'm3', authorId: 'u1', sections: [{ name: 'Zwischengang', recipeIds: ['extrem'] }, { name: 'Hauptgang', recipeIds: ['braten'] }] },
    rezepte: [rezept('extrem', E3_EXTREM), rezept('braten', G5_RINDERSCHMORBRATEN)],
  });

  it('zeigt je Gang die Getränkekacheln mit Temperatur und Empfehlung statt der Weinstile', () => {
    const { menu, rezepte } = festtafel();
    zeige({ menu: mitSnapshot(menu, rezepte), rezepte, nutzer: LESER, getraenke: ALLE });

    const vorspeise = within(screen.getByRole('region', { name: 'Vorspeise' }));
    const [empfehlung, option] = within(vorspeise.getByRole('list', { name: 'Weine zu Vorspeise' })).getAllByRole('listitem');
    expect(within(empfehlung).getByText('Riesling vom Testweingut')).toBeInTheDocument();
    expect(within(empfehlung).getByText('8–10 °C')).toBeInTheDocument();
    expect(within(empfehlung).getByText('Empfehlung · passt hervorragend')).toBeInTheDocument();
    expect(empfehlung.querySelector('img')).toHaveAttribute('src', 'https://bilder.test/riesling.jpg');
    expect(within(option).getByText('Chianti Classico')).toBeInTheDocument();
    expect(within(option).getByText('16–18 °C')).toBeInTheDocument();
    expect(within(option).getByText('passt')).toBeInTheDocument();
    // Die allgemeinen Weinstile stehen dort nicht mehr
    expect(vorspeise.queryByText('Weißwein, leicht und frisch')).not.toBeInTheDocument();
    expect(vorspeise.queryByText('Rotwein, leicht')).not.toBeInTheDocument();

    const hauptgang = within(screen.getByRole('region', { name: 'Hauptgang' }));
    expect(hauptgang.getAllByRole('listitem').map((kachel) => within(kachel).getAllByText(/./)[0].textContent))
      .toEqual(['Napa Cabernet', 'Riesling vom Testweingut']);
    expect(hauptgang.getByText('Empfehlung · passt hervorragend')).toBeInTheDocument();
    expect(hauptgang.getByText('passt bedingt')).toBeInTheDocument();

    // Süßwein nur zum Dessert, Bier nirgends
    const dessert = within(screen.getByRole('region', { name: 'Dessert' }));
    expect(dessert.getByText('Ruby Portwein')).toBeInTheDocument();
    expect(dessert.getByText('Empfehlung · passt gut')).toBeInTheDocument();
    expect(hauptgang.queryByText('Ruby Portwein')).not.toBeInTheDocument();
    expect(screen.queryByText('Pils')).not.toBeInTheDocument();
    expect(saveMenuWeinbegleitung).not.toHaveBeenCalled();
  });

  it('Kachel im Querformat: Foto links, Temperatur mit Geschmacksprofil, ohne Foto das Symbol des Stils', () => {
    const { menu, rezepte } = festtafel();
    const riesling = { ...RIESLING, geschmacksprofil: ['mineralisch', 'trocken', 'unbekannt'] };
    zeige({ menu: mitSnapshot(menu, rezepte), rezepte, nutzer: LESER, getraenke: [riesling, CHIANTI, CABERNET] });

    const vorspeise = within(screen.getByRole('region', { name: 'Vorspeise' }));
    const empfehlung = vorspeise.getByRole('button', { name: /Riesling vom Testweingut/ });
    // Nur bekannte Begriffe, in der Reihenfolge des Formulars; der volle Text auch im Tooltip
    const details = within(empfehlung).getByText('8–10 °C').parentElement;
    expect(details).toHaveTextContent('8–10 °C · trocken, mineralisch');
    expect(details).toHaveAttribute('title', 'trocken, mineralisch');
    expect(empfehlung.querySelector('.weinbegleitung-kachel-bild img')).toHaveAttribute('src', 'https://bilder.test/riesling.jpg');
    // Ohne Geschmacksprofil nur die Temperatur
    const chianti = vorspeise.getByRole('button', { name: /Chianti Classico/ });
    expect(within(chianti).getByText('16–18 °C').parentElement).toHaveTextContent(/^16–18 °C$/);

    // Napa Cabernet hat kein eigenes Foto: das Glas des Stils statt des Kategoriebilds
    const cabernet = within(screen.getByRole('region', { name: 'Hauptgang' })).getByRole('button', { name: /Napa Cabernet/ });
    expect(cabernet.querySelector('img')).toBeNull();
    expect(cabernet.querySelector('svg.wein-glas')).not.toBeNull();
  });

  it('klappt die Kachel auf: Stil, als den die App den Wein einordnet, und die Gründe', () => {
    const { menu, rezepte } = festtafel();
    zeige({ menu: mitSnapshot(menu, rezepte), rezepte, nutzer: LESER, getraenke: ALLE });
    const vorspeise = within(screen.getByRole('region', { name: 'Vorspeise' }));

    const kachel = vorspeise.getByRole('button', { name: /Chianti Classico/ });
    expect(kachel).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(kachel);
    expect(kachel).toHaveAttribute('aria-expanded', 'true');
    expect(vorspeise.getByText('Eingeordnet als Rotwein, mittelkräftig')).toBeInTheDocument();
    expect(vorspeise.getByRole('heading', { name: 'Warum passt das?' })).toBeInTheDocument();
    expect(vorspeise.queryByRole('button', { name: /als Empfehlung festlegen/ })).not.toBeInTheDocument();
  });

  // Eigentümer 17.12.2026 (offener Punkt (b)): Eigene Weine haben Vorrang. Früher blieben hier die
  // Weinstile stehen, wo kein Wein S_MIN erreichte.
  it('zeigt eigene Weine auch, wo keiner gut passt: „passt bedingt“, keine Empfehlung, darüber der bessere Stil', () => {
    const { menu, rezepte } = festtafel();
    zeige({ menu: mitSnapshot(menu, rezepte), rezepte, nutzer: LESER, getraenke: [CABERNET, PILS] });

    // Cabernet zum Lachstatar erreicht S_MIN nicht, kommt aber infrage
    const vorspeise = within(screen.getByRole('region', { name: 'Vorspeise' }));
    const [kachel] = within(vorspeise.getByRole('list', { name: 'Weine zu Vorspeise' })).getAllByRole('listitem');
    expect(within(kachel).getByText('Napa Cabernet')).toBeInTheDocument();
    expect(within(kachel).getByText('passt bedingt')).toBeInTheDocument();
    expect(vorspeise.queryByText(/Empfehlung ·/)).not.toBeInTheDocument();
    expect(vorspeise.getByText('Besser passt: Weißwein, leicht und frisch')).toBeInTheDocument();
    // Die Weinstil-Optionen stehen dort nicht mehr
    expect(vorspeise.queryByText('Rotwein, leicht')).not.toBeInTheDocument();

    // Wo der Wein passt, wie bisher die Empfehlung ohne Hinweis
    const hauptgang = within(screen.getByRole('region', { name: 'Hauptgang' }));
    expect(hauptgang.getByText('Empfehlung · passt hervorragend')).toBeInTheDocument();
    expect(hauptgang.queryByText(/Besser passt/)).not.toBeInTheDocument();
  });

  it('bleibt bei den Weinstilen, wo kein Wein infrage kommt oder keiner einem Stil zuordenbar ist', () => {
    const { menu, rezepte } = festtafel();
    zeige({ menu: mitSnapshot(menu, rezepte), rezepte, nutzer: LESER, getraenke: [PORT, PILS, OHNE_STIL] });

    // Likörwein kommt zum Lachstatar nicht infrage, der Hauswein hat keinen Stil
    const vorspeise = within(screen.getByRole('region', { name: 'Vorspeise' }));
    expect(vorspeise.getByText('Weißwein, leicht und frisch')).toBeInTheDocument();
    expect(vorspeise.queryByText('Ruby Portwein')).not.toBeInTheDocument();
    expect(screen.queryByText('Hauswein')).not.toBeInTheDocument();
    expect(screen.queryByText(/Besser passt/)).not.toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Dessert' })).getByText('Ruby Portwein')).toBeInTheDocument();
  });

  it('zeigt eigene Weine zum Gang ohne passenden Stil mit „Hier lieber Bier oder Wasser“', () => {
    const { menu, rezepte } = zwischenmenue();
    zeige({ menu: mitSnapshot(menu, rezepte), rezepte, nutzer: LESER, getraenke: [CHIANTI, RIESLING] });

    const zwischengang = within(screen.getByRole('region', { name: 'Zwischengang' }));
    expect(zwischengang.getByText(/Hier lieber Bier oder Wasser\. Wer trotzdem Wein möchte:/)).toBeInTheDocument();
    expect(zwischengang.getAllByRole('listitem').map((kachel) => within(kachel).getAllByText(/./)[0].textContent))
      .toEqual(['Riesling vom Testweingut', 'Chianti Classico']);
    expect(zwischengang.getAllByText('passt bedingt')).toHaveLength(2);
    expect(zwischengang.queryByText(/Empfehlung ·/)).not.toBeInTheDocument();
    expect(zwischengang.queryByText(/Besser passt/)).not.toBeInTheDocument();
    // Keine Weinstil-Optionen daneben
    expect(zwischengang.queryByText('Weißwein, leicht und frisch')).not.toBeInTheDocument();
  });

  it('zeigt auch nur Rosé oder nur Sekt', () => {
    const { menu, rezepte } = festtafel();
    const { unmount } = zeige({ menu: mitSnapshot(menu, rezepte), rezepte, nutzer: LESER, getraenke: [ROSE] });
    let hauptgang = within(screen.getByRole('region', { name: 'Hauptgang' }));
    expect(hauptgang.getByText('Rosé vom Testweingut')).toBeInTheDocument();
    expect(hauptgang.getByText('passt bedingt')).toBeInTheDocument();
    expect(hauptgang.getByText('Besser passt: Rotwein, kräftig')).toBeInTheDocument();
    // Zur Vorspeise passt der Rosé gut: dort ist er die Empfehlung
    expect(within(screen.getByRole('region', { name: 'Vorspeise' })).getByText('Empfehlung · passt gut')).toBeInTheDocument();
    unmount();

    zeige({ menu: mitSnapshot(menu, rezepte), rezepte, nutzer: LESER, getraenke: [SEKT] });
    hauptgang = within(screen.getByRole('region', { name: 'Hauptgang' }));
    expect(hauptgang.getByText('Winzersekt')).toBeInTheDocument();
    expect(hauptgang.getByText('Besser passt: Rotwein, kräftig')).toBeInTheDocument();
  });

  it('zeigt ohne gespeicherte Weinbegleitung keine Kacheln', () => {
    const { menu, rezepte } = festtafel();
    zeige({ menu, rezepte, nutzer: LESER, getraenke: ALLE });
    expect(screen.queryByText('Riesling vom Testweingut')).not.toBeInTheDocument();
  });

  it('legt einen Wein als Empfehlung fest: Sein Stil wird für den Gang fixiert', async () => {
    const { menu, rezepte } = festtafel();
    zeige({ menu: mitSnapshot(menu, rezepte), rezepte, getraenke: ALLE });
    const vorspeise = within(screen.getByRole('region', { name: 'Vorspeise' }));

    fireEvent.click(vorspeise.getByRole('button', { name: /Chianti Classico/ }));
    fireEvent.click(vorspeise.getByRole('button', { name: '„Chianti Classico“ als Empfehlung festlegen' }));

    await waitFor(() => expect(saveMenuWeinbegleitung).toHaveBeenCalledTimes(1));
    expect(gespeicherterSnapshot().fixierungen).toEqual([{ sektionIndex: 0, sektionName: 'Vorspeise', stilId: 'rot_mittel' }]);
    const empfehlung = await vorspeise.findByText('· fixiert');
    expect(empfehlung.closest('li')).toHaveTextContent('Chianti Classico');
    expect(generiereWeinprofile).not.toHaveBeenCalled();
  });

  it('Ein Wein für alles: je Farbe ein Wein im Kopf, das Dessert mit seinem eigenen', () => {
    const { menu, rezepte } = festtafel();
    zeige({ menu: mitSnapshot(menu, rezepte, { modus: 'einWein' }), rezepte, nutzer: LESER, getraenke: ALLE });

    const kopf = within(screen.getByRole('region', { name: 'Weinbegleitung' }));
    const [rot, weiss] = within(kopf.getByRole('list', { name: 'Ein Wein für alle Gänge' })).getAllByRole('listitem');
    expect(within(rot).getByText('Chianti Classico')).toBeInTheDocument();
    expect(within(rot).getByText('Empfehlung · passt')).toBeInTheDocument();
    expect(within(rot).getByText('Am besten zu: Hauptgang')).toBeInTheDocument();
    expect(within(weiss).getByText('Riesling vom Testweingut')).toBeInTheDocument();
    expect(within(weiss).getByText('passt bedingt')).toBeInTheDocument();
    expect(kopf.queryByText('Rotwein, mittelkräftig')).not.toBeInTheDocument();

    const dessert = within(kopf.getByRole('list', { name: 'Wein zu Dessert' }));
    expect(dessert.getByText('Ruby Portwein')).toBeInTheDocument();
    expect(dessert.getByText('10–12 °C')).toBeInTheDocument();

    fireEvent.click(within(rot).getByRole('button', { name: /Chianti Classico/ }));
    expect(within(rot).getByRole('heading', { name: 'Vorspeise: passt' })).toBeInTheDocument();
    expect(within(rot).getByRole('heading', { name: 'Hauptgang: passt' })).toBeInTheDocument();
  });

  // Eigentümer 17.12.2026 (offener Punkt (b)): Früher blieben hier die Weinstile im Kopf stehen.
  it('Ein Wein für alles: passt kein Wein zu allen Gängen gut, der eigene ohne Empfehlung und der bessere Stil', () => {
    const { menu, rezepte } = festtafel();
    zeige({ menu: mitSnapshot(menu, rezepte, { modus: 'einWein' }), rezepte, nutzer: LESER, getraenke: [RIESLING] });
    const kopf = within(screen.getByRole('region', { name: 'Weinbegleitung' }));
    const alle = within(kopf.getByRole('list', { name: 'Ein Wein für alle Gänge' }));
    expect(alle.getByText('Riesling vom Testweingut')).toBeInTheDocument();
    expect(alle.getByText('passt bedingt')).toBeInTheDocument();
    expect(kopf.getByText('Besser passt: Rotwein, mittelkräftig')).toBeInTheDocument();
    expect(alle.queryByText(/Empfehlung ·/)).not.toBeInTheDocument();
    // Die Weinstil-Optionen stehen dort nicht mehr
    expect(alle.queryByText('Rotwein, mittelkräftig')).not.toBeInTheDocument();

    // Dessert: Der Riesling steht schon im Kopf und erscheint dort nicht noch einmal (Eigentümer
    // 17.12.2026, „warum taucht der Weißwein doppelt auf?“); es bleibt der Weinstil des Gangs.
    expect(kopf.getAllByText('Riesling vom Testweingut')).toHaveLength(1);
    const dessert = within(kopf.getByRole('list', { name: 'Wein zu Dessert' }));
    expect(dessert.getByText('Likörwein')).toBeInTheDocument();
    expect(kopf.queryByText('Besser passt: Likörwein')).not.toBeInTheDocument();
  });

  it('Ein Wein für alles: zum Dessert ein anderer eigener Wein als im Kopf', () => {
    const { menu, rezepte } = festtafel();
    zeige({ menu: mitSnapshot(menu, rezepte, { modus: 'einWein' }), rezepte, nutzer: LESER, getraenke: [RIESLING, CHIANTI, CABERNET] });
    const kopf = within(screen.getByRole('region', { name: 'Weinbegleitung' }));
    const alle = within(kopf.getByRole('list', { name: 'Ein Wein für alle Gänge' }));
    expect(alle.getAllByRole('listitem').map((kachel) => within(kachel).getAllByText(/./)[0].textContent))
      .toEqual(['Chianti Classico', 'Riesling vom Testweingut']);
    const dessert = within(kopf.getByRole('list', { name: 'Wein zu Dessert' }));
    expect(dessert.getByText('Napa Cabernet')).toBeInTheDocument();
    expect(dessert.queryByText('Riesling vom Testweingut')).not.toBeInTheDocument();
    expect(dessert.queryByText('Chianti Classico')).not.toBeInTheDocument();
  });

  it('Ein Wein für alles: ohne Wein, der für alle Gänge infrage kommt, bleiben die Weinstile im Kopf', () => {
    const { menu, rezepte } = festtafel();
    zeige({ menu: mitSnapshot(menu, rezepte, { modus: 'einWein' }), rezepte, nutzer: LESER, getraenke: [PORT] });
    const kopf = within(screen.getByRole('region', { name: 'Weinbegleitung' }));
    expect(kopf.getByText('Rotwein, mittelkräftig')).toBeInTheDocument();
    expect(kopf.queryByText(/Besser passt/)).not.toBeInTheDocument();
    // Der Portwein bleibt beim Dessert, dort als Empfehlung
    const dessert = within(kopf.getByRole('list', { name: 'Wein zu Dessert' }));
    expect(dessert.getByText('Ruby Portwein')).toBeInTheDocument();
    expect(dessert.getByText('Empfehlung · passt gut')).toBeInTheDocument();
  });

  it('Ein Wein für alles: Rosé im Kopf nur, wenn kein Rot- oder Weißwein infrage kommt', () => {
    const { menu, rezepte } = festtafel();
    const { unmount } = zeige({ menu: mitSnapshot(menu, rezepte, { modus: 'einWein' }), rezepte, nutzer: LESER, getraenke: [ROSE] });
    let alle = within(screen.getByRole('list', { name: 'Ein Wein für alle Gänge' }));
    expect(alle.getByText('Rosé vom Testweingut')).toBeInTheDocument();
    expect(alle.getByText('passt bedingt')).toBeInTheDocument();
    unmount();

    zeige({ menu: mitSnapshot(menu, rezepte, { modus: 'einWein' }), rezepte, nutzer: LESER, getraenke: [ROSE, CHIANTI] });
    alle = within(screen.getByRole('list', { name: 'Ein Wein für alle Gänge' }));
    expect(alle.getByText('Chianti Classico')).toBeInTheDocument();
    expect(alle.queryByText('Rosé vom Testweingut')).not.toBeInTheDocument();
  });

  it('Ein Wein für alles: am Gang ohne passenden Stil bleibt nur der Hinweis', () => {
    const { menu, rezepte } = zwischenmenue();
    zeige({ menu: mitSnapshot(menu, rezepte, { modus: 'einWein' }), rezepte, nutzer: LESER, getraenke: [CHIANTI, RIESLING] });
    const zwischengang = within(screen.getByRole('region', { name: 'Zwischengang' }));
    expect(zwischengang.getByText('Hier lieber Bier oder Wasser.')).toBeInTheDocument();
    expect(zwischengang.queryByRole('list')).not.toBeInTheDocument();
  });

  it('Englisch: Einordnung in der Sprache der App', () => {
    const { menu, rezepte } = festtafel();
    renderWithProviders(
      <Menue menu={mitSnapshot(menu, rezepte)} recipes={rezepte} currentUser={LESER} getraenke={ALLE} />,
      { sprache: 'en' },
    );
    const vorspeise = within(screen.getByRole('region', { name: 'Vorspeise' }));
    fireEvent.click(vorspeise.getByRole('button', { name: /Riesling vom Testweingut/ }));
    expect(vorspeise.getByText(/^Classed as /)).toBeInTheDocument();
    expect(vorspeise.getByText('Recommendation · excellent match')).toBeInTheDocument();
  });
});
