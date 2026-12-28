/**
 * Kalender im Ablauf: ziehen, Fenster zu einem Schritt und einer eigenen Aufgabe, rückgängig. Ohne Layout (jsdom) zählt
 * hier, was gerechnet und gespeichert wird; wie es aussieht und sich anfühlt, prüft scripts/screenshots im Browser.
 */
import { createHash } from 'crypto';
import { TextEncoder as NodeTextEncoder } from 'util';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '../test-utils';
import MenueAblauf from './MenueAblauf';
import useMenueAblauf, { ERNEUT_MS } from '../hooks/useMenueAblauf';
import { HALTEN_MS } from '../hooks/useKalenderZiehen';
import { ab } from '../utils/ablauf/__fixtures__/profil';
import { ereignisseFuerPlaner } from '../utils/ablauf/eigenes';
import { bauePlanEingabe, erstellePlan, gaengeDesMenues, menueAblaufHash, profilHash } from '../utils/ablauf/menuePlan';
import { planeAbend } from '../utils/ablauf/planeAbend';
import { pruefePlan } from '../utils/ablauf/pruefer';
import { fuerKalender, fuerPlaner } from '../utils/ablauf/vortag';
import { ladeGeltendeProfile } from '../utils/ablaufprofil/laden';
import { saveMenuAblauf } from '../utils/menuFirestore';

jest.mock('../utils/ablaufprofil/laden', () => ({ ladeGeltendeProfile: jest.fn() }));
jest.mock('../utils/ablaufprofil/callables', () => ({ schaetzeAblaufprofile: jest.fn() }));
jest.mock('../utils/recipeFirestore', () => ({ saveRecipeMiseZeile: jest.fn() }));
jest.mock('../utils/menuFirestore', () => ({ saveMenuAblauf: jest.fn() }));

/**
 * Hält Rechnungen an, bis der Test sie weiterlässt: Änderungen im Kalender (`kalender`) und neues Planen (`planen`). Wie beim
 * Worker bleibt nach `schliesse` jede Antwort aus.
 */
const mockBremse = { kalender: null, planen: null };
jest.mock('../utils/ablauf/rechner', () => {
  const echt = jest.requireActual('../utils/ablauf/rechner');
  const oeffneRechner = () => {
    const rechner = echt.oeffneRechner();
    let zu = false;
    const frage = async (art, daten) => {
      const antwort = await rechner.frage(art, daten);
      if (!['spielraum', 'zeiten'].includes(art)) await mockBremse.kalender;
      return zu ? new Promise(() => {}) : antwort;
    };
    return { frage, schliesse: () => { zu = true; rechner.schliesse(); } };
  };
  const rechneAblauf = async (...daten) => {
    const antwort = await echt.rechneAblauf(...daten);
    await mockBremse.planen;
    return antwort;
  };
  return { oeffneRechner, rechneAblauf };
});

const PRO_MINUTE = 4.2; // Maßstab beim Öffnen
const rezept = (id, title) => ({ id, title, portionen: 4, ingredients: ['Salz'], steps: ['Kochen'] });
const recipes = [rezept('a', 'Suppe'), rezept('b', 'Reh')];
const abschnitte = {
  a: [ab('a1', 'Gemüse schneiden', 20, 'hand', [], 240), ab('a2', 'Suppe kochen', 30, 'herd', ['a1'], 60)],
  b: [ab('b1', 'Reh würzen', 10, 'hand', [], 60), ab('b2', 'Reh braten', 40, 'ofen200', ['b1'], 5)],
};
const profileMit = (stufen = {}) => new Map(Object.entries(abschnitte).map(([id, liste]) => (
  [id, { teil: 'ki', abschnitte: liste.map((x) => ({ ...x, ...(stufen[x.id] ? { stufe: stufen[x.id] } : {}) })) }])));
let profile;
const menu = {
  id: 'm1', name: 'Wildmenü', authorId: 'u1', menuDate: '2027-01-09',
  sections: [{ name: 'Vorspeise', recipeIds: ['a'] }, { name: 'Hauptspeise', recipeIds: ['b'] }],
  gangZeiten: [{ sektionName: 'Vorspeise', beginn: 1170 }, { sektionName: 'Hauptspeise', beginn: 1230 }],
};
const tisch = { id: 'x1', name: 'Tisch decken', minuten: 20, personen: 1, von: null, bis: 1140, unterbrechbar: true };
const telefon = { id: 'x2', name: 'Telefonat', minuten: 30, personen: 1, von: 960, bis: null, unterbrechbar: false };

const eingabeVon = (personen) => bauePlanEingabe({ gaenge: gaengeDesMenues(menu, recipes), verlinkt: [], profile, personen });
/** Menü mit einem fertigen Plan, wie ihn die App speichert */
async function mitPlan({ personen = 1, fest = [], ereignisse = [], ...mehr } = {}) {
  const eingabe = { ...eingabeVon(personen), fest, ereignisse: ereignisseFuerPlaner(ereignisse, personen) };
  const ergebnis = planeAbend(eingabe);
  expect(ergebnis.ok).toBe(true);
  const plan = erstellePlan({
    ergebnis, eingabe, profile, gaenge: gaengeDesMenues(menu, recipes), eigenes: { ereignisse },
    inputHash: await menueAblaufHash(menu, recipes), profilStand: await profilHash(['a', 'b'], profile),
  });
  return { ...menu, ablauf: { ...plan, ...mehr } };
}

/** Wie Web Crypto, aber ohne eigenen Thread: Nach jedem act ist der Vergleich mit dem Menü fertig. */
const subtle = { digest: async (_art, daten) => Uint8Array.from(createHash('sha256').update(Buffer.from(daten)).digest()).buffer };

const onClose = jest.fn();
function Ansicht({ menue, darfPlanen = true, offen = true }) {
  const ablauf = useMenueAblauf({ menu: menue, recipes, darfPlanen, offenAnsicht: offen });
  return offen && <MenueAblauf menu={menue} recipes={recipes} ablauf={ablauf} darfPlanen={darfPlanen} schmal={false} onZeiten={() => {}} onClose={onClose} />;
}
const zeige = async (menue, props, optionen) => {
  let ergebnis;
  await act(async () => { ergebnis = renderWithProviders(<Ansicht menue={menue} {...props} />, optionen); });
  const naechster = (neu, mehr) => act(async () => { ergebnis.rerender(<Ansicht menue={neu} {...props} {...mehr} />); });
  await act(async () => { fireEvent.click(screen.getByRole('radio', { name: /Kalender|Calendar/ })); });
  await act(async () => {});
  return naechster;
};

const knopf = (name, wo = screen) => wo.getByRole('button', { name });
const tippe = (el) => act(async () => { fireEvent.click(el); });
const dialog = (name) => screen.getByRole('dialog', { name });
const block = (name) => screen.getByRole('button', { name: new RegExp(`^${name}, \\d\\d:\\d\\d bis`) });
const uhrVon = (minuten) => `${String(Math.floor(minuten / 60)).padStart(2, '0')}:${String(minuten % 60).padStart(2, '0')}`;
const meldung = () => screen.queryByRole('status')?.textContent ?? null;
const zeile = (plan, id) => plan.zeilen.find((z) => ['abschnitt', 'ereignis'].includes(z.art) && (z.abschnitt === id || z.ereignis === id));
const starts = (plan) => Object.fromEntries(['a1', 'a2', 'b1', 'b2'].map((id) => [id, zeile(plan, id).von]));
const vonHand = ({ art, abschnitt }) => art === 'ereignis' || (art === 'abschnitt' && ['a1', 'b1'].includes(abschnitt));
/** Der zuletzt gespeicherte Plan; jeder muss vor dem Prüfer bestehen. `fuer`: ergänzt die Eingabe, siehe vortag.js */
const gespeichert = (fuer = (eingabe) => eingabe) => {
  const [id, plan] = saveMenuAblauf.mock.calls[saveMenuAblauf.mock.calls.length - 1];
  expect(id).toBe('m1');
  const dabei = plan.ereignisse.filter((x) => zeile(plan, x.id));
  const eingabe = fuer({ ...eingabeVon(plan.personen), fest: plan.fest, dauern: plan.dauern, ereignisse: ereignisseFuerPlaner(dabei, plan.personen) });
  const zeilen = plan.zeilen.map((z) => (z.zwischendurch ? { ...z, unterbricht: plan.zeilen.find((x) => vonHand(x) && x.von <= z.von && z.von < x.bis) } : z));
  expect(pruefePlan({ ...eingabe, zeilen, hinweise: plan.hinweise }).filter(({ art }) => art !== 'unterbricht')).toEqual([]);
  return plan;
};

const zeiger = (el, art, x, y, pointerType, { pointerId = 7, isPrimary = pointerId === 7 } = {}) => {
  const event = new MouseEvent(`pointer${art}`, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0 });
  Object.defineProperties(event, { pointerId: { value: pointerId }, pointerType: { value: pointerType }, isPrimary: { value: isPrimary } });
  fireEvent(el, event);
};
/** Was ab jetzt gerechnet wird, wartet auf den Aufruf der zurückgegebenen Funktion. */
const bremse = (was = 'kalender') => {
  let weiter;
  mockBremse[was] = new Promise((los) => { weiter = los; });
  return () => act(async () => { weiter(); });
};
const warte = (ms) => act(() => new Promise((fertig) => { setTimeout(fertig, ms); }));
const X = 100;
const Y = 6000; // weit weg vom Rand, an dem der Kalender mitblättert
async function hebe(el, minuten, { x = 0, pointerType = 'mouse' } = {}) {
  zeiger(el, 'down', X, Y, pointerType);
  if (pointerType !== 'mouse') await warte(HALTEN_MS + 30);
  zeiger(el, 'move', X + x, Y + minuten * PRO_MINUTE, pointerType);
  await warte(60); // der Spielraum ist da, und der Block hängt am Zeiger
}
async function ziehe(el, minuten, mehr = {}) {
  await hebe(el, minuten, mehr);
  await act(async () => {
    zeiger(el, 'up', X + (mehr.x ?? 0), Y + minuten * PRO_MINUTE, mehr.pointerType ?? 'mouse');
    fireEvent.click(el, { detail: 1 }); // kommt im Browser nach jedem Ziehen
  });
}
const setze = (feld, wert) => act(async () => { fireEvent.change(feld, { target: { value: wert } }); });

describe('Ablauf als Kalender', () => {
  const cryptoVorher = global.crypto;
  beforeAll(() => { global.TextEncoder = global.TextEncoder || NodeTextEncoder; });
  beforeEach(() => {
    // Nur das Datum steht still, Timer laufen weiter
    jest.useFakeTimers({ doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate', 'queueMicrotask', 'nextTick', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame'] });
    jest.setSystemTime(new Date(2026, 11, 22, 10, 0));
    global.crypto = { subtle };
    saveMenuAblauf.mockResolvedValue();
    profile = profileMit();
    ladeGeltendeProfile.mockResolvedValue(profile);
  });
  afterEach(() => {
    jest.useRealTimers();
    global.crypto = cryptoVorher;
    Object.assign(mockBremse, { kalender: null, planen: null });
  });

  it('zeigt jeden Schritt mit Uhrzeit und Gericht, die Gänge und was allein läuft', async () => {
    const menue = await mitPlan();
    await zeige(menue);
    const { a1, b2 } = starts(menue.ablauf);
    expect(knopf(`Gemüse schneiden, ${uhrVon(a1)} bis ${uhrVon(a1 + 20)} Uhr, Suppe`)).toBeInTheDocument();
    expect(block('Reh braten')).toHaveTextContent(`${uhrVon(b2)} Ofen`);
    ['Zu tun', 'Läuft allein', 'Vorspeise'].forEach((text) => expect(screen.getAllByText(text).length).toBeGreaterThan(0));
    expect(screen.queryByText('Person 1')).not.toBeInTheDocument();
    expect(meldung()).toContain('Zieh einen Schritt auf eine andere Uhrzeit, am unteren Rand länger oder kürzer.');
    expect(saveMenuAblauf).not.toHaveBeenCalled();
  });

  describe('Ziehen', () => {
    it('mit der Maus: Der Planer rechnet nach, die Uhrzeit bleibt fest, der Rest steht still', async () => {
      const menue = await mitPlan();
      await zeige(menue);
      const vorher = starts(menue.ablauf);
      await ziehe(block('Gemüse schneiden'), 1080 - vorher.a1);
      const plan = gespeichert();
      expect(plan).toMatchObject({ version: 12, rechenTage: menue.ablauf.rechenTage, fest: [{ gang: 'g1', gericht: 'a', abschnitt: 'a1', von: 1080 }] });
      expect(starts(plan)).toEqual({ ...vorher, a1: 1080 });
      expect(meldung()).toBe('„Gemüse schneiden“ beginnt um 18:00 Uhr. Sonst bleibt alles, wie es war.Rückgängig');
      expect(block('Gemüse schneiden')).toHaveAccessibleName(/von dir festgelegt$/);
      expect(screen.queryByRole('dialog', { name: 'Gemüse schneiden' })).not.toBeInTheDocument();
    });

    it('Rückgängig stellt alles wieder her, auch mehrmals', async () => {
      const menue = await mitPlan();
      await zeige(menue);
      expect(knopf('Rückgängig')).toBeDisabled();
      await ziehe(block('Gemüse schneiden'), 1080 - starts(menue.ablauf).a1);
      const einmal = gespeichert();
      await ziehe(block('Gemüse schneiden'), -30);
      expect(starts(gespeichert()).a1).toBe(1050);
      await tippe(within(screen.getByRole('status')).getByRole('button', { name: 'Rückgängig' }));
      expect(gespeichert()).toEqual({ ...einmal, berechnetAm: expect.any(Number) });
      await tippe(knopf('Rückgängig'));
      expect(gespeichert()).toMatchObject({ zeilen: menue.ablauf.zeilen, fest: [], ereignisse: [] });
      expect(gespeichert().berechnetAm).toBeGreaterThan(einmal.berechnetAm);
      expect(knopf('Rückgängig')).toBeDisabled();
    });

    it('nur bis zur Grenze: Der Kalender zeigt sie, und dort hält der Schritt an', async () => {
      const menue = await mitPlan();
      await zeige(menue);
      const el = block('Suppe kochen');
      await hebe(el, 60);
      const grenze = screen.getByText(/^Spätestens \d\d:\d\d Uhr\. Sonst ist der Gang nicht rechtzeitig fertig\.$/);
      const spaetestens = grenze.textContent.slice('Spätestens '.length, 'Spätestens '.length + 5);
      await act(async () => { zeiger(el, 'up', X, Y + 60 * PRO_MINUTE, 'mouse'); });
      expect(uhrVon(starts(gespeichert()).a2)).toBe(spaetestens);
    });

    it('geht es nicht, sagt er warum und bietet die nächste Uhrzeit an, die passt', async () => {
      const menue = await mitPlan({ ereignisse: [telefon] });
      await zeige(menue);
      const { a1 } = starts(menue.ablauf);
      await ziehe(block('Gemüse schneiden'), telefon.von + 5 - a1);
      expect(meldung()).toMatch(/^„Gemüse schneiden“ geht um 16:05 Uhr nicht\. Da ist schon „Telefonat“ dran\.\d\d:\d\d Uhr nehmen$/);
      expect(saveMenuAblauf).not.toHaveBeenCalled();
      const statt = within(screen.getByRole('status')).getByRole('button');
      await tippe(statt);
      expect(statt.textContent).toBe(`${uhrVon(starts(gespeichert()).a1)} Uhr nehmen`);
    });

    it('mit dem Finger erst nach kurzem Halten; ein Wischen bleibt ein Wischen', async () => {
      const menue = await mitPlan();
      await zeige(menue);
      const el = block('Gemüse schneiden');
      zeiger(el, 'down', X, Y, 'touch');
      zeiger(el, 'move', X, Y - 80, 'touch');
      await warte(HALTEN_MS + 30);
      zeiger(el, 'up', X, Y - 80, 'touch');
      expect(saveMenuAblauf).not.toHaveBeenCalled();
      await ziehe(el, 1080 - starts(menue.ablauf).a1, { pointerType: 'touch' });
      expect(starts(gespeichert()).a1).toBe(1080);
    });

    it('ein zweiter Finger oder der Handballen legt den Schritt nicht ab', async () => {
      const menue = await mitPlan();
      await zeige(menue);
      const el = block('Gemüse schneiden');
      const weit = 1080 - starts(menue.ablauf).a1;
      await hebe(el, -30, { pointerType: 'touch' });
      const { transform } = el.style;
      await act(async () => {
        zeiger(block('Suppe kochen'), 'down', 300, 400, 'touch', { pointerId: 8 });
        zeiger(block('Suppe kochen'), 'up', 300, 400, 'touch', { pointerId: 8 });
        zeiger(document.body, 'cancel', 300, 400, 'touch', { pointerId: 9 });
      });
      expect(el.style.transform).toBe(transform);
      expect(saveMenuAblauf).not.toHaveBeenCalled();
      zeiger(el, 'move', X, Y + weit * PRO_MINUTE, 'touch');
      await warte(60);
      await act(async () => { zeiger(el, 'up', X, Y + weit * PRO_MINUTE, 'touch'); });
      expect(starts(gespeichert()).a1).toBe(1080);
    });

    it('beim Ziehen mit dem Stift stört die aufliegende Hand nicht', async () => {
      const menue = await mitPlan();
      await zeige(menue);
      const el = block('Gemüse schneiden');
      const weit = 1080 - starts(menue.ablauf).a1;
      await hebe(el, weit, { pointerType: 'pen' });
      await act(async () => {
        zeiger(block('Suppe kochen'), 'down', 300, 400, 'touch', { pointerId: 8, isPrimary: true });
        zeiger(block('Suppe kochen'), 'up', 300, 400, 'touch', { pointerId: 8, isPrimary: true });
      });
      expect(saveMenuAblauf).not.toHaveBeenCalled();
      await act(async () => { zeiger(el, 'up', X, Y + weit * PRO_MINUTE, 'pen'); });
      expect(starts(gespeichert()).a1).toBe(1080);
    });

    it('verschwindet der Finger, ohne dass der Browser es meldet, hängt der Schritt nicht am nächsten', async () => {
      const menue = await mitPlan();
      await zeige(menue);
      const el = block('Suppe kochen');
      const { transform } = el.style;
      await hebe(el, 30, { pointerType: 'touch' });
      expect(el.style.transform).not.toBe(transform);
      const anderer = block('Gemüse schneiden');
      await act(async () => { zeiger(anderer, 'down', X, Y, 'touch', { pointerId: 12, isPrimary: true }); });
      expect(el.style.transform).toBe(transform);
      expect(saveMenuAblauf).not.toHaveBeenCalled();
      await act(async () => { zeiger(anderer, 'up', X, Y, 'touch', { pointerId: 12, isPrimary: true }); });
      await ziehe(anderer, 1080 - starts(menue.ablauf).a1, { pointerType: 'touch' });
      expect(starts(gespeichert())).toMatchObject({ a1: 1080, a2: starts(menue.ablauf).a2 });
    });

    it('wer gleich nach dem Loslassen schließt, hat trotzdem verschoben', async () => {
      const menue = await mitPlan();
      const naechster = await zeige(menue);
      const weiter = bremse();
      await ziehe(block('Gemüse schneiden'), 1080 - starts(menue.ablauf).a1);
      await naechster(menue, { offen: false });
      expect(saveMenuAblauf).not.toHaveBeenCalled();
      await weiter();
      expect(starts(gespeichert()).a1).toBe(1080);
    });

    it('Escape bricht das Ziehen ab und lässt den Ablauf offen', async () => {
      await zeige(await mitPlan());
      const el = block('Gemüse schneiden');
      const { transform } = el.style;
      await hebe(el, -30);
      expect(el.style.transform).not.toBe(transform);
      await act(async () => { fireEvent.keyDown(el, { key: 'Escape' }); });
      expect(el.style.transform).toBe(transform);
      await act(async () => { zeiger(el, 'up', X, Y, 'mouse'); });
      expect(saveMenuAblauf).not.toHaveBeenCalled();
      await warte(300);
      expect(onClose).not.toHaveBeenCalled();
    });

    it('zu zweit in die Spalte der anderen Person', async () => {
      Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, value: 200 });
      try {
        const menue = await mitPlan({ personen: 2 });
        await zeige(menue);
        expect(screen.getByText('Person 2')).toBeInTheDocument();
        const el = block('Gemüse schneiden');
        const rechts = el.style.transform.includes('calc(100%');
        await ziehe(el, 0, { x: rechts ? -180 : 180 });
        expect(meldung()).toContain(`„Gemüse schneiden“ macht jetzt Person ${rechts ? 1 : 2}.`);
        expect(gespeichert()).toMatchObject({ zeilen: menue.ablauf.zeilen, fest: [], wer: { 'g1|a|a1': { person: rechts ? 0 : 1, wunsch: 1 } } });
      } finally {
        delete HTMLElement.prototype.offsetWidth;
      }
    });
  });

  describe('Am unteren Rand ziehen', () => {
    const griff = (name) => block(name).querySelector('[data-griff]');
    const schild = () => document.querySelector('.ablauf-kalender-uhr');
    const A1 = { gang: 'g1', gericht: 'a', abschnitt: 'a1' };
    const laenge = (plan, id) => zeile(plan, id).bis - zeile(plan, id).von;

    it('ändert die Dauer in Fünferschritten; der Beginn bleibt, und die Uhrzeit ist danach nicht fest', async () => {
      const menue = await mitPlan();
      await zeige(menue);
      const { a1 } = starts(menue.ablauf);
      const el = block('Gemüse schneiden');
      const { transform, height } = el.style;
      await hebe(griff('Gemüse schneiden'), -11);
      expect(schild().textContent).toBe(`${uhrVon(a1 + 10)}\n10 Min.`);
      expect(el.style.transform).toBe(transform);
      expect(Math.abs(parseFloat(el.style.height) - parseFloat(height) + 11 * PRO_MINUTE)).toBeLessThan(1); // jsdom kennt nur ganze Pixel
      await act(async () => {
        zeiger(el, 'up', X, Y - 11 * PRO_MINUTE, 'mouse');
        fireEvent.click(el, { detail: 1 });
      });
      const plan = gespeichert();
      expect(plan).toMatchObject({ dauern: [{ ...A1, minuten: 10 }], fest: [] });
      expect(zeile(plan, 'a1')).toMatchObject({ von: a1, bis: a1 + 10 });
      expect(meldung()).toMatch(/^„Gemüse schneiden“ dauert 10 Minuten\. (Ein anderer|\d+ andere|Sonst bleibt)/);
      expect(screen.queryByRole('dialog', { name: 'Gemüse schneiden' })).not.toBeInTheDocument();
      await tippe(within(screen.getByRole('status')).getByRole('button', { name: 'Rückgängig' }));
      expect(gespeichert()).toMatchObject({ zeilen: menue.ablauf.zeilen, dauern: [] });
    });

    it('mit dem Finger nach kurzem Halten, auch was allein läuft; kürzer gegart mit Hinweis', async () => {
      const menue = await mitPlan();
      await zeige(menue);
      await ziehe(griff('Reh braten'), -10, { pointerType: 'touch' });
      expect(laenge(gespeichert(), 'b2')).toBe(30);
      expect(meldung()).toContain('Kürzer gegart ist es vielleicht noch nicht durch.');
    });

    it('zurück an seinem Ende, abgebrochen oder nur gehalten bleibt alles, wie es war', async () => {
      await zeige(await mitPlan());
      const el = block('Gemüse schneiden');
      const { height } = el.style;
      await hebe(griff('Gemüse schneiden'), 10);
      await act(async () => { fireEvent.keyDown(el, { key: 'Escape' }); });
      expect(el.style.height).toBe(height);
      await act(async () => { zeiger(el, 'up', X, Y, 'mouse'); });
      await hebe(griff('Gemüse schneiden'), 10);
      zeiger(el, 'move', X, Y + 3, 'mouse');
      await warte(60);
      await act(async () => { zeiger(el, 'up', X, Y + 3, 'mouse'); });
      expect(el.style.height).toBe(height);
      expect(saveMenuAblauf).not.toHaveBeenCalled();
      await ziehe(griff('Gemüse schneiden'), 0, { pointerType: 'touch' });
      expect(dialog('Gemüse schneiden')).toBeInTheDocument();
    });

    it('muss er dafür früher beginnen, sagt es die Meldung', async () => {
      const menue = await mitPlan({ ereignisse: [{ ...telefon, von: 1100 }] });
      await zeige(menue);
      const vorher = starts(menue.ablauf).a1;
      await ziehe(griff('Gemüse schneiden'), 40);
      const plan = gespeichert();
      expect(laenge(plan, 'a1')).toBe(60);
      expect(starts(plan).a1).not.toBe(vorher);
      expect(meldung()).toContain(`„Gemüse schneiden“ dauert 60 Minuten. Es beginnt jetzt um ${uhrVon(starts(plan).a1)} Uhr.`);
    });

    it('eine eigene Aufgabe behält dabei Uhrzeit und Namen', async () => {
      await zeige(await mitPlan({ ereignisse: [telefon] }));
      await ziehe(griff('Telefonat'), 15);
      const plan = gespeichert();
      expect(plan.ereignisse).toEqual([{ ...telefon, minuten: 45 }]);
      expect(zeile(plan, 'x2')).toMatchObject({ von: 960, bis: 1005 });
    });

    it('wird es zu knapp, bietet er den Gang später an', async () => {
      const menue = await mitPlan();
      jest.setSystemTime(new Date(2027, 0, 9, 0, starts(menue.ablauf).b2 + 5));
      await zeige(menue);
      await ziehe(griff('Reh braten'), 40);
      expect(saveMenuAblauf).not.toHaveBeenCalled();
      expect(dialog('Zu knapp für 20:30 Uhr')).toBeInTheDocument();
    });

    it('läuft er schon, endet er frühestens jetzt', async () => {
      const menue = await mitPlan();
      const { a1 } = starts(menue.ablauf);
      jest.setSystemTime(new Date(2027, 0, 9, 0, a1 + 5));
      await zeige(menue);
      await ziehe(griff('Gemüse schneiden'), -60);
      expect(zeile(gespeichert(), 'a1')).toMatchObject({ von: a1, bis: a1 + 6 });
    });

    it('sollte er längst fertig sein, springt sein Ende beim Anfassen nicht', async () => {
      const menue = await mitPlan();
      const { von, bis } = zeile(menue.ablauf, 'a2');
      jest.setSystemTime(new Date(2027, 0, 9, 0, bis + 8));
      await zeige(menue);
      const el = block('Suppe kochen');
      const hoehe = parseFloat(el.style.height);
      await hebe(griff('Suppe kochen'), 2);
      expect(Math.abs(parseFloat(el.style.height) - hoehe - 2 * PRO_MINUTE)).toBeLessThan(1);
      zeiger(el, 'move', X, Y + 15 * PRO_MINUTE, 'mouse');
      await warte(60);
      expect(schild().textContent).toBe(`${uhrVon(von + 45)}\n45 Min.`);
      await act(async () => { zeiger(el, 'up', X, Y, 'mouse'); });
    });

    it('einen Griff hat nur, was sich noch ändern lässt', async () => {
      const menue = await mitPlan();
      jest.setSystemTime(new Date(2027, 0, 9, 0, starts(menue.ablauf).b2 + 5));
      await zeige(menue);
      expect(griff('Gemüse schneiden')).toBeNull();
      expect(griff('Reh braten')).not.toBeNull();
    });

    it('wer nicht planen darf, sieht keinen Griff', async () => {
      await zeige(await mitPlan(), { darfPlanen: false });
      expect(griff('Reh braten')).toBeNull();
    });
  });

  describe('Fenster zu einem Schritt', () => {
    it('zeigt, was dazugehört, und legt ihn auf eine andere Uhrzeit', async () => {
      const menue = await mitPlan();
      await zeige(menue);
      const { b1, b2 } = starts(menue.ablauf);
      await tippe(block('Reh braten'));
      const reh = within(dialog('Reh braten'));
      ['Reh', 'Ofen vorheizen', 'Aus dem Ofen nehmen'].forEach((text) => expect(reh.getByText(text)).toBeInTheDocument());
      expect(reh.getByLabelText('Beginn')).toHaveValue(uhrVon(b2));
      await tippe(reh.getAllByRole('button', { name: 'Schließen' })[0]);

      await tippe(block('Reh würzen'));
      const wuerzen = within(dialog('Reh würzen'));
      expect(wuerzen.getByText(/^Möglich von \d\d:\d\d bis \d\d:\d\d Uhr\.$/)).toBeInTheDocument();
      expect(wuerzen.queryByRole('button', { name: 'Uhrzeit lösen' })).not.toBeInTheDocument();
      await setze(wuerzen.getByLabelText('Beginn'), uhrVon(b1 - 7));
      await tippe(wuerzen.getByRole('button', { name: 'Übernehmen' }));
      expect(gespeichert().fest).toEqual([{ gang: 'g2', gericht: 'b', abschnitt: 'b1', von: b1 - 7 }]);
      expect(screen.queryByRole('dialog', { name: 'Reh würzen' })).not.toBeInTheDocument();
      expect(block('Reh würzen')).toHaveFocus();
    });

    it('sagt bei einer Uhrzeit jenseits der Grenze, warum es nicht geht, und bleibt offen', async () => {
      await zeige(await mitPlan());
      await tippe(block('Suppe kochen'));
      const fenster = within(dialog('Suppe kochen'));
      await setze(fenster.getByLabelText('Beginn'), '19:20');
      await tippe(fenster.getByRole('button', { name: 'Übernehmen' }));
      expect(fenster.getByRole('alert')).toHaveTextContent(/^Spätestens \d\d:\d\d Uhr\. Sonst ist der Gang nicht rechtzeitig fertig\.$/);
      await setze(fenster.getByLabelText('Beginn'), '');
      expect(fenster.queryByRole('alert')).not.toBeInTheDocument();
      expect(fenster.getByRole('button', { name: 'Übernehmen' })).toBeDisabled();
      expect(saveMenuAblauf).not.toHaveBeenCalled();
    });

    it('löst eine feste Uhrzeit, ohne dass sich etwas bewegt', async () => {
      const menue = await mitPlan({ fest: [{ gang: 'g1', gericht: 'a', abschnitt: 'a1', von: 1050 }] });
      await zeige(menue);
      await tippe(block('Gemüse schneiden'));
      const fenster = within(dialog('Gemüse schneiden'));
      expect(fenster.getByText('Diese Uhrzeit hast du festgelegt. Auch wenn du neu berechnest, bleibt sie.')).toBeInTheDocument();
      await tippe(fenster.getByRole('button', { name: 'Uhrzeit lösen' }));
      expect(gespeichert()).toMatchObject({ fest: [], zeilen: menue.ablauf.zeilen });
      expect(meldung()).toContain('„Gemüse schneiden“ darf wieder mitrücken.');
    });

    it('zu zweit lässt sich dort auch wählen, wer es macht', async () => {
      const menue = await mitPlan({ personen: 2 });
      await zeige(menue);
      await tippe(block('Gemüse schneiden'));
      const fenster = within(dialog('Gemüse schneiden'));
      const andere = fenster.getAllByRole('radio').find((wahl) => wahl.getAttribute('aria-checked') === 'false');
      await tippe(andere);
      await tippe(fenster.getByRole('button', { name: 'Übernehmen' }));
      expect(meldung()).toContain(`„Gemüse schneiden“ macht jetzt ${andere.textContent}.`);
      expect(gespeichert().wer['g1|a|a1']).toEqual({ person: andere.textContent === 'Person 2' ? 1 : 0, wunsch: 1 });
    });

    it('Escape schließt nur das Fenster, erst beim nächsten Mal den Ablauf', async () => {
      await zeige(await mitPlan());
      await tippe(block('Gemüse schneiden'));
      await act(async () => { fireEvent.keyDown(document, { key: 'Escape' }); });
      await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Gemüse schneiden' })).not.toBeInTheDocument());
      expect(onClose).not.toHaveBeenCalled();
      await act(async () => { fireEvent.keyDown(document, { key: 'Escape' }); });
      await waitFor(() => expect(onClose).toHaveBeenCalled());
    });
  });

  describe('Eigene Aufgaben', () => {
    const neue = async () => {
      await tippe(knopf('Aufgabe hinzufügen'));
      return within(dialog('Neue Aufgabe'));
    };
    /** Die Auswahl der freien Zeiten, sobald der Planer sie gefunden hat */
    const freie = async (fenster) => {
      await waitFor(() => expect(fenster.getByRole('radiogroup', { name: 'Freie Zeiten' })).toHaveAttribute('aria-busy', 'false'));
      return within(fenster.getByRole('radiogroup', { name: 'Freie Zeiten' })).getAllByRole('radio');
    };
    const text = (radio) => radio.closest('label').textContent;
    const vorspeise = JSON.stringify({ gang: 'g1' });

    it('„Tisch decken“ hängt sich mit zwei Tipps vor die Vorspeise, ohne Uhrzeit', async () => {
      await zeige(await mitPlan());
      const fenster = await neue();
      expect(fenster.getByRole('radio', { name: 'Vor' })).toBeChecked();
      await tippe(fenster.getByRole('button', { name: 'Tisch decken' }));
      expect(fenster.getByLabelText('Was?')).toHaveValue('Tisch decken');
      expect(fenster.queryByRole('button', { name: 'Gäste kommen' })).not.toBeInTheDocument();
      expect(fenster.getByRole('radio', { name: '15 Minuten' })).toBeChecked();
      expect(fenster.getByRole('radio', { name: '15 Minuten' })).toHaveFocus();
      expect(fenster.getByRole('combobox', { name: 'Wovor?' })).toHaveDisplayValue('Vorspeise, 19:30');
      expect(fenster.getByText('Verschiebt sich „Vorspeise“, wandert die Aufgabe mit.')).toBeInTheDocument();
      expect(knopf('Hinzufügen')).toBeDisabled();
      const [erste] = await freie(fenster);
      expect(erste).toBeChecked();
      await tippe(knopf('Hinzufügen'));
      const plan = gespeichert();
      const [aufgabe] = plan.ereignisse;
      expect(aufgabe).toEqual({
        id: expect.any(String), name: 'Tisch decken', minuten: 15, personen: 1, unterbrechbar: true, von: null, bis: null,
        bezug: { lage: 'vor', gang: 'g1', abstand: expect.any(Number) },
      });
      const { von, bis } = zeile(plan, aufgabe.id);
      expect(1170 - bis).toBe(aufgabe.bezug.abstand);
      expect(text(erste)).toContain(`${uhrVon(von)} bis ${uhrVon(bis)} Uhr`);
      expect(meldung()).toContain(`„Tisch decken“ beginnt um ${uhrVon(von)} Uhr.`);
      expect(knopf(new RegExp(`^Tisch decken, ${uhrVon(von)} bis ${uhrVon(bis)} Uhr, vor „Vorspeise“`))).toBeInTheDocument();
      // Schon vergebene Vorschläge kommen nicht noch einmal
      expect((await neue()).queryByRole('button', { name: 'Tisch decken' })).not.toBeInTheDocument();
    });

    it('die Mise en Place hängt am Kochbeginn, und davor geht nur „Vor“', async () => {
      const menue = await mitPlan();
      await zeige(menue);
      // Das Schneiden ist Vorbereitung
      const kochbeginn = starts(menue.ablauf).a2;
      let fenster = await neue();
      await tippe(fenster.getByRole('button', { name: 'Mise en Place' }));
      expect(fenster.getByRole('combobox', { name: 'Wovor?' })).toHaveDisplayValue(`Beginn der letzten Schritte, ${uhrVon(kochbeginn)}`);
      expect(fenster.getByText('Verschiebt sich „Beginn der letzten Schritte“, wandert die Aufgabe mit.')).toBeInTheDocument();
      expect(text((await freie(fenster))[0])).toMatch(/direkt davor, ein Schritt rückt \d+ Min\.$/);
      await tippe(knopf('Hinzufügen'));
      const plan = gespeichert();
      const [{ id, ...aufgabe }] = plan.ereignisse;
      expect(aufgabe).toEqual({ name: 'Mise en Place', minuten: 15, personen: 1, unterbrechbar: true, von: null, bis: null, bezug: { lage: 'vor', abstand: 0, kochbeginn: true } });
      expect(zeile(plan, id)).toMatchObject({ von: kochbeginn - 15, bis: kochbeginn });
      expect(zeile(plan, 'a1').bis).toBeLessThanOrEqual(kochbeginn - 15);
      expect(knopf(/^Mise en Place, \d\d:\d\d bis \d\d:\d\d Uhr, nach allen Vorbereitungen/)).toBeInTheDocument();

      fenster = await neue();
      expect(fenster.queryByRole('button', { name: 'Mise en Place' })).not.toBeInTheDocument();
      expect(fenster.getByRole('option', { name: `Beginn der letzten Schritte, ${uhrVon(kochbeginn)}` })).toBeInTheDocument();
      await tippe(fenster.getByRole('radio', { name: 'Nach' }));
      expect(fenster.queryByRole('option', { name: /^Beginn der letzten Schritte/ })).not.toBeInTheDocument();
    });

    it('steht im Plan nur die von selbst angelegte, erklärt der Kalender noch, wie man zieht', async () => {
      const mise = { id: 'mise', name: 'Mise en Place', minuten: 10, personen: 1, von: null, bis: null, unterbrechbar: true, bezug: { lage: 'vor', abstand: 0, kochbeginn: true }, automatisch: true };
      const zeigeAblauf = await zeige(await mitPlan({ ereignisse: [mise] }));
      expect(meldung()).toMatch(/^Zieh einen Schritt auf eine andere Uhrzeit/);
      const { automatisch: _weg, ...eigene } = mise;
      await zeigeAblauf(await mitPlan({ ereignisse: [eigene] }));
      expect(meldung()).toBeNull();
    });

    it('nach einem Schritt, in der freien Zeit, die jemand antippt', async () => {
      await zeige(await mitPlan({ ereignisse: [telefon] }));
      const fenster = await neue();
      await setze(fenster.getByLabelText('Was?'), 'Lüften');
      await tippe(fenster.getByRole('radio', { name: '5 Minuten' }));
      await tippe(fenster.getByRole('radio', { name: 'Nach' }));
      const wonach = fenster.getByRole('combobox', { name: 'Wonach?' });
      expect([...wonach.querySelectorAll('optgroup')].map(({ label }) => label)).toEqual(['Gänge', 'Eigene Aufgaben', 'Schritte']);
      expect(within(wonach).getByRole('option', { name: 'Vorspeise, am Tisch bis 19:50' })).toBeInTheDocument();
      expect(within(wonach).getByRole('option', { name: 'Telefonat, 16:00' })).toBeInTheDocument();
      await setze(wonach, JSON.stringify({ gang: 'g1', gericht: 'a', abschnitt: 'a1' }));
      expect(fenster.getByText('Verschiebt sich „Gemüse schneiden“, wandert die Aufgabe mit.')).toBeInTheDocument();
      const zeiten = await freie(fenster);
      expect(zeiten.length).toBeGreaterThan(1);
      expect(text(zeiten[1])).toMatch(/Min\. danach, nichts anderes rückt$/);
      await tippe(zeiten[1]);
      await tippe(knopf('Hinzufügen'));
      const plan = gespeichert();
      const { bezug, id } = plan.ereignisse[1];
      expect(bezug).toEqual({ lage: 'nach', gang: 'g1', gericht: 'a', abschnitt: 'a1', abstand: zeile(plan, id).von - zeile(plan, 'a1').bis - zeile(plan, 'a1').puffer });
      expect(text(zeiten[1])).toContain(`Uhr${zeile(plan, id).von - zeile(plan, 'a1').bis}`);
      expect(text(zeiten[1])).toContain(`${uhrVon(zeile(plan, id).von)} bis`);
    });

    it('verschiebt jemand den Schritt, wandert die Aufgabe mit; selbst gezogen, ändert sich nur ihr Abstand', async () => {
      const lueften = { ...telefon, id: 'x3', name: 'Lüften', minuten: 5, von: null, bezug: { lage: 'vor', gang: 'g1', gericht: 'a', abschnitt: 'a1', abstand: 0 } };
      const menue = await mitPlan({ ereignisse: [lueften] });
      await zeige(menue);
      const war = starts(menue.ablauf).a1;
      expect(zeile(menue.ablauf, 'x3').bis).toBe(war);
      await ziehe(block('Gemüse schneiden'), -60);
      const dann = zeile(gespeichert(), 'a1').von;
      expect(Math.abs(dann - (war - 60))).toBeLessThan(5); // aufs Raster
      expect(zeile(gespeichert(), 'x3').bis).toBe(dann);
      expect(gespeichert().ereignisse).toEqual([lueften]);
      await ziehe(block('Lüften'), -30);
      expect(gespeichert().ereignisse).toEqual([{ ...lueften, bezug: { ...lueften.bezug, abstand: 30 } }]);
      // Dahinter gezogen hängt sie an nichts mehr
      await ziehe(block('Lüften'), 60);
      const [{ von, bezug }] = gespeichert().ereignisse;
      expect(bezug).toBe(undefined);
      expect(von).toBe(dann - 35 + 60);
    });

    it('andere Dauer: frei eingeben; ohne Zahl geht es nicht weiter', async () => {
      await zeige(await mitPlan());
      const fenster = await neue();
      await tippe(fenster.getByRole('radio', { name: 'Andere' }));
      const eingabe = fenster.getByLabelText('Andere Dauer in Minuten');
      expect(eingabe).toHaveFocus();
      await setze(eingabe, '');
      expect(knopf('Hinzufügen')).toBeDisabled();
      await setze(eingabe, '025');
      expect(eingabe).toHaveValue('25');
      await freie(fenster);
      await tippe(knopf('Hinzufügen'));
      expect(gespeichert().ereignisse).toMatchObject([{ minuten: 25, bezug: { gang: 'g1' } }]);
    });

    it('„bis“ und „um“ gibt es weiter; eine freie Zeit trägt die Uhrzeit ein', async () => {
      await zeige(await mitPlan({ ereignisse: [telefon] }));
      let fenster = await neue();
      await tippe(fenster.getByRole('radio', { name: 'Bis' }));
      await setze(fenster.getByLabelText('Fertig bis'), '16:00');
      await freie(fenster);
      await tippe(knopf('Hinzufügen'));
      expect(gespeichert().ereignisse[1]).toMatchObject({ von: null, bis: 960 });
      expect(gespeichert().ereignisse[1].bezug).toBe(undefined);
      expect(zeile(gespeichert(), gespeichert().ereignisse[1].id).bis).toBe(960);

      fenster = await neue();
      await setze(fenster.getByLabelText('Was?'), 'Geschenke packen');
      await tippe(fenster.getByRole('radio', { name: 'Um' }));
      await setze(fenster.getByLabelText('Beginn'), '16:10');
      const [erste] = await freie(fenster);
      expect(erste).not.toBeChecked();
      await tippe(knopf('Hinzufügen'));
      expect(fenster.getByRole('alert')).toHaveTextContent('Um 16:10 Uhr geht es nicht. Da ist schon „Telefonat“ dran. Nimm eine der freien Zeiten.');
      expect(saveMenuAblauf).toHaveBeenCalledTimes(1);
      await tippe(erste);
      expect(fenster.queryByRole('alert')).not.toBeInTheDocument();
      const gewaehlt = fenster.getByLabelText('Beginn').value;
      expect(text(erste)).toContain(`${gewaehlt} bis`);
      await tippe(knopf('Hinzufügen'));
      const neueste = gespeichert().ereignisse[2];
      expect(neueste).toMatchObject({ name: 'Geschenke packen', bis: null });
      expect(uhrVon(neueste.von)).toBe(gewaehlt);
      expect(screen.queryByRole('dialog', { name: 'Neue Aufgabe' })).not.toBeInTheDocument();
    });

    it('ist nirgends Platz, sagt es das Fenster, und hinzufügen geht nicht', async () => {
      await zeige(await mitPlan({ ereignisse: [{ ...telefon, von: 480, minuten: 560 }] }));
      const fenster = await neue();
      await tippe(fenster.getByRole('radio', { name: 'Bis' }));
      await setze(fenster.getByLabelText('Fertig bis'), '17:20');
      expect(await fenster.findByText('Dafür ist kein Platz. Nimm weniger Minuten oder einen anderen Zeitpunkt.')).toBeInTheDocument();
      expect(knopf('Hinzufügen')).toBeDisabled();
    });

    it('was niemanden braucht, geht zu jeder festen Uhrzeit und verschiebt nichts', async () => {
      const menue = await mitPlan();
      await zeige(menue);
      const fenster = await neue();
      await tippe(fenster.getByRole('button', { name: 'Gäste kommen' }));
      expect(fenster.queryByRole('radiogroup', { name: 'Freie Zeiten' })).not.toBeInTheDocument();
      await tippe(knopf('Hinzufügen'));
      expect(gespeichert().ereignisse).toEqual([{ id: expect.any(String), name: 'Gäste kommen', minuten: 15, personen: 0, von: 1140, bis: null, unterbrechbar: false }]);
      expect(starts(gespeichert())).toEqual(starts(menue.ablauf));
    });

    it('eine Uhrzeit nach Mitternacht liegt nach dem Essen, nicht am Morgen davor', async () => {
      await zeige(await mitPlan());
      const fenster = await neue();
      await tippe(fenster.getByRole('button', { name: 'Gäste kommen' }));
      expect(fenster.getByRole('combobox', { name: 'Tag' })).toHaveDisplayValue('Sa., 9. Jan.');
      await setze(fenster.getByLabelText('Was?'), 'Taxi');
      await setze(fenster.getByLabelText('Beginn'), '00:30');
      expect(fenster.getByRole('combobox', { name: 'Tag' })).toHaveDisplayValue('So., 10. Jan.');
      await tippe(knopf('Hinzufügen'));
      expect(gespeichert().ereignisse).toEqual([expect.objectContaining({ name: 'Taxi', von: 1470 })]);
      expect(knopf(/^Taxi, .*00:30 bis 00:45 Uhr/)).toBeInTheDocument();
      // Früher am Abend ist wieder derselbe Tag
      await tippe(knopf(/^Taxi, /));
      const nochmal = within(dialog('Taxi'));
      await setze(nochmal.getByLabelText('Beginn'), '22:30');
      await tippe(knopf('Übernehmen'));
      expect(gespeichert().ereignisse[0].von).toBe(1350);
    });

    it('ein Klick ins Freie legt sie dort an, auf die Viertelstunde, auch einen Vorschlag', async () => {
      await zeige(await mitPlan());
      const flaeche = block('Gemüse schneiden').parentElement;
      await act(async () => { fireEvent.click(flaeche, { detail: 1, clientY: 68 * PRO_MINUTE }); });
      const fenster = within(dialog('Neue Aufgabe'));
      await tippe(fenster.getByRole('button', { name: 'Tisch decken' }));
      expect(fenster.getByLabelText('Beginn')).toHaveValue('07:00');
      expect(fenster.getByRole('radio', { name: 'Um' })).toBeChecked();
    });

    it('geöffnet steht zuerst da, wo sie jetzt liegt; ein neuer Name braucht keine neue Rechnung, eine andere Dauer schon', async () => {
      const seine = { ...tisch, bis: null, bezug: { lage: 'vor', gang: 'g1', abstand: 60 } };
      const menue = await mitPlan({ ereignisse: [seine] });
      const { von, bis } = zeile(menue.ablauf, 'x1');
      await zeige(menue);
      await tippe(block('Tisch decken'));
      let fenster = within(dialog('Tisch decken'));
      const [jetzige] = fenster.getAllByRole('radio', { name: /Uhr/ });
      expect(jetzige).toBeChecked();
      expect(text(jetzige)).toBe(`${uhrVon(von)} bis ${uhrVon(bis)} Uhrwie bisher`);
      await setze(fenster.getByLabelText('Was?'), ' Tafel eindecken ');
      await tippe(knopf('Übernehmen'));
      expect(gespeichert()).toMatchObject({ ereignisse: [{ ...seine, name: 'Tafel eindecken' }], zeilen: menue.ablauf.zeilen });
      await tippe(block('Tafel eindecken'));
      fenster = within(dialog('Tafel eindecken'));
      await setze(fenster.getByLabelText('Was?'), 'Tafel decken');
      await tippe(fenster.getByRole('radio', { name: '30 Minuten' }));
      await tippe(knopf('Übernehmen'));
      expect(gespeichert().ereignisse).toEqual([{ ...seine, name: 'Tafel decken', minuten: 30 }]);
      expect(zeile(gespeichert(), 'x1')).toMatchObject({ von: bis - 30, bis });
      expect(meldung()).toContain('„Tafel decken“ dauert 30 Minuten.');
    });

    it('sich selbst und was an ihr hängt, bietet sie nicht als Bezug an; ein anderer Gang rückt sie dorthin', async () => {
      const kerzen = { ...tisch, id: 'x3', name: 'Kerzen anzünden', minuten: 5, bis: null, bezug: { lage: 'nach', ereignis: 'x1', abstand: 0 } };
      await zeige(await mitPlan({ ereignisse: [{ ...tisch, bis: null, bezug: { lage: 'vor', gang: 'g1', abstand: 0 } }, kerzen, telefon] }));
      await tippe(block('Tisch decken'));
      const fenster = within(dialog('Tisch decken'));
      const wovor = fenster.getByRole('combobox', { name: 'Wovor?' });
      expect(wovor).toHaveValue(vorspeise);
      expect(within(within(wovor).getByRole('group', { name: 'Eigene Aufgaben' })).getAllByRole('option').map((x) => x.textContent)).toEqual(['Telefonat, 16:00']);
      await setze(wovor, JSON.stringify({ ereignis: 'x2' }));
      await freie(fenster);
      await tippe(knopf('Übernehmen'));
      const plan = gespeichert();
      expect(plan.ereignisse.find(({ id }) => id === 'x1').bezug).toEqual({ lage: 'vor', ereignis: 'x2', abstand: 0 });
      expect(zeile(plan, 'x1').bis).toBe(960);
      expect(zeile(plan, 'x3').von).toBeGreaterThanOrEqual(960);
    });

    it('„+ Aufgabe“ gibt es auch in „Als Nächstes“, samt Rückgängig', async () => {
      const menue = await mitPlan();
      await zeige(menue);
      await tippe(screen.getByRole('radio', { name: 'Als Nächstes' }));
      await neue();
      await act(async () => { fireEvent.keyDown(document, { key: 'Escape' }); });
      await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Neue Aufgabe' })).not.toBeInTheDocument());
      expect(onClose).not.toHaveBeenCalled();
      const fenster = await neue();
      await tippe(fenster.getByRole('button', { name: 'Tisch decken' }));
      await freie(fenster);
      await tippe(knopf('Hinzufügen'));
      const [{ id }] = gespeichert().ereignisse;
      expect(meldung()).toContain(`„Tisch decken“ beginnt um ${uhrVon(zeile(gespeichert(), id).von)} Uhr.`);
      expect(screen.queryByRole('dialog', { name: 'Neue Aufgabe' })).not.toBeInTheDocument();
      expect(screen.getAllByText('Tisch decken').length).toBeGreaterThan(0);
      expect(screen.getAllByText('vor „Vorspeise“').length).toBeGreaterThan(0);
      await tippe(within(screen.getByRole('status')).getByRole('button', { name: 'Rückgängig' }));
      expect(gespeichert()).toMatchObject({ ereignisse: [], zeilen: menue.ablauf.zeilen });
    });

    it('während des Abends: nur Vorschläge, die noch gehen; was läuft, bleibt stehen, was vorbei ist, heißt höchstens anders', async () => {
      const menue = await mitPlan({ ereignisse: [telefon, { ...telefon, id: 'x3', name: 'Gäste begrüßen', von: 1020, personen: 0 }] });
      jest.setSystemTime(new Date(2027, 0, 9, 17, 10));
      await zeige(menue);
      let fenster = await neue();
      expect(within(fenster.getByRole('list', { name: 'Vorschläge' })).getAllByRole('button').map((x) => x.textContent))
        .toEqual(['Mise en Place', 'Tisch decken', 'Duschen und umziehen', 'Gäste kommen', 'Geschenke auspacken']);
      expect(fenster.queryByRole('option', { name: 'Telefonat, 16:00' })).not.toBeInTheDocument();
      (await freie(fenster)).forEach((radio) => expect(text(radio) >= '17:10').toBe(true));
      await tippe(knopf('Schließen', within(fenster.getByRole('radio', { name: 'Vor' }).closest('[role="dialog"]'))));

      await tippe(block('Gäste begrüßen'));
      fenster = within(dialog('Gäste begrüßen'));
      expect(fenster.queryByRole('radio', { name: 'Vor' })).not.toBeInTheDocument();
      expect(fenster.getByText(/^Läuft seit 10 Minuten\./)).toBeInTheDocument();
      expect(fenster.getByRole('radio', { name: '10 Minuten' })).toBeDisabled();
      await tippe(fenster.getByRole('radio', { name: '45 Minuten' }));
      await tippe(knopf('Übernehmen'));
      expect(zeile(gespeichert(), 'x3')).toMatchObject({ von: 1020, bis: 1065 });

      await tippe(block('Telefonat'));
      fenster = within(dialog('Telefonat'));
      expect(fenster.queryByRole('radio')).not.toBeInTheDocument();
      expect(fenster.getByText('Das ist laut Plan schon vorbei und bleibt stehen.')).toBeInTheDocument();
      await setze(fenster.getByLabelText('Was?'), 'Anruf');
      await tippe(knopf('Übernehmen'));
      expect(gespeichert().ereignisse.map(({ name }) => name)).toEqual(['Anruf', 'Gäste begrüßen']);
    });

    it('gibt es nach dem Neuberechnen nicht mehr, woran sie hing, steht das über dem Plan', async () => {
      const menue = await mitPlan({ ereignisse: [telefon] });
      await zeige({ ...menue, ablauf: { ...menue.ablauf, geloest: [{ ereignis: 'x2' }] } });
      expect(screen.getByText('Woran diese Aufgabe hing, steht nicht mehr im Plan, ihre letzte Uhrzeit bleibt: „Telefonat“ um 16:00 Uhr.')).toBeInTheDocument();
    });

    it('was an einer gelöschten hing, bleibt liegen, und die Meldung sagt es', async () => {
      const kerzen = { ...telefon, id: 'x3', name: 'Kerzen anzünden', minuten: 5, von: null, bezug: { lage: 'nach', ereignis: 'x2', abstand: 0 } };
      const menue = await mitPlan({ ereignisse: [telefon, kerzen] });
      await zeige(menue);
      await tippe(block('Telefonat'));
      await tippe(knopf('Telefonat entfernen'));
      expect(gespeichert().ereignisse).toEqual([{ ...telefon, id: 'x3', name: 'Kerzen anzünden', minuten: 5, von: zeile(menue.ablauf, 'x3').von }]);
      expect(meldung()).toContain('„Telefonat“ entfernt. Daran hing „Kerzen anzünden“, die Uhrzeit bleibt.');
    });

    it('Löschen wirkt sofort und lässt sich zurückholen', async () => {
      const menue = await mitPlan({ ereignisse: [tisch, telefon] });
      await zeige(menue);
      await tippe(block('Tisch decken'));
      await tippe(knopf('Tisch decken entfernen'));
      expect(gespeichert().ereignisse).toEqual([telefon]);
      expect(zeile(gespeichert(), 'x1')).toBe(undefined);
      expect(meldung()).toBe('„Tisch decken“ entferntRückgängig');
      await tippe(within(screen.getByRole('status')).getByRole('button'));
      expect(gespeichert()).toMatchObject({ ereignisse: [tisch, telefon], zeilen: menue.ablauf.zeilen });
    });

    it('wofür kein Platz ist, steht über dem Kalender zum Antippen, und „Als Nächstes“ sagt es auch', async () => {
      const menue = await mitPlan();
      const wartend = { ...tisch, bis: 480 };
      await zeige({ ...menue, ablauf: { ...menue.ablauf, ereignisse: [wartend] } });
      expect(screen.getByText('Nicht eingeplant')).toBeInTheDocument();
      await tippe(knopf('Tisch decken'));
      const fenster = within(dialog('Tisch decken'));
      expect(fenster.getByLabelText('Fertig bis')).toHaveValue('08:00');
      await setze(fenster.getByLabelText('Fertig bis'), '18:00');
      await freie(fenster);
      await tippe(fenster.getByRole('button', { name: 'Übernehmen' }));
      expect(zeile(gespeichert(), 'x1').bis).toBeLessThanOrEqual(1080);
      expect(screen.queryByText('Nicht eingeplant')).not.toBeInTheDocument();
      await tippe(within(screen.getByRole('status')).getByRole('button'));
      await tippe(screen.getByRole('radio', { name: 'Als Nächstes' }));
      expect(screen.getByText('Nicht eingeplant, weil kein Platz ist: Tisch decken.')).toBeInTheDocument();
    });

    it('auf einem anderen Gerät gelöscht: Das offene Fenster schließt sich, Rückgängig gilt nicht mehr', async () => {
      const menue = await mitPlan({ ereignisse: [tisch, telefon] });
      const naechster = await zeige(menue);
      await ziehe(block('Gemüse schneiden'), 1080 - starts(menue.ablauf).a1);
      expect(knopf('Rückgängig', within(document.querySelector('.ablauf-kalender-werkzeuge')))).toBeEnabled();
      await tippe(block('Tisch decken'));
      const ohne = await mitPlan({ ereignisse: [telefon], berechnetAm: Date.now() + 60000 });
      await naechster(ohne);
      expect(screen.queryByRole('dialog', { name: 'Tisch decken' })).not.toBeInTheDocument();
      expect(knopf('Rückgängig', within(document.querySelector('.ablauf-kalender-werkzeuge')))).toBeDisabled();
      await act(async () => { fireEvent.keyDown(document, { key: 'Escape' }); });
      await waitFor(() => expect(onClose).toHaveBeenCalled());
    });
  });

  describe('Zwei Geräte und schnelle Finger', () => {
    /** Derselbe Abend, inzwischen auf einem anderen Gerät geändert */
    const vomAnderen = (mehr) => mitPlan({ berechnetAm: Date.now() + 60000, ...mehr });

    it('kommt während der Rechnung ein neuerer Plan an, gilt der, und der Kalender sagt es', async () => {
      const menue = await mitPlan();
      const naechster = await zeige(menue);
      const weiter = bremse();
      await ziehe(block('Gemüse schneiden'), 1080 - starts(menue.ablauf).a1);
      await naechster(await vomAnderen({ ereignisse: [telefon] }));
      await weiter();
      expect(saveMenuAblauf).not.toHaveBeenCalled();
      expect(block('Telefonat')).toBeInTheDocument();
      expect(meldung()).toBe('Der Ablauf hat sich inzwischen geändert, vielleicht auf einem anderen Gerät. Versuch es noch einmal.Verstanden');
      mockBremse.kalender = null;
      await ziehe(block('Gemüse schneiden'), -30);
      expect(gespeichert()).toMatchObject({ fest: [expect.objectContaining({ abschnitt: 'a1' })], ereignisse: [telefon] });
    });

    it('ebenso im Fenster zu einer Aufgabe, das dabei offen bleibt', async () => {
      const naechster = await zeige(await mitPlan());
      await tippe(knopf('Aufgabe hinzufügen'));
      const fenster = within(dialog('Neue Aufgabe'));
      await tippe(fenster.getByRole('button', { name: 'Tisch decken' }));
      await waitFor(() => expect(knopf('Hinzufügen')).toBeEnabled());
      const weiter = bremse();
      await tippe(knopf('Hinzufügen'));
      await naechster(await vomAnderen({ ereignisse: [telefon] }));
      await weiter();
      expect(fenster.getByRole('alert')).toHaveTextContent('Der Ablauf hat sich inzwischen geändert');
      expect(saveMenuAblauf).not.toHaveBeenCalled();
      mockBremse.kalender = null;
      await waitFor(() => expect(knopf('Hinzufügen')).toBeEnabled());
      await tippe(knopf('Hinzufügen'));
      expect(gespeichert().ereignisse).toEqual([telefon, expect.objectContaining({ name: 'Tisch decken' })]);
    });

    it('kommt ein neuer Plan, sucht das Fenster die freien Zeiten neu', async () => {
      const naechster = await zeige(await mitPlan());
      await tippe(knopf('Aufgabe hinzufügen'));
      const fenster = within(dialog('Neue Aufgabe'));
      await tippe(fenster.getByRole('radio', { name: 'Bis' }));
      await setze(fenster.getByLabelText('Fertig bis'), '16:20');
      expect(await fenster.findByRole('radio', { name: /^16:05 bis 16:20 Uhr/ })).toBeChecked();
      await naechster(await vomAnderen({ ereignisse: [telefon] }));
      expect(knopf('Hinzufügen')).toBeDisabled();
      await waitFor(() => expect(fenster.getByRole('radio', { name: /^15:45 bis 16:00 Uhr/ })).toBeChecked());
      expect(fenster.queryByRole('radio', { name: /^16:05/ })).not.toBeInTheDocument();
    });

    it('ein offenes Fenster zeigt die neue Uhrzeit vom anderen Gerät', async () => {
      const naechster = await zeige(await mitPlan());
      await tippe(block('Gemüse schneiden'));
      await naechster(await vomAnderen({ fest: [{ gang: 'g1', gericht: 'a', abschnitt: 'a1', von: 1050 }] }));
      expect(within(dialog('Gemüse schneiden')).getByLabelText('Beginn')).toHaveValue('17:30');
    });

    it('„Zu zweit“ gleich nach dem Loslassen nimmt die neue Uhrzeit mit', async () => {
      const menue = await mitPlan();
      await zeige(menue);
      const verschoben = bremse();
      const geplant = bremse('planen');
      await ziehe(block('Gemüse schneiden'), 1050 - starts(menue.ablauf).a1);
      await tippe(screen.getByRole('radio', { name: 'Zu zweit' }));
      await verschoben();
      expect(gespeichert()).toMatchObject({ personen: 1, fest: [{ von: 1050 }] });
      await geplant();
      expect(gespeichert()).toMatchObject({ personen: 2, fest: [{ gericht: 'a', abschnitt: 'a1', von: 1050 }] });
      expect(starts(gespeichert()).a1).toBe(1050);
    });

    it('ist „Zu zweit“ zuerst fertig, bleibt es dabei, und der Kalender sagt es', async () => {
      const menue = await mitPlan();
      await zeige(menue);
      const verschoben = bremse();
      await ziehe(block('Gemüse schneiden'), 1050 - starts(menue.ablauf).a1);
      await tippe(screen.getByRole('radio', { name: 'Zu zweit' }));
      await verschoben();
      expect(saveMenuAblauf).toHaveBeenCalledTimes(1);
      expect(gespeichert()).toMatchObject({ personen: 2, fest: [] });
      expect(meldung()).toContain('Der Ablauf hat sich inzwischen geändert');
    });
  });

  describe('Neu berechnen', () => {
    it('behält Uhrzeiten und Aufgaben; „lösen“ gibt nur die Uhrzeiten frei', async () => {
      const fest = [{ gang: 'g1', gericht: 'a', abschnitt: 'a1', von: 1050 }];
      await zeige(await mitPlan({ fest, ereignisse: [telefon] }));
      await tippe(screen.getByRole('radio', { name: 'Zu zweit' }));
      expect(gespeichert()).toMatchObject({ personen: 2, fest, ereignisse: [telefon], rechenTage: { '2026-12-22': 2 } });
      expect(starts(gespeichert()).a1).toBe(1050);
      await tippe(knopf('Meine Uhrzeiten lösen und neu berechnen'));
      expect(gespeichert()).toMatchObject({ fest: [], ereignisse: [telefon] });
      expect(starts(gespeichert()).a1).not.toBe(1050);
      await tippe(knopf('Rückgängig'));
      expect(gespeichert().fest).toEqual(fest);
    });

    it('passt der Plan nicht mehr zum Menü, lässt er sich ansehen, aber nicht verschieben', async () => {
      const menue = await mitPlan();
      await zeige({ ...menue, ablauf: { ...menue.ablauf, inputHash: 'alt' } });
      await ziehe(block('Gemüse schneiden'), -30);
      expect(meldung()).toContain('Berechne den Ablauf zuerst neu, dann kannst du ihn wieder ändern.');
      await tippe(block('Gemüse schneiden'));
      const fenster = within(dialog('Gemüse schneiden'));
      expect(fenster.getByText('Berechne den Ablauf zuerst neu, dann kannst du ihn wieder ändern.')).toBeInTheDocument();
      expect(fenster.queryByLabelText('Beginn')).not.toBeInTheDocument();
      expect(saveMenuAblauf).not.toHaveBeenCalled();
    });
  });

  describe('Vortag', () => {
    const vorabend = -180; // 21 Uhr am Tag davor
    const a1AmVortag = { gang: 'g1', gericht: 'a', abschnitt: 'a1', von: vorabend };
    // Geschnittenes Gemüse hält sich bis zum nächsten Tag, gewürztes Reh nur bis zum Abend
    beforeEach(() => {
      profile = profileMit({ a1: 'haltbar', a2: 'kurz', b1: 'kuehl', b2: 'sofort' });
      ladeGeltendeProfile.mockResolvedValue(profile);
    });
    const imKalender = (jetzt = null) => gespeichert((eingabe) => fuerKalender(eingabe, saveMenuAblauf.mock.lastCall[1].zeilen, jetzt));
    /** Plan, in dem das Gemüse schon am Vortag geschnitten wird */
    const mitVortag = async (mehr = {}) => {
      const eingabe = fuerKalender({ ...eingabeVon(1), fest: [a1AmVortag] }, [], null);
      const ergebnis = planeAbend(eingabe);
      expect(ergebnis.ok).toBe(true);
      const plan = erstellePlan({
        ergebnis, eingabe, profile, gaenge: gaengeDesMenues(menu, recipes), eigenes: { fest: [a1AmVortag] },
        inputHash: await menueAblaufHash(menu, recipes), profilStand: await profilHash(['a', 'b'], profile),
      });
      return { ...menu, ablauf: { ...plan, ...mehr } };
    };
    const daten = () => [...document.querySelectorAll('.ablauf-kalender-datum')].map((el) => el.textContent);
    /** Vom Tag des Essens hinauf bis 6 Uhr, eine Stunde hoch über die Nacht, dann von 22 Uhr zurück */
    const bisZumVorabend = (von) => -(von - 360 + 60 + (-120 - vorabend));

    it('steht über dem Tag des Essens, die Nacht dazwischen ist nur eine Stunde hoch', async () => {
      await zeige(await mitPlan());
      expect(daten()).toEqual(['Freitag, 8. Januar', 'Samstag, 9. Januar']);
      expect(document.querySelector('.ablauf-kalender-nacht').style.height).toBe(`${60 * PRO_MINUTE}px`);
      expect(meldung()).toContain('Weiter oben liegt der Vortag.');
    });

    it('sein Schild bleibt beim Scrollen bis Mitternacht stehen', async () => {
      await zeige(await mitPlan());
      const [vortag, tagDesEssens] = document.querySelectorAll('.ablauf-kalender-spur');
      expect(vortag).toHaveClass('ablauf-kalender-spur--bleibt');
      expect(vortag.style.height).toBe(tagDesEssens.style.top);
      expect(tagDesEssens).not.toHaveClass('ablauf-kalender-spur--bleibt');
    });

    it('liegt dort schon der nächste Schritt, öffnet der Kalender am Vortag und braucht den Hinweis nicht', async () => {
      await zeige(await mitVortag({ fest: [], vorbereitung: { tage: 1, amTag: ['b'] } }));
      expect(daten()).toHaveLength(2);
      expect(meldung()).toContain('Zieh einen Schritt auf eine andere Uhrzeit, am unteren Rand länger oder kürzer.');
      expect(meldung()).not.toContain('Weiter oben');
    });

    it('ein Schritt lässt sich über die Nacht hinweg dorthin ziehen und wieder zurückholen', async () => {
      const menue = await mitPlan();
      await zeige(menue);
      const vorher = starts(menue.ablauf);
      await ziehe(block('Gemüse schneiden'), bisZumVorabend(vorher.a1));
      expect(imKalender().fest).toEqual([a1AmVortag]);
      expect(starts(imKalender())).toEqual({ ...vorher, a1: vorabend });
      expect(meldung()).toBe('„Gemüse schneiden“ beginnt um 21:00 Uhr am Vortag. Sonst bleibt alles, wie es war.Rückgängig');
      expect(block('Gemüse schneiden')).toHaveAccessibleName('Gemüse schneiden, 21:00 bis 21:20 Uhr am Vortag, Suppe, von dir festgelegt');
      await tippe(within(screen.getByRole('status')).getByRole('button', { name: 'Rückgängig' }));
      expect(gespeichert()).toMatchObject({ fest: [], zeilen: menue.ablauf.zeilen });
    });

    it('im Fenster geht es über den Tag; beim Tippen einer anderen Uhrzeit bleibt er stehen', async () => {
      await zeige(await mitPlan());
      await tippe(block('Gemüse schneiden'));
      const fenster = () => within(dialog('Gemüse schneiden'));
      expect(fenster().getByRole('combobox', { name: 'Tag' })).toHaveDisplayValue('Sa., 9. Jan.');
      expect(fenster().getByText(/^Möglich von 06:00 Uhr am Vortag bis \d\d:\d\d Uhr\.$/)).toBeInTheDocument();
      await setze(fenster().getByRole('combobox', { name: 'Tag' }), '-1');
      await setze(fenster().getByLabelText('Beginn'), '20:00');
      expect(fenster().getByRole('combobox', { name: 'Tag' })).toHaveDisplayValue('Fr., 8. Jan.');
      await setze(fenster().getByLabelText('Beginn'), '21:00');
      await tippe(fenster().getByRole('button', { name: 'Übernehmen' }));
      expect(imKalender().fest).toEqual([a1AmVortag]);
      await tippe(block('Gemüse schneiden'));
      expect(fenster().getByRole('combobox', { name: 'Tag' })).toHaveDisplayValue('Fr., 8. Jan.');
      expect(fenster().getByLabelText('Beginn')).toHaveValue('21:00');
    });

    it('was sich nicht so lange hält, bleibt am Tag selbst: Das Fenster sagt, ab wann es geht und warum', async () => {
      await zeige(await mitPlan());
      await tippe(block('Reh würzen'));
      const fenster = within(dialog('Reh würzen'));
      await setze(fenster.getByRole('combobox', { name: 'Tag' }), '-1');
      await setze(fenster.getByLabelText('Beginn'), '21:00');
      await tippe(fenster.getByRole('button', { name: 'Übernehmen' }));
      expect(fenster.getByRole('alert')).toHaveTextContent(/^Frühestens 0\d:\d\d Uhr am Tag selbst\. Sonst steht danach etwas zu lange\.$/);
      expect(saveMenuAblauf).not.toHaveBeenCalled();
    });

    it('auch eine Aufgabe darf auf den Vortag', async () => {
      await zeige(await mitPlan());
      await tippe(knopf('Aufgabe hinzufügen'));
      const fenster = within(dialog('Neue Aufgabe'));
      await setze(fenster.getByLabelText('Was?'), 'Einkaufen');
      await tippe(fenster.getByRole('radio', { name: '20 Minuten' }));
      await tippe(fenster.getByRole('radio', { name: 'Um' }));
      await setze(fenster.getByRole('combobox', { name: 'Tag' }), '-1');
      await setze(fenster.getByLabelText('Beginn'), '17:00');
      await tippe(fenster.getByRole('button', { name: 'Hinzufügen' }));
      expect(imKalender().ereignisse).toEqual([expect.objectContaining({ name: 'Einkaufen', von: -420 })]);
      expect(knopf('Einkaufen, 17:00 bis 17:20 Uhr am Vortag, von dir festgelegt')).toBeInTheDocument();
    });

    it('„Zu zweit“ behält es dort, „Meine Uhrzeiten lösen“ holt es zurück', async () => {
      await zeige(await mitVortag());
      await tippe(screen.getByRole('radio', { name: 'Zu zweit' }));
      expect(imKalender()).toMatchObject({ personen: 2, fest: [a1AmVortag] });
      expect(starts(imKalender()).a1).toBe(vorabend);
      await tippe(knopf('Meine Uhrzeiten lösen und neu berechnen'));
      expect(gespeichert().fest).toEqual([]);
      expect(starts(gespeichert()).a1).toBeGreaterThanOrEqual(480);
    });

    it('ist ein Tag für die Vorbereitung eingestellt, bleibt sie auch nach „Meine Uhrzeiten lösen“ dort', async () => {
      const vorbereitung = { tage: 1, amTag: ['b'] };
      await zeige(await mitVortag({ vorbereitung }));
      await tippe(knopf('Meine Uhrzeiten lösen und neu berechnen'));
      const plan = gespeichert((eingabe) => fuerPlaner(eingabe, { ...vorbereitung, zeilen: [], jetzt: null }));
      expect(plan).toMatchObject({ fest: [], vorbereitung });
      expect(starts(plan).a1).toBeLessThan(-120);
    });

    it('am Tag des Essens steht fest, was am Vortag geschah, auch wenn sich danach etwas ändert', async () => {
      const menue = await mitVortag();
      jest.setSystemTime(new Date(2027, 0, 9, 10, 0));
      await zeige(menue);
      await ziehe(block('Gemüse schneiden'), 30);
      expect(meldung()).toContain('Das hat schon begonnen und bleibt stehen.');
      expect(saveMenuAblauf).not.toHaveBeenCalled();
      await ziehe(block('Reh würzen'), -30);
      const { a1, b1 } = starts(imKalender(600));
      expect(a1).toBe(vorabend);
      expect(b1).toBe(Math.round((starts(menue.ablauf).b1 - 30) / 5) * 5);
      // Neue Uhrzeiten gibt es nur noch für heute
      await tippe(block('Suppe kochen'));
      expect(within(dialog('Suppe kochen')).getByText(/^Möglich von \d\d:\d\d bis \d\d:\d\d Uhr\.$/)).toBeInTheDocument();
    });

    it('ohne etwas am Vortag zeigt der Kalender am Tag des Essens nur noch diesen', async () => {
      const menue = await mitPlan();
      jest.setSystemTime(new Date(2027, 0, 9, 10, 0));
      await zeige(menue);
      expect(daten()).toEqual([]);
      expect(document.querySelector('.ablauf-kalender-nacht')).toBe(null);
    });

    describe('sind zwei Tage für die Vorbereitung eingestellt', () => {
      const zweiTage = { vorbereitung: { tage: 2, amTag: [] } };
      const vorvorabend = vorabend - 1440;

      it('stehen beide über dem Tag des Essens, dazwischen je eine Nacht', async () => {
        await zeige(await mitPlan(zweiTage));
        expect(daten()).toEqual(['Donnerstag, 7. Januar', 'Freitag, 8. Januar', 'Samstag, 9. Januar']);
        expect(document.querySelectorAll('.ablauf-kalender-nacht')).toHaveLength(2);
        expect(meldung()).toContain('Weiter oben liegen die Tage davor.');
      });

      it('lässt sich ein Schritt über beide Nächte ziehen, und beide Tage bleiben eingestellt', async () => {
        const menue = await mitPlan(zweiTage);
        await zeige(menue);
        const vorher = starts(menue.ablauf);
        await ziehe(block('Gemüse schneiden'), bisZumVorabend(vorher.a1));
        // Dazwischen liegen ein ganzer Tag von 6 bis 22 Uhr und noch eine Nacht
        await ziehe(block('Gemüse schneiden'), -(960 + 60));
        expect(imKalender()).toMatchObject({ ...zweiTage, fest: [{ ...a1AmVortag, von: vorvorabend }] });
        expect(starts(imKalender())).toEqual({ ...vorher, a1: vorvorabend });
        expect(meldung()).toContain('„Gemüse schneiden“ beginnt um 21:00 Uhr (Do., 7. Jan.). Sonst bleibt alles, wie es war.');
      });

      it('stehen im Fenster alle drei Tage zur Wahl, und der nach Mitternacht', async () => {
        await zeige(await mitPlan(zweiTage));
        await tippe(block('Gemüse schneiden'));
        const fenster = within(dialog('Gemüse schneiden'));
        const tag = fenster.getByRole('combobox', { name: 'Tag' });
        expect([...tag.options].map((x) => x.textContent)).toEqual(['Do., 7. Jan.', 'Fr., 8. Jan.', 'Sa., 9. Jan.', 'So., 10. Jan.']);
        await setze(tag, '-2');
        await setze(fenster.getByLabelText('Beginn'), '21:00');
        await tippe(fenster.getByRole('button', { name: 'Übernehmen' }));
        expect(imKalender().fest).toEqual([{ ...a1AmVortag, von: vorvorabend }]);
      });

      it('bleibt am Vorabend nur noch der eine übrig', async () => {
        const menue = await mitPlan(zweiTage);
        jest.setSystemTime(new Date(2027, 0, 8, 10, 0));
        await zeige(menue);
        expect(daten()).toEqual(['Freitag, 8. Januar', 'Samstag, 9. Januar']);
        expect(meldung()).toContain('Weiter oben liegt der Vortag.');
      });
    });
  });

  it('während des Abends bleibt stehen, was begonnen hat, und nichts landet in der Vergangenheit', async () => {
    const menue = await mitPlan();
    const { a1 } = starts(menue.ablauf);
    jest.setSystemTime(new Date(2027, 0, 9, 0, a1 + 5));
    await zeige(menue);
    expect(screen.getByLabelText(`Jetzt ${uhrVon(a1 + 5)} Uhr`)).toBeInTheDocument();
    await ziehe(block('Gemüse schneiden'), -30);
    expect(meldung()).toContain('Das hat schon begonnen und bleibt stehen.');
    await tippe(block('Reh würzen'));
    const fenster = within(dialog('Reh würzen'));
    await setze(fenster.getByLabelText('Beginn'), uhrVon(a1));
    await tippe(fenster.getByRole('button', { name: 'Übernehmen' }));
    expect(fenster.getByRole('alert')).toHaveTextContent(/^Frühestens /);
    expect(saveMenuAblauf).not.toHaveBeenCalled();
  });

  it('ohne Schreibrecht: ansehen ja, ziehen, ändern und hinzufügen nein', async () => {
    await zeige(await mitPlan({ ereignisse: [tisch] }), { darfPlanen: false });
    ['Aufgabe hinzufügen', 'Rückgängig'].forEach((name) => expect(screen.queryByRole('button', { name })).not.toBeInTheDocument());
    expect(meldung()).toBe(null);
    await ziehe(block('Gemüse schneiden'), -30);
    await tippe(block('Gemüse schneiden'));
    expect(within(dialog('Gemüse schneiden')).queryByLabelText('Beginn')).not.toBeInTheDocument();
    expect(ladeGeltendeProfile).not.toHaveBeenCalled();
    expect(saveMenuAblauf).not.toHaveBeenCalled();
  });

  it('lassen sich die Abläufe nicht laden, sagt der Kalender beim Ziehen, warum es nicht geht, und versucht es von selbst wieder', async () => {
    const wecker = jest.spyOn(window, 'setTimeout');
    ladeGeltendeProfile.mockRejectedValue(new Error('offline'));
    await zeige(await mitPlan());
    await ziehe(block('Gemüse schneiden'), -30);
    expect(meldung()).toContain('Die Abläufe der Rezepte sind noch nicht geladen.');
    expect(saveMenuAblauf).not.toHaveBeenCalled();
    ladeGeltendeProfile.mockResolvedValue(profile);
    const [versuche] = wecker.mock.calls.filter(([, ms]) => ms === ERNEUT_MS);
    wecker.mockRestore();
    await act(async () => { versuche[0](); });
    await ziehe(block('Gemüse schneiden'), -30);
    expect(saveMenuAblauf).toHaveBeenCalledTimes(1);
  });

  it('auf Englisch ist alles englisch', async () => {
    await zeige(await mitPlan({ ereignisse: [{ ...tisch, name: '' }] }), {}, { sprache: 'en' });
    ['To do', 'Runs by itself'].forEach((text) => expect(screen.getByText(text)).toBeInTheDocument());
    expect(screen.getByRole('button', { name: /^Task, / })).toBeInTheDocument();
    expect(screen.queryByText(/Läuft|Zu tun|Uhr/)).not.toBeInTheDocument();
  });
});
