/**
 * Der Kalender auf Tablet und Handy: Tagesleiste, Einzelheiten beim Kalender, der Bereich „Jetzt“ und der Weg in den Kochmodus. Was für
 * alle gilt, läuft auf dem Tablet quer. Ziehen, dehnen und die Fenster prüft AblaufKalender.test.js, hier nur, dass sie auch in dieser
 * Ansicht ankommen, und das Blatt am Finger AblaufBlatt.test.js. Ohne Layout (jsdom); wie es aussieht, zeigt scripts/screenshots
 * (menue-ablauf-tag…).
 */
import { createHash } from 'crypto';
import { TextEncoder as NodeTextEncoder } from 'util';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '../test-utils';
import MenueAblauf from './MenueAblauf';
import useMenueAblauf from '../hooks/useMenueAblauf';
import { formatiereUhrzeit } from '../i18n/format';
import { ab } from '../utils/ablauf/__fixtures__/profil';
import { bauePlanEingabe, erstellePlan, gaengeDesMenues, menueAblaufHash, profilHash } from '../utils/ablauf/menuePlan';
import { mitMise } from '../utils/ablauf/mise';
import { planeAbend } from '../utils/ablauf/planeAbend';
import { fuerKalender } from '../utils/ablauf/vortag';
import { ladeGeltendeProfile } from '../utils/ablaufprofil/laden';
import { saveMenuAblauf, saveMenuAblaufHaken } from '../utils/menuFirestore';

jest.mock('../utils/ablaufprofil/laden', () => ({ ladeGeltendeProfile: jest.fn() }));
jest.mock('../utils/ablaufprofil/callables', () => ({ schaetzeAblaufprofile: jest.fn() }));
jest.mock('../utils/recipeFirestore', () => ({ saveRecipeMiseZeile: jest.fn() }));
jest.mock('../utils/menuFirestore', () => ({ saveMenuAblauf: jest.fn(), saveMenuAblaufHaken: jest.fn() }));

const PRO_MINUTE = 4.2; // Maßstab beim Öffnen
const rezept = (id, title) => ({ id, title, portionen: 4, ingredients: ['Salz'], steps: ['Erst das.', 'Dann das.'] });
const recipes = [rezept('a', 'Suppe'), rezept('b', 'Reh')];
const abschnitte = {
  a: [{ ...ab('a1', 'Gemüse schneiden', 20, 'hand', [], 240), stufe: 'vortag' }, { ...ab('a2', 'Suppe kochen', 30, 'herd', ['a1'], 60), stufe: 'kurz' }],
  b: [{ ...ab('b1', 'Reh würzen', 10, 'hand', [], 60), stufe: 'kuehl' }, { ...ab('b2', 'Reh braten', 40, 'ofen200', ['b1'], 5), stufe: 'sofort' }],
};
const profileMit = (stufen = {}) => new Map(Object.entries(abschnitte).map(([id, liste]) => (
  [id, { teil: 'ki', abschnitte: liste.map((x) => ({ ...x, stufe: stufen[x.id] ?? x.stufe })) }])));
let profile;
// Ein Samstag
const menu = {
  id: 'm1', name: 'Wildmenü', authorId: 'u1', menuDate: '2027-01-09',
  sections: [{ name: 'Vorspeise', recipeIds: ['a'] }, { name: 'Hauptspeise', recipeIds: ['b'] }],
  gangZeiten: [{ sektionName: 'Vorspeise', beginn: 1170 }, { sektionName: 'Hauptspeise', beginn: 1230 }],
};
const a1AmVortag = { gericht: 'a', abschnitt: 'a1', gang: 'g1', von: -240 }; // Freitag, 20:00

/** Menü mit einem fertigen Plan, wie ihn die App speichert */
async function mitPlan({ personen = 1, fest = [], ereignisse = [], ...mehr } = {}, daran = {}) {
  const roh = { ...bauePlanEingabe({ gaenge: gaengeDesMenues(menu, recipes), verlinkt: [], profile, personen }), fest, ereignisse };
  const eingabe = fest.length > 0 ? fuerKalender(roh, [], null) : roh;
  const ergebnis = planeAbend(eingabe);
  expect(ergebnis.ok).toBe(true);
  const plan = erstellePlan({
    ergebnis, eingabe, profile, gaenge: gaengeDesMenues(menu, recipes), eigenes: { fest, ereignisse },
    inputHash: await menueAblaufHash(menu, recipes), profilStand: await profilHash(['a', 'b'], profile),
  });
  return { ...menu, ...daran, ablauf: { ...plan, ...mehr } };
}
const mitVortag = (mehr) => mitPlan({ fest: [a1AmVortag], ...mehr });
const beginn = (menue, id) => menue.ablauf.zeilen.find((z) => z.art === 'abschnitt' && z.abschnitt === id).von;
const uhr = (minuten) => `${String(Math.floor(minuten / 60)).padStart(2, '0')}:${String(minuten % 60).padStart(2, '0')}`;
/** Stellt die Uhr auf eine Minute des Plans. */
const stelleUhr = (minuten) => jest.setSystemTime(new Date(2027, 0, 9, 0, minuten));

/** Wie Web Crypto, aber ohne eigenen Thread: Nach jedem act ist der Vergleich mit dem Menü fertig. */
const subtle = { digest: async (_art, daten) => Uint8Array.from(createHash('sha256').update(Buffer.from(daten)).digest()).buffer };

const fensterMasse = { innerWidth: window.innerWidth, innerHeight: window.innerHeight };
const geraet = (innerWidth, innerHeight, maxTouchPoints) => {
  Object.entries({ innerWidth, innerHeight }).forEach(([name, value]) => Object.defineProperty(window, name, { configurable: true, writable: true, value }));
  Object.defineProperty(navigator, 'maxTouchPoints', { configurable: true, value: maxTouchPoints });
};

const onClose = jest.fn();
const onZeiten = jest.fn();
function Ansicht({ menue, darfPlanen = true, ...props }) {
  const ablauf = useMenueAblauf({ menu: menue, recipes, darfPlanen, offenAnsicht: true });
  return <MenueAblauf menu={menue} recipes={recipes} ablauf={ablauf} ablaufHaken={menue.ablaufHaken} darfPlanen={darfPlanen} schmal={false} onZeiten={onZeiten} onClose={onClose} {...props} />;
}
const zeige = async (menue, { stand, ...props } = {}, optionen) => {
  await act(async () => { renderWithProviders(<Ansicht menue={menue} stand={stand} {...props} />, optionen); });
  if (!stand) await act(async () => { fireEvent.click(screen.getByRole('radio', { name: /Kalender|Calendar|Calendrier/ })); });
  await act(async () => {});
};

const knopf = (name, wo = screen) => wo.getByRole('button', { name });
const tippe = (el) => act(async () => { fireEvent.click(typeof el === 'string' ? knopf(el) : el); });
const block = (name) => screen.getByRole('button', { name: new RegExp(`^${name}, \\d\\d:\\d\\d bis`) });
const jetztBereich = () => within(screen.getByRole('complementary'));
const tagTitel = () => screen.getByRole('heading', { name: / – / }).textContent;
const zeiger = (el, art, y) => {
  const event = new MouseEvent(`pointer${art}`, { bubbles: true, cancelable: true, clientX: 100, clientY: y, button: 0 });
  Object.defineProperties(event, { pointerId: { value: 7 }, pointerType: { value: 'mouse' }, isPrimary: { value: true } });
  fireEvent(el, event);
};

describe('Ablauf als Kalender auf Tablet und Handy', () => {
  const cryptoVorher = global.crypto;
  beforeAll(() => { global.TextEncoder = global.TextEncoder || NodeTextEncoder; });
  beforeEach(() => {
    // Nur das Datum steht still, Timer laufen weiter
    jest.useFakeTimers({ doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate', 'queueMicrotask', 'nextTick', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame'] });
    jest.setSystemTime(new Date(2026, 11, 22, 10, 0));
    global.crypto = { subtle };
    saveMenuAblauf.mockResolvedValue();
    saveMenuAblaufHaken.mockResolvedValue();
    profile = profileMit();
    ladeGeltendeProfile.mockResolvedValue(profile);
    geraet(1366, 1024, 5);
  });
  afterEach(() => {
    jest.useRealTimers();
    global.crypto = cryptoVorher;
    geraet(fensterMasse.innerWidth, fensterMasse.innerHeight, 0);
  });

  it('am Rechner bleibt der bisherige Kalender', async () => {
    geraet(1366, 1024, 0);
    await zeige(await mitPlan());
    expect(block('Gemüse schneiden')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Tag wählen' })).not.toBeInTheDocument();
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
  });

  it('öffnet mit „Als Nächstes“, und „Alle Schritte“ führt dahin zurück', async () => {
    await act(async () => { renderWithProviders(<Ansicht menue={await mitPlan()} />); });
    expect(screen.getByRole('heading', { name: 'Als Nächstes' })).toBeInTheDocument();
    await tippe(screen.getByRole('radio', { name: 'Kalender' }));
    expect(screen.queryByRole('radio', { name: 'Kalender' })).not.toBeInTheDocument();
    await tippe('Alle Schritte');
    expect(screen.getByRole('radio', { name: 'Als Nächstes' })).toBeChecked();
  });

  describe('Tage', () => {
    it('zeigt die Woche des Essens, wählen lassen sich nur Vortag und Essen', async () => {
      await zeige(await mitVortag());
      const leiste = within(screen.getByRole('group', { name: 'Tag wählen' }));
      expect(leiste.getAllByRole('button').map((x) => [x.getAttribute('aria-label'), x.getAttribute('aria-pressed')])).toEqual([
        ['Freitag, 8. Januar', 'true'], ['Samstag, 9. Januar', 'false'],
      ]);
      expect(leiste.getByText('Vortag')).toBeInTheDocument();
      expect(leiste.getByText('Essen')).toBeInTheDocument();
      expect(leiste.getAllByText(/^\d+$/).map((x) => x.textContent)).toEqual(['4', '5', '6', '7', '8', '9', '10']);
      expect(tagTitel()).toBe('Freitag – 8. Jan. 2027');
      expect(screen.getByText('KW 1')).toBeInTheDocument();
      expect(block('Gemüse schneiden')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /^Reh würzen/ })).not.toBeInTheDocument();

      await tippe('Samstag, 9. Januar');
      expect(tagTitel()).toBe('Samstag – 9. Jan. 2027');
      expect(block('Reh würzen')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /^Gemüse schneiden, / })).not.toBeInTheDocument();
    });

    it('sind zwei Tage für die Vorbereitung eingestellt, lässt sich auch der frühere wählen', async () => {
      profile = profileMit({ a1: 'haltbar' });
      ladeGeltendeProfile.mockResolvedValue(profile);
      await zeige(await mitPlan({ fest: [{ ...a1AmVortag, von: -1620 }], vorbereitung: { tage: 2, amTag: [] } })); // Donnerstag, 21:00
      const leiste = within(screen.getByRole('group', { name: 'Tag wählen' }));
      expect(leiste.getAllByRole('button').map((x) => [x.getAttribute('aria-label'), x.getAttribute('aria-pressed')])).toEqual([
        ['Donnerstag, 7. Januar', 'true'], ['Freitag, 8. Januar', 'false'], ['Samstag, 9. Januar', 'false'],
      ]);
      expect(['Vorher', 'Vortag', 'Essen'].map((wort) => leiste.getAllByText(wort).length)).toEqual([1, 1, 1]);
      expect(tagTitel()).toBe('Donnerstag – 7. Jan. 2027');
      expect(block('Gemüse schneiden')).toBeInTheDocument();
      await tippe('Freitag, 8. Januar');
      expect(tagTitel()).toBe('Freitag – 8. Jan. 2027');
      expect(screen.queryByRole('button', { name: /^Gemüse schneiden, / })).not.toBeInTheDocument();
    });

    it('unter dem Vortag geht es zum Tag des Essens weiter', async () => {
      await zeige(await mitVortag());
      await tippe(knopf(/^Samstag, 9. Januar ab \d\d:\d\d, 10 Min. Handarbeit$/));
      expect(tagTitel()).toBe('Samstag – 9. Jan. 2027');
    });

    it('was über Nacht steht, hat an beiden Tagen eine Zeile, und ein Tipp darauf zeigt mehr', async () => {
      const menue = await mitVortag();
      await zeige(menue);
      expect(screen.getByText('Über Nacht')).toBeInTheDocument();
      await tippe('im Kühlschrank Suppe ab 20:20');
      expect(jetztBereich().getByRole('heading', { name: 'Gemüse schneiden' })).toBeInTheDocument();
      await tippe('Samstag, 9. Januar');
      expect(knopf(/^im Kühlschrank Suppe bis \d\d:\d\d$/)).toHaveAttribute('aria-pressed', 'true');
    });

    it('am Tag selbst öffnet er heute, mit der Uhrzeit im Kalender', async () => {
      const menue = await mitPlan();
      stelleUhr(beginn(menue, 'a1') + 5);
      await zeige(menue);
      expect(tagTitel()).toBe('Samstag – 9. Jan. 2027');
      expect(screen.getByLabelText(/^Jetzt \d\d:\d\d/)).toHaveTextContent(uhr(beginn(menue, 'a1') + 5));
      // Der Vortag ist vorbei und war leer
      expect(screen.queryByRole('button', { name: 'Freitag, 8. Januar' })).not.toBeInTheDocument();
    });

    it('am leeren Vortag steht, dass noch nichts geplant ist', async () => {
      await zeige(await mitPlan());
      expect(tagTitel()).toBe('Samstag – 9. Jan. 2027');
      await tippe('Freitag, 8. Januar');
      expect(screen.getByText('Für diesen Tag ist noch nichts geplant.')).toBeInTheDocument();
      expect(screen.queryByLabelText(/^Jetzt \d\d:\d\d/)).not.toBeInTheDocument();
    });

    it('ohne Datum gibt es keine Woche und keine Uhr, die Tage heißen nach dem Essen', async () => {
      const { menuDate: _ohne, ...menue } = await mitVortag();
      await zeige({ ...menue });
      expect(screen.queryByText(/^KW/)).not.toBeInTheDocument();
      const tage = screen.getByRole('radiogroup', { name: 'Tag wählen' });
      expect(within(tage).getAllByRole('radio')).toHaveLength(2);
      expect(jetztBereich().queryByText(/^\d\d:\d\d$/, { selector: '.ablauf-jetzt-uhr' })).not.toBeInTheDocument();
    });
  });

  describe('was allein läuft', () => {
    const vorher = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth');
    let breite;
    beforeEach(() => {
      breite = 800;
      Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get: () => breite });
    });
    afterEach(() => { Object.defineProperty(Element.prototype, 'clientWidth', vorher); });
    const uhrzeiten = (name) => [...screen.getByText(name, { selector: '.ablauf-balken-was' }).closest('button').querySelectorAll('.ablauf-balken-zeit')].map((x) => x.textContent);

    it.each(['de', 'en', 'fr'])('nennt Beginn und Ende, das Vorheizen auch (%s)', async (sprache) => {
      const menue = await mitPlan();
      await zeige(menue, {}, { sprache });
      const { von, bis } = menue.ablauf.zeilen.find((z) => z.art === 'abschnitt' && z.abschnitt === 'b2');
      const heizen = menue.ablauf.zeilen.find((z) => z.art === 'vorheizen' && z.abschnitt === 'b2');
      const uhrzeit = (minuten) => formatiereUhrzeit(minuten, sprache);
      expect(uhrzeiten('Reh braten')).toEqual([`${uhrzeit(heizen.von)}–${uhrzeit(von)}`, `${uhrzeit(von)}–${uhrzeit(bis)}`]);
    });

    it('ist es dafür zu eng, bleibt der Beginn wie in „Als Nächstes“, und zuletzt nur der Name', async () => {
      const name = 'Rehrücken im Ofen braten';
      profile.get('b').abschnitte[1].kurz = { de: name, en: name, fr: name };
      const menue = await mitPlan();
      breite = 459; // „Rehrücken im Ofen“ füllt eine von zwei Zeilen, „braten 19:49–20:29“ passt nicht mehr in die andere
      await zeige(menue);
      expect(uhrzeiten(name).pop()).toBe(uhr(beginn(menue, 'b2')));
      cleanup();
      breite = 300;
      await zeige(menue);
      expect(uhrzeiten(name).filter((wann) => wann.startsWith(uhr(beginn(menue, 'b2'))))).toEqual([]);
    });
  });

  describe('ein Schritt', () => {
    it('ein Tipp zeigt Einzelheiten daneben, der zweite schließt sie; Escape auch, ohne den Ablauf zu schließen', async () => {
      const menue = await mitPlan();
      await zeige(menue);
      await tippe(block('Reh braten'));
      expect(screen.queryByRole('dialog', { name: 'Reh braten' })).not.toBeInTheDocument();
      expect(block('Reh braten')).toHaveAttribute('aria-pressed', 'true');
      const bereich = jetztBereich();
      expect(bereich.getByRole('heading', { name: 'Reh braten' })).toBeInTheDocument();
      expect(bereich.getByText('Reh')).toBeInTheDocument();
      expect(bereich.getByText(/Ofen/)).toBeInTheDocument();
      expect(bereich.getByRole('button', { name: `Beginn ändern, jetzt ${uhr(beginn(menue, 'b2'))}` })).toBeInTheDocument();
      expect(bereich.getByRole('button', { name: 'Tag ändern, jetzt Samstag, 9. Januar' })).toBeInTheDocument();
      expect(bereich.queryByText('Wer')).not.toBeInTheDocument();
      await tippe(block('Reh braten'));
      expect(jetztBereich().queryByRole('heading', { name: 'Reh braten' })).not.toBeInTheDocument();

      await tippe(block('Reh würzen'));
      fireEvent.keyDown(document, { key: 'Escape' });
      expect(jetztBereich().queryByRole('heading', { name: 'Reh würzen' })).not.toBeInTheDocument();
      expect(onClose).not.toHaveBeenCalled();
      await tippe(block('Reh würzen'));
      await tippe('Zurück zu „Jetzt“');
      expect(block('Reh würzen')).toHaveAttribute('aria-pressed', 'false');
    });

    it('zu zweit steht, wer ihn macht; ein Tipp auf den Wert öffnet das Fenster zum Ändern', async () => {
      await zeige(await mitPlan({ personen: 2 }));
      await tippe(block('Gemüse schneiden'));
      await tippe(jetztBereich().getByRole('button', { name: /^Wer ändern, jetzt Person [12]$/ }));
      expect(screen.getByRole('dialog', { name: 'Gemüse schneiden' })).toBeInTheDocument();
    });

    it('lässt sich ziehen wie im bisherigen Kalender', async () => {
      const menue = await mitPlan();
      await zeige(menue);
      const el = block('Gemüse schneiden');
      zeiger(el, 'down', 6000);
      zeiger(el, 'move', 6000 - 30 * PRO_MINUTE);
      await act(() => new Promise((fertig) => { setTimeout(fertig, 60); }));
      await act(async () => {
        zeiger(el, 'up', 6000 - 30 * PRO_MINUTE);
        fireEvent.click(el, { detail: 1 }); // kommt im Browser nach jedem Ziehen
      });
      await waitFor(() => expect(saveMenuAblauf).toHaveBeenCalled());
      expect(saveMenuAblauf.mock.lastCall[1].fest).toEqual([expect.objectContaining({ abschnitt: 'a1', von: Math.round((beginn(menue, 'a1') - 30) / 5) * 5 })]);
      expect(block('Gemüse schneiden')).toHaveAttribute('aria-pressed', 'false');
    });

    it('wer nur zusieht, sieht Einzelheiten ohne Knöpfe zum Ändern', async () => {
      const menue = await mitPlan();
      stelleUhr(beginn(menue, 'a1') + 5);
      await zeige(menue, { darfPlanen: false });
      expect(jetztBereich().queryByRole('button', { name: /erledigt/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Aufgabe hinzufügen' })).not.toBeInTheDocument();
      await tippe(block('Reh braten'));
      expect(jetztBereich().queryByRole('button', { name: / ändern, / })).not.toBeInTheDocument();
      expect(jetztBereich().getByText(uhr(beginn(menue, 'b2')))).toBeInTheDocument();
    });
  });

  describe('Jetzt', () => {
    it('zeigt Uhrzeit, wer was macht, was allein läuft und was danach kommt; „Erledigt“ hakt ab', async () => {
      const menue = await mitPlan();
      stelleUhr(beginn(menue, 'a1') + 5);
      await zeige(menue);
      const bereich = jetztBereich();
      expect(bereich.getByText(uhr(beginn(menue, 'a1') + 5))).toBeInTheDocument();
      expect(bereich.getByText(/^Vorspeise in /)).toBeInTheDocument();
      expect(bereich.getByRole('heading', { name: 'Jetzt dran' })).toBeInTheDocument();
      expect(within(bereich.getByRole('group', { name: 'Gemüse schneiden' })).getByText('noch 15 Min.')).toBeInTheDocument();
      expect(bereich.getByText('Gerade nichts')).toBeInTheDocument();
      expect(bereich.getByRole('heading', { name: 'Danach' })).toBeInTheDocument();
      expect(bereich.getByRole('heading', { name: 'Heute am Tisch' })).toBeInTheDocument();
      await tippe('Erledigt: Gemüse schneiden');
      expect(saveMenuAblaufHaken).toHaveBeenCalledWith('m1', expect.stringContaining('a|a1|'), expect.anything());
      expect(saveMenuAblauf).not.toHaveBeenCalled();
    });

    it('was beide zusammen tun, nennt keine einzelne Person', async () => {
      const [mise] = mitMise([], { vorher: null, gaenge: gaengeDesMenues(menu, recipes), profile, personen: 2 });
      const menue = await mitPlan({ personen: 2, ereignisse: [mise] });
      stelleUhr(menue.ablauf.zeilen.find(({ art }) => art === 'ereignis').von + 1);
      await zeige(menue);
      const karte = within(jetztBereich().getByRole('group', { name: 'Mise en Place' }));
      expect(karte.getByText('beide · nach allen Vorbereitungen')).toBeInTheDocument();
      expect(karte.getByText(/^Zutaten, Vorbereitetes und Geräte bereitstellen/)).toBeInTheDocument();
      expect(karte.queryByText(/Person/)).not.toBeInTheDocument();
    });

    it('was gerade allein läuft, steht mit dem Rest seiner Zeit da', async () => {
      const menue = await mitPlan();
      stelleUhr(beginn(menue, 'b2') + 10);
      await zeige(menue);
      const liste = within(jetztBereich().getByRole('heading', { name: 'Läuft allein' }).parentElement.querySelector('.ablauf-jetzt-liste--laeuft'));
      expect(liste.getByText('Reh braten')).toBeInTheDocument();
      expect(liste.getByText(/^noch (29|30) Min\.$/)).toBeInTheDocument();
    });

    it('am Vortag sagt er, wie lange heute noch zu tun ist, danach, wann es weitergeht', async () => {
      const menue = await mitVortag();
      stelleUhr(-235);
      await zeige(menue);
      expect(jetztBereich().getByText('Noch 15 Min., dann ist für heute alles getan.')).toBeInTheDocument();
      expect(jetztBereich().getByRole('heading', { name: 'Morgen am Tisch' })).toBeInTheDocument();
      expect(jetztBereich().getByRole('heading', { name: 'Danach: Samstag, 9. Januar' })).toBeInTheDocument();
    });

    it.each([
      ['de', 'Als Nächstes: Freitag, 8. Januar', 'Danach: Samstag, 9. Januar'],
      ['fr', 'Ensuite : vendredi 8 janvier', 'Ensuite : samedi 9 janvier'],
    ])('beginnt es erst an einem anderen Tag und geht am Tag darauf weiter, stehen beide Tage da (%s)', async (sprache, dran, danach) => {
      await zeige(await mitVortag(), {}, { sprache });
      expect(jetztBereich().getAllByRole('heading').map((x) => x.textContent.replace(/\u00a0/g, ' '))).toEqual(expect.arrayContaining([dran, danach]));
    });

    it('geht es am selben Tag weiter, steht der Tag nur einmal da', async () => {
      await zeige(await mitPlan());
      expect(jetztBereich().getByRole('heading', { name: 'Als Nächstes: Samstag, 9. Januar' })).toBeInTheDocument();
      expect(jetztBereich().getByRole('heading', { name: 'Danach' })).toBeInTheDocument();
    });

    it('Uhrzeiten der Gänge öffnen ihr Fenster, Hinweise zum Plan stehen hinter ihrem Knopf', async () => {
      const menue = await mitPlan({ hinweise: [{ art: 'vorarbeit_fertig', bis: 1100 }] });
      await zeige(menue);
      await tippe(jetztBereich().getByRole('button', { name: /19:30.*Vorspeise/ }));
      expect(onZeiten).toHaveBeenCalled();
      await tippe('2 Hinweise');
      expect(jetztBereich().getByText(/^Bis 18:20 Uhr ist die Vorarbeit getan/)).toBeInTheDocument();
      await tippe('Zurück zu „Jetzt“');
      expect(knopf('2 Hinweise')).toBeInTheDocument();
    });

    it('passt der Plan nicht mehr zum Menü, steht das über dem Tag', async () => {
      await zeige({ ...(await mitPlan()), portionCounts: { a: 12 } });
      expect(await screen.findByText('Der Ablauf ist nicht mehr aktuell')).toBeInTheDocument();
      expect(knopf('Neu berechnen')).toBeInTheDocument();
      expect(screen.getByRole('group', { name: 'Tag wählen' })).toBeInTheDocument();
    });
  });

  it('aus dem Kochmodus zurück steht derselbe Tag mit demselben Schritt da', async () => {
    const onKochmodus = jest.fn();
    const menue = await mitVortag();
    await zeige(menue, { onKochmodus });
    await tippe('Samstag, 9. Januar');
    await tippe(block('Reh würzen'));
    await tippe('Vergrößern');
    await tippe(jetztBereich().getByRole('button', { name: /^Im Kochmodus öffnen/ }));
    expect(onKochmodus).toHaveBeenCalledWith(expect.objectContaining({ gericht: 'b' }), { kalender: expect.objectContaining({ tag: 0, mass: 3 }) });
    const [, stand] = onKochmodus.mock.calls[0];
    document.body.innerHTML = '';
    await zeige(menue, { onKochmodus, stand });
    expect(tagTitel()).toBe('Samstag – 9. Jan. 2027');
    expect(jetztBereich().getByRole('heading', { name: 'Reh würzen' })).toBeInTheDocument();
  });

  it('wer abhakt, räumt die Meldung zum Ziehen weg, sonst läge eine über der anderen', async () => {
    const menue = await mitPlan();
    stelleUhr(beginn(menue, 'a1') + 5);
    await zeige(menue);
    expect(await screen.findByText(/^Zieh einen Schritt auf eine andere Uhrzeit/)).toBeInTheDocument();
    await tippe('Erledigt: Gemüse schneiden');
    expect(screen.getByText('„Gemüse schneiden“ ist erledigt.')).toBeInTheDocument();
    expect(screen.queryByText(/^Zieh einen Schritt auf eine andere Uhrzeit/)).not.toBeInTheDocument();
  });

  it('auf dem Tablet hochkant steht „Jetzt“ unter dem Tag, mit denselben Knöpfen', async () => {
    geraet(820, 1180, 5);
    const menue = await mitPlan();
    stelleUhr(beginn(menue, 'a1') + 5);
    await zeige(menue);
    expect(tagTitel()).toBe('Samstag – 9. Jan. 2027');
    expect(screen.getByRole('complementary')).toHaveClass('ablauf-jetzt--unten');
    expect(jetztBereich().getByRole('group', { name: 'Gemüse schneiden' })).toBeInTheDocument();
    ['Verkleinern', 'Vergrößern', 'Aufgabe hinzufügen', 'Alle Schritte', 'Erledigt: Gemüse schneiden'].forEach((name) => expect(knopf(name)).toBeInTheDocument());
    expect(screen.getByRole('radio', { name: 'Allein' })).toBeChecked();
    await tippe(block('Reh braten'));
    expect(jetztBereich().getByRole('heading', { name: 'Reh braten' })).toBeInTheDocument();
    await tippe('Zurück zu „Jetzt“');
    expect(jetztBereich().queryByRole('heading', { name: 'Reh braten' })).not.toBeInTheDocument();
  });

  describe('Handy', () => {
    const mehr = () => document.querySelector('.ablauf-blatt-mehr');
    beforeEach(() => geraet(390, 664, 5));

    it.each([['hochkant', 390, 664, 5], ['schmales Fenster am Rechner', 390, 664, 0]])('%s: der Tag groß, darunter ein Blatt mit dem, was jetzt dran ist', async (_wo, ...masse) => {
      geraet(...masse);
      const menue = await mitPlan();
      stelleUhr(beginn(menue, 'a1') + 5);
      await zeige(menue);
      expect(screen.getByText('Samstag – 9. Jan. 2027')).toBeInTheDocument();
      expect(screen.getByRole('group', { name: 'Tag wählen' })).toBeInTheDocument();
      const kurz = within(document.querySelector('.ablauf-blatt-kurz'));
      expect(kurz.getByText(uhr(beginn(menue, 'a1') + 5))).toBeInTheDocument();
      expect(kurz.getByRole('group', { name: 'Gemüse schneiden' })).toBeInTheDocument();
      await tippe('Erledigt: Gemüse schneiden');
      expect(saveMenuAblaufHaken).toHaveBeenCalledWith('m1', expect.stringContaining('a|a1|'), expect.anything());
    });

    it('zugeklappt ist der Rest nicht zu erreichen; der Griff klappt auf und zu, Escape klappt nur zu', async () => {
      const menue = await mitPlan({ hinweise: [{ art: 'vorarbeit_fertig', bis: 1100 }] });
      stelleUhr(beginn(menue, 'a1') + 5);
      await zeige(menue);
      expect(mehr()).toHaveAttribute('inert');
      expect(within(mehr()).getByRole('heading', { name: 'Danach' })).toBeInTheDocument();
      expect(knopf('Mehr zeigen')).toHaveAttribute('aria-expanded', 'false');
      await tippe('Mehr zeigen');
      expect(mehr()).not.toHaveAttribute('inert');
      expect(knopf('Weniger zeigen')).toHaveAttribute('aria-expanded', 'true');
      await tippe('Weniger zeigen');
      expect(mehr()).toHaveAttribute('inert');
      await tippe('Mehr zeigen');
      fireEvent.keyDown(document, { key: 'Escape' });
      expect(mehr()).toHaveAttribute('inert');
      expect(onClose).not.toHaveBeenCalled();

      await tippe('2 Hinweise');
      expect(screen.getByRole('heading', { name: 'Zu diesem Plan' })).toBeInTheDocument();
      await tippe(screen.getAllByRole('button', { name: 'Zurück zu „Jetzt“' })[0]);
      expect(screen.queryByRole('heading', { name: 'Zu diesem Plan' })).not.toBeInTheDocument();
    });

    it('ein angetippter Schritt steht im Blatt, das aufgeklappte macht ihm Platz', async () => {
      const menue = await mitPlan();
      await zeige(menue);
      await tippe('Mehr zeigen');
      await tippe(block('Reh braten'));
      const bereich = jetztBereich();
      expect(bereich.getByRole('heading', { name: 'Reh braten' })).toBeInTheDocument();
      expect(bereich.getByRole('button', { name: `Beginn ändern, jetzt ${uhr(beginn(menue, 'b2'))}` })).toBeInTheDocument();
      expect(mehr()).toBeNull();
      fireEvent.keyDown(document, { key: 'Escape' });
      expect(jetztBereich().queryByRole('heading', { name: 'Reh braten' })).not.toBeInTheDocument();
      expect(mehr()).toHaveAttribute('inert');
      expect(onClose).not.toHaveBeenCalled();
    });

    it('zu zweit steht zugeklappt nur, wer schon dran ist, der andere darunter; allein oder zu zweit wählt man im Blatt', async () => {
      const menue = await mitPlan({ personen: 2 });
      const [erster, zweiter] = ['a1', 'b1'].map((id) => beginn(menue, id)).sort((a, b) => a - b);
      expect(zweiter).toBeGreaterThan(erster + 1);
      stelleUhr(erster + 1);
      await zeige(menue);
      expect(document.querySelectorAll('.ablauf-blatt-kurz .ablauf-dran')).toHaveLength(1);
      expect(document.querySelectorAll('.ablauf-blatt-mehr .ablauf-dran')).toHaveLength(1);
      expect(within(mehr()).getByRole('radio', { name: 'Zu zweit' })).toBeChecked();
    });

    it('ein Knopf für den Maßstab, die Aufgabe als Symbol, Rückgängig erst, wenn es etwas gibt', async () => {
      await zeige(await mitPlan());
      expect(screen.queryByRole('button', { name: 'Rückgängig' })).not.toBeInTheDocument();
      expect(knopf('Aufgabe hinzufügen')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Vergrößern' })).not.toBeInTheDocument();
      const hoehe = () => block('Reh braten').style.height;
      const vorher = hoehe();
      await tippe('Maßstab ändern');
      expect(hoehe()).not.toBe(vorher);
      const el = block('Gemüse schneiden');
      zeiger(el, 'down', 6000);
      zeiger(el, 'move', 5800);
      await act(() => new Promise((fertig) => { setTimeout(fertig, 60); }));
      await act(async () => { zeiger(el, 'up', 5800); });
      await waitFor(() => expect(saveMenuAblauf).toHaveBeenCalled());
      expect(document.querySelector('.ablauf-tag-kopf')).toContainElement(screen.getAllByRole('button', { name: 'Rückgängig' })[0]);
    });

    it('der Pfeil im Kopf führt zu „Als Nächstes“', async () => {
      await zeige(await mitPlan());
      await tippe('Alle Schritte');
      expect(screen.getByRole('radio', { name: 'Als Nächstes' })).toBeChecked();
    });

    it('quer steht „Jetzt“ neben dem Tag', async () => {
      geraet(844, 390, 5);
      await zeige(await mitPlan());
      expect(screen.getByRole('complementary')).not.toHaveClass('ablauf-blatt');
      expect(knopf('Maßstab ändern')).toBeInTheDocument();
      expect(knopf('Alle Schritte')).toBeInTheDocument();
    });
  });

  it.each([
    ['en', { gruppe: 'Choose a day', woche: 'Week 1', tag: 'Friday – 8 Jan 2027', alle: 'All steps' }],
    ['fr', { gruppe: 'Choisir un jour', woche: 'Semaine 1', tag: 'vendredi – 8 janv. 2027', alle: 'Toutes les étapes' }],
  ])('auf %s', async (sprache, worte) => {
    await zeige(await mitVortag(), {}, { sprache });
    expect(screen.getByRole('group', { name: worte.gruppe })).toBeInTheDocument();
    expect(screen.getByText(worte.woche)).toBeInTheDocument();
    expect(tagTitel()).toBe(worte.tag);
    expect(knopf(worte.alle)).toBeInTheDocument();
  });
});
