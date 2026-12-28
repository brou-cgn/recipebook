/**
 * Die Dauer eines Schritts ändern: auf der Karte in „Als Nächstes“, im Fenster im Kalender, mit späterem Gang und „Fürs Rezept
 * merken“. Wie der Planer dabei rechnet, prüfen dauer.test.js und dauerZufall.test.js.
 */
import { createHash } from 'crypto';
import { useState } from 'react';
import { TextEncoder as NodeTextEncoder } from 'util';
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { renderWithProviders } from '../test-utils';
import MenueAblauf from './MenueAblauf';
import useMenueAblauf from '../hooks/useMenueAblauf';
import { ab } from '../utils/ablauf/__fixtures__/profil';
import { bauePlanEingabe, erstellePlan, gaengeDesMenues, menueAblaufHash, profilHash } from '../utils/ablauf/menuePlan';
import { planeAbend } from '../utils/ablauf/planeAbend';
import { merkeAblaufMinuten } from '../utils/ablaufprofil/callables';
import { ladeGeltendeProfile } from '../utils/ablaufprofil/laden';
import { saveMenuAblauf } from '../utils/menuFirestore';

jest.mock('../utils/ablaufprofil/laden', () => ({ ladeGeltendeProfile: jest.fn() }));
jest.mock('../utils/ablaufprofil/callables', () => ({ schaetzeAblaufprofile: jest.fn(), merkeAblaufMinuten: jest.fn() }));
jest.mock('../utils/menuFirestore', () => ({ saveMenuAblauf: jest.fn(), saveMenuAblaufHaken: jest.fn() }));

const rezept = (id, title) => ({ id, title, portionen: 4, ingredients: ['Salz'], steps: ['Kochen'] });
const recipes = [rezept('a', 'Suppe'), rezept('b', 'Reh')];
const abschnitte = {
  a: [ab('a1', 'Gemüse schneiden', 20, 'hand', [], 240), ab('a2', 'Suppe kochen', 30, 'herd', ['a1'], 60)],
  b: [ab('b1', 'Reh würzen', 10, 'hand', [], 60), ab('b2', 'Reh braten', 40, 'ofen200', ['b1'], 5), ab('b3', 'Reh anrichten', 5, 'hand', ['b2'], 0)],
};
const grundmenue = {
  id: 'm1', name: 'Wildmenü', authorId: 'u1', menuDate: '2027-01-09',
  sections: [{ name: 'Vorspeise', recipeIds: ['a'] }, { name: 'Hauptspeise', recipeIds: ['b'] }, { name: 'Dessert', recipeIds: [] }],
  gangZeiten: [{ sektionName: 'Vorspeise', beginn: 1170 }, { sektionName: 'Hauptspeise', beginn: 1230 }, { sektionName: 'Dessert', beginn: 1320 }],
};
let profile;

async function mitPlan(mehr = {}) {
  const menue = { ...grundmenue, ...mehr };
  const gaenge = gaengeDesMenues(menue, recipes);
  const eingabe = bauePlanEingabe({ gaenge, verlinkt: [], profile, personen: 1 });
  const ergebnis = planeAbend(eingabe);
  expect(ergebnis.ok).toBe(true);
  const ablauf = erstellePlan({
    ergebnis, eingabe, profile, gaenge, inputHash: await menueAblaufHash(menue, recipes), profilStand: await profilHash(['a', 'b'], profile),
  });
  return { ...menue, ablauf };
}

const onClose = jest.fn();
let aktuell; // das Menü, wie die Detailansicht es gerade hält
/** Wie in MenuDetail: Rückt ein Gang, gilt seine Uhrzeit sofort. */
function Ansicht({ start, darfPlanen = true, darfMerken }) {
  const [menue, setMenue] = useState(start);
  aktuell = menue;
  const [uebernimm] = useState(() => (gangZeiten) => setMenue((bisher) => ({ ...bisher, gangZeiten })));
  const ablauf = useMenueAblauf({ menu: menue, recipes, darfPlanen, offenAnsicht: true, onGangZeiten: uebernimm });
  return <MenueAblauf menu={menue} recipes={recipes} ablauf={ablauf} ablaufHaken={menue.ablaufHaken} darfPlanen={darfPlanen} darfMerken={darfMerken} schmal={false} onZeiten={() => {}} onClose={onClose} />;
}
const zeige = async (menue, props, optionen) => {
  await act(async () => { renderWithProviders(<Ansicht start={menue} {...props} />, optionen); });
  await act(async () => {});
};

const knopf = (name, wo = screen) => wo.getByRole('button', { name });
const tippe = async (el) => {
  await act(async () => { fireEvent.click(el); });
  await act(async () => {});
};
const pille = (name) => knopf(new RegExp(`^${name}: .*Dauer ändern$`));
const feld = () => within(screen.getAllByRole('dialog').at(-1)).getByRole('textbox', { name: 'Dauer' });
const trageEin = (wert) => act(async () => { fireEvent.change(feld(), { target: { value: wert } }); });
const meldung = () => screen.queryByRole('status')?.textContent ?? null;
const gespeichert = () => saveMenuAblauf.mock.calls.at(-1);
const zeile = ({ zeilen }, id) => zeilen.find((z) => z.art === 'abschnitt' && z.abschnitt === id);
const dauerVon = (plan, id) => zeile(plan, id).bis - zeile(plan, id).von;
/** Stellt die Uhr auf eine Minute des Essenstags */
const stelleUhr = (minuten) => jest.setSystemTime(new Date(2027, 0, 9, 0, minuten));
const A1 = { gang: 'g1', gericht: 'a', abschnitt: 'a1' };
const B3 = { gang: 'g2', gericht: 'b', abschnitt: 'b3' };

describe('Dauer im Ablauf ändern', () => {
  const cryptoVorher = global.crypto;
  beforeAll(() => { global.TextEncoder = global.TextEncoder || NodeTextEncoder; });
  beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate', 'queueMicrotask', 'nextTick', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame'] });
    jest.setSystemTime(new Date(2026, 11, 22, 10, 0));
    global.crypto = { subtle: { digest: async (_art, daten) => Uint8Array.from(createHash('sha256').update(Buffer.from(daten)).digest()).buffer } };
    saveMenuAblauf.mockResolvedValue();
    profile = new Map(Object.entries(abschnitte).map(([id, liste]) => [id, { teil: 'ki', abschnitte: liste }]));
    ladeGeltendeProfile.mockImplementation(async () => profile);
  });
  afterEach(() => {
    jest.useRealTimers();
    global.crypto = cryptoVorher;
  });

  describe('auf der Karte', () => {
    it('zwei Tipps genügen; Rückgängig stellt alles wieder her', async () => {
      const menue = await mitPlan();
      await zeige(menue);
      expect(pille('Gemüse schneiden')).toHaveAttribute('aria-expanded', 'false');
      await tippe(pille('Gemüse schneiden'));
      await tippe(knopf('10 Minuten länger'));
      const [id, plan, gangZeiten] = gespeichert();
      expect([id, plan.dauern, gangZeiten]).toEqual(['m1', [{ ...A1, minuten: 30 }], undefined]);
      expect(dauerVon(plan, 'a1')).toBe(30);
      expect(meldung()).toMatch(/^„Gemüse schneiden“ dauert 30 Minuten\. .*Rückgängig$/);
      expect(knopf(/Dauer ändern$/)).toHaveAttribute('aria-expanded', 'false');
      expect(screen.getByText('Eigene Dauer: 30 Min. für „Gemüse schneiden“.', { normalizer: (text) => text.replace(/\u00a0/g, ' ') })).toBeInTheDocument();
      await tippe(knopf('Rückgängig'));
      expect(gespeichert()[1]).toMatchObject({ dauern: [], zeilen: menue.ablauf.zeilen });
      expect(meldung()).toBeNull();
    });

    it('kürzer als fünf Minuten geht nur über „Andere“', async () => {
      stelleUhr(1000);
      await zeige(await mitPlan());
      await tippe(pille('Gemüse schneiden'));
      await tippe(knopf('Andere'));
      expect(screen.getByRole('dialog', { name: 'Gemüse schneiden' })).toHaveTextContent('Berechnet für 4 Portionen.');
      await trageEin('');
      expect(knopf('Übernehmen')).toBeDisabled();
      await trageEin('0a3');
      expect(feld()).toHaveValue('3');
      await tippe(knopf('Übernehmen'));
      expect(gespeichert()[1].dauern).toEqual([{ ...A1, minuten: 3 }]);
    });

    it('„Zurück auf berechnet“ nimmt die eigene Dauer weg', async () => {
      const menue = await mitPlan();
      await zeige(menue);
      await tippe(pille('Gemüse schneiden'));
      await tippe(knopf('5 Minuten länger'));
      await tippe(pille('Gemüse schneiden'));
      await tippe(knopf('Andere'));
      expect(feld()).toHaveValue('25');
      expect(screen.getByRole('dialog', { name: 'Gemüse schneiden' })).toHaveTextContent('Berechnet waren 20 Minuten.');
      await tippe(knopf('Zurück auf berechnet'));
      await tippe(knopf('Übernehmen'));
      expect(gespeichert()[1].dauern).toEqual([]);
      expect(dauerVon(gespeichert()[1], 'a1')).toBe(20);
    });

    it('neu gerechnet, etwa für zwei, bleibt sie', async () => {
      await zeige(await mitPlan());
      await tippe(pille('Gemüse schneiden'));
      await tippe(knopf('10 Minuten länger'));
      saveMenuAblauf.mockClear();
      await tippe(screen.getByRole('radio', { name: 'Zu zweit' }));
      await act(async () => { await new Promise((fertig) => { setTimeout(fertig, 20); }); });
      expect(gespeichert()[1].dauern).toEqual([{ ...A1, minuten: 30 }]);
      expect(dauerVon(gespeichert()[1], 'a1')).toBeGreaterThanOrEqual(30);
    });

    it('wer nicht planen darf, sieht nur, bis wann der Schritt dauert', async () => {
      await zeige(await mitPlan(), { darfPlanen: false });
      expect(screen.queryByRole('button', { name: /Dauer ändern$/ })).not.toBeInTheDocument();
      expect(screen.getAllByText(/^bis \d\d:\d\d Uhr$/).length).toBeGreaterThan(0);
    });

    it('auf Englisch ist alles englisch', async () => {
      await zeige(await mitPlan(), {}, { sprache: 'en' });
      await tippe(knopf(/change duration$/));
      await tippe(knopf('5 minutes longer'));
      expect(meldung()).toMatch(/^“Gemüse schneiden” takes 25 minutes\. .*Undo$/);
    });
  });

  describe('am Abend selbst', () => {
    const erledigt = (...namen) => Object.fromEntries(namen.map((x) => [x, { am: 1, fuer: '2027-01-09' }]));
    const allesVorher = erledigt('a|a1|arbeit|Gemüse schneiden', 'a|a2|laeuft|Suppe kochen', 'a|a2|ende|Suppe kochen', 'b|b1|arbeit|Reh würzen', 'b|b2|laeuft|Reh braten', 'b|b2|ende|Reh braten');

    it('wird es zu knapp, bietet er den Gang später an, und die Uhrzeit am Menü geht mit', async () => {
      const menue = await mitPlan({ ablaufHaken: allesVorher });
      stelleUhr(zeile(menue.ablauf, 'b3').von + 1);
      await zeige(menue);
      await tippe(pille('Reh anrichten'));
      expect(knopf('5 Minuten kürzer')).toBeDisabled(); // so lange dauert er gar nicht
      await tippe(knopf('5 Minuten länger'));
      const frage = screen.getByRole('dialog', { name: 'Zu knapp für 20:30 Uhr' });
      expect(frage).toHaveTextContent('Dauert „Reh anrichten“ 10 Minuten, geht es mit „Hauptspeise“ um 20:30 Uhr nicht mehr auf.');
      expect(saveMenuAblauf).not.toHaveBeenCalled();
      await tippe(knopf('Um 20:35 Uhr servieren'));
      const [, plan, gangZeiten] = gespeichert();
      expect(plan.dauern).toEqual([{ ...B3, minuten: 10 }]);
      expect(plan.gaenge.map(({ beginn }) => beginn)).toEqual([1170, 1235]);
      expect(gangZeiten).toEqual([grundmenue.gangZeiten[0], { sektionName: 'Hauptspeise', beginn: 1235 }, grundmenue.gangZeiten[2]]);
      expect(aktuell.gangZeiten).toEqual(gangZeiten);
      expect(plan.inputHash).toBe(await menueAblaufHash(aktuell, recipes));
      expect(meldung()).toMatch(/^„Reh anrichten“ dauert 10 Minuten\. Hauptspeise jetzt um 20:35 Uhr\./);
      expect(screen.queryByText(/veraltet|nicht mehr zum Menü/)).not.toBeInTheDocument();
      await tippe(knopf('Rückgängig'));
      expect(gespeichert()[2]).toEqual(grundmenue.gangZeiten);
      expect(gespeichert()[1].inputHash).toBe(menue.ablauf.inputHash);
    });

    it('„Dauer doch nicht ändern“ und Escape lassen alles, wie es ist, und der Ablauf bleibt offen', async () => {
      const menue = await mitPlan({ ablaufHaken: allesVorher });
      stelleUhr(zeile(menue.ablauf, 'b3').von + 1);
      await zeige(menue);
      await tippe(pille('Reh anrichten'));
      await tippe(knopf('5 Minuten länger'));
      await act(async () => { fireEvent.keyDown(document, { key: 'Escape' }); });
      expect(onClose).not.toHaveBeenCalled();
      expect(saveMenuAblauf).not.toHaveBeenCalled();
    });

    it('ist er laut Plan schon vorbei, dauert er ab jetzt länger', async () => {
      const menue = await mitPlan({ ablaufHaken: allesVorher });
      const { von, bis } = zeile(menue.ablauf, 'b3');
      stelleUhr(bis + 1);
      await zeige(menue);
      expect(pille('Reh anrichten')).toHaveTextContent('Dauert noch');
      await tippe(pille('Reh anrichten'));
      await tippe(knopf('5 Minuten länger'));
      await tippe(knopf(/^Um 20:\d\d Uhr servieren$/));
      expect(gespeichert()[1].dauern).toEqual([{ ...B3, minuten: bis + 1 - von + 5 }]);
      expect(zeile(gespeichert()[1], 'b3')).toMatchObject({ von, bis: bis + 6 });
    });

    /** Zwei Minuten nachdem die Suppe auf dem Herd sein sollte, ist das Gemüse noch nicht geschnitten; gesagt im Kalender */
    const schneideNoch = async (haken) => {
      const menue = await mitPlan({ ablaufHaken: haken });
      const jetzt = zeile(menue.ablauf, 'a2').von + 2;
      stelleUhr(jetzt);
      await zeige(menue);
      await tippe(screen.getByRole('radio', { name: 'Kalender' }));
      await tippe(knopf(/^Gemüse schneiden, \d\d:\d\d bis/));
      const vergangen = jetzt - zeile(menue.ablauf, 'a1').von;
      expect(feld()).toHaveValue(String(vergangen));
      await trageEin(String(vergangen + 5));
      await tippe(knopf('Übernehmen'));
      return jetzt;
    };

    it('was darauf wartet, kommt danach, auch wenn es laut Uhr schon dran war', async () => {
      const jetzt = await schneideNoch();
      expect(screen.getByRole('dialog', { name: 'Zu knapp für 19:30 Uhr' })).toHaveTextContent('Vorspeise 10 Minuten späterHauptspeise rückt mit auf 20:40 Uhr.');
      await tippe(knopf('Um 19:40 Uhr servieren'));
      const [, plan] = gespeichert();
      expect(zeile(plan, 'a1').bis).toBe(jetzt + 5);
      expect(zeile(plan, 'a2').von).toBeGreaterThanOrEqual(jetzt + 5);
      expect(plan.gaenge.map(({ beginn }) => beginn)).toEqual([1180, 1240]);
    });

    it('was abgehakt ist, bleibt dabei stehen', async () => {
      await schneideNoch(erledigt('a|a2|laeuft|Suppe kochen'));
      // Die Suppe kocht schon: Dann kann das Schneiden nicht mehr davor fertig werden
      expect(screen.getByRole('dialog', { name: 'So geht es nicht auf' })).toHaveTextContent('Der Ablauf bleibt, wie er ist.');
      await tippe(knopf('Verstanden'));
      expect(saveMenuAblauf).not.toHaveBeenCalled();
    });

    it('das Fenster sagt, seit wann er läuft, und lässt kein Ende vor jetzt zu', async () => {
      const menue = await mitPlan();
      stelleUhr(zeile(menue.ablauf, 'a1').von + 7);
      await zeige(menue);
      await tippe(pille('Gemüse schneiden'));
      await tippe(knopf('Andere'));
      expect(screen.getByRole('dialog', { name: 'Gemüse schneiden' })).toHaveTextContent('Läuft seit 7 Minuten. Der Beginn bleibt stehen, das Ende kannst du noch ändern.');
      await trageEin('7');
      expect(knopf('Übernehmen')).toBeDisabled();
      await trageEin('8');
      expect(knopf('Übernehmen')).toBeEnabled();
    });
  });

  describe('Fürs Rezept merken', () => {
    const merken = () => screen.queryByRole('checkbox', { name: /^Fürs Rezept merken/ });
    const oeffneFenster = async (props) => {
      await zeige(await mitPlan({ portionCounts: { a: 8 } }), props);
      await tippe(pille('Gemüse schneiden'));
      await tippe(knopf('Andere'));
      await trageEin('42');
    };

    it('nur für Autor und Admin', async () => {
      await oeffneFenster({ darfMerken: () => false });
      expect(merken()).not.toBeInTheDocument();
    });

    it('rechnet auf die Grundportionen zurück, und der Plan gilt weiter', async () => {
      merkeAblaufMinuten.mockImplementation(async ({ minuten }) => {
        const neu = { teil: 'ki', abschnitte: abschnitte.a.map((x) => ({ ...x, minuten: minuten[x.id] ?? x.minuten })) };
        profile = new Map(profile).set('a', neu);
        return { profil: neu };
      });
      await oeffneFenster({ darfMerken: (id) => id === 'a' });
      const haken = merken();
      expect(haken).not.toBeChecked();
      expect(haken).toHaveAccessibleName('Fürs Rezept merken: 26 Minuten für 4 Portionen');
      await tippe(haken);
      await tippe(knopf('Übernehmen'));
      expect(merkeAblaufMinuten).toHaveBeenCalledWith({ recipeId: 'a', inputHash: expect.any(String), minuten: { a1: 26 } });
      expect(meldung()).toBe('Fürs Rezept gemerkt: „Gemüse schneiden“, 26 Minuten für 4 Portionen.Verstanden');
      // Aus dem Rezept kommen jetzt dieselben 42 Minuten: Eine eigene Dauer ist es nicht mehr
      expect(gespeichert()[1]).toMatchObject({ dauern: [], profilHash: await profilHash(['a', 'b'], profile) });
      expect(dauerVon(gespeichert()[1], 'a1')).toBe(42);
    });

    it('hat inzwischen jemand anders den Ablauf des Rezepts geändert, meldet die Ansicht den Plan als veraltet', async () => {
      merkeAblaufMinuten.mockImplementation(async ({ minuten }) => {
        const neu = { teil: 'ki', abschnitte: abschnitte.a.map((x) => ({ ...x, minuten: minuten[x.id] ?? x.minuten + 15 })) };
        profile = new Map(profile).set('a', neu);
        return { profil: neu };
      });
      await oeffneFenster();
      await tippe(knopf('Übernehmen'));
      // Neu geöffnet steht die eigene Dauer schon im Plan: Jetzt ändert sich nur noch das Rezept
      cleanup();
      await zeige({ ...aktuell, ablauf: gespeichert()[1] }, { darfMerken: () => true });
      const veraltet = { name: 'Der Ablauf ist nicht mehr aktuell' };
      expect(screen.queryByRole('heading', veraltet)).not.toBeInTheDocument();
      await tippe(pille('Gemüse schneiden'));
      await tippe(knopf('Andere'));
      await tippe(merken());
      await tippe(knopf('Übernehmen'));
      expect(merkeAblaufMinuten).toHaveBeenCalledTimes(1);
      expect(await screen.findByRole('heading', veraltet)).toBeInTheDocument();
    });

    it('klappt das nicht, bleibt die neue Dauer im Plan, und die Meldung sagt warum', async () => {
      jest.spyOn(console, 'error').mockImplementation(() => {});
      merkeAblaufMinuten.mockRejectedValue(Object.assign(new Error('x'), { code: 'functions/permission-denied' }));
      await oeffneFenster({ darfMerken: () => true });
      await tippe(merken());
      await tippe(knopf('Übernehmen'));
      expect(gespeichert()[1].dauern).toEqual([{ ...A1, minuten: 42 }]);
      expect(meldung()).toMatch(/^Im Ablauf gilt die neue Dauer\. Fürs Rezept ließ sie sich nicht merken: /);
    });
  });

  describe('im Kalender', () => {
    const oeffneSchritt = async (name) => {
      await tippe(screen.getByRole('radio', { name: 'Kalender' }));
      await tippe(knopf(new RegExp(`^${name}, \\d\\d:\\d\\d bis`)));
    };

    it('Dauer und Beginn in einem Fenster', async () => {
      await zeige(await mitPlan());
      await oeffneSchritt('Gemüse schneiden');
      await trageEin('35');
      await act(async () => { fireEvent.change(screen.getByLabelText('Beginn'), { target: { value: '17:00' } }); });
      await tippe(knopf('Übernehmen'));
      const [, plan] = gespeichert();
      expect(plan).toMatchObject({ dauern: [{ ...A1, minuten: 35 }], fest: [{ ...A1, von: 1020 }] });
      expect(zeile(plan, 'a1')).toMatchObject({ von: 1020, bis: 1055 });
    });

    it('auch nach mehr als acht Stunden macht +5 fünf Minuten mehr daraus', async () => {
      await zeige(await mitPlan());
      await oeffneSchritt('Gemüse schneiden');
      await trageEin('720');
      await tippe(knopf('5 Minuten länger'));
      expect(feld()).toHaveValue('725');
      await trageEin('99999');
      expect(feld()).toHaveValue('1440');
    });

    it('kürzer im Ofen als im Rezept geht nur mit Hinweis, länger ohne', async () => {
      await zeige(await mitPlan());
      await oeffneSchritt('Reh braten');
      await trageEin('45');
      expect(screen.queryByText(/noch nicht durch/)).not.toBeInTheDocument();
      await trageEin('30');
      expect(screen.getByText('Im Rezept: 40 Minuten. Kürzer gegart ist es vielleicht noch nicht durch.')).toBeInTheDocument();
      await tippe(knopf('Übernehmen'));
      expect(meldung()).toContain('Kürzer gegart ist es vielleicht noch nicht durch.');
      expect(gespeichert()[1].dauern).toEqual([{ gang: 'g2', gericht: 'b', abschnitt: 'b2', minuten: 30 }]);
    });

    it('an einem laufenden Schritt ändert sich nur noch die Dauer, an einem vergangenen nichts', async () => {
      const menue = await mitPlan();
      stelleUhr(zeile(menue.ablauf, 'b3').von + 2);
      await zeige(menue);
      await oeffneSchritt('Reh anrichten');
      expect(feld()).toHaveValue('5');
      expect(screen.queryByLabelText('Beginn')).not.toBeInTheDocument();
      await act(async () => { fireEvent.keyDown(document, { key: 'Escape' }); });
      await act(async () => { await new Promise((fertig) => { setTimeout(fertig, 400); }); });
      await tippe(knopf(/^Gemüse schneiden, \d\d:\d\d bis/));
      expect(screen.getByText('Das ist laut Plan schon vorbei und bleibt stehen.')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Übernehmen' })).not.toBeInTheDocument();
    });
  });
});
