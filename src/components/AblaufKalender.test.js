/**
 * Kalender im Ablauf: ziehen, Fenster zu einem Schritt und einem eigenen Ereignis, rückgängig. Ohne Layout (jsdom) zählt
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
import { ladeGeltendeProfile } from '../utils/ablaufprofil/laden';
import { saveMenuAblauf } from '../utils/menuFirestore';

jest.mock('../utils/ablaufprofil/laden', () => ({ ladeGeltendeProfile: jest.fn() }));
jest.mock('../utils/ablaufprofil/callables', () => ({ schaetzeAblaufprofile: jest.fn() }));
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
      if (art !== 'spielraum') await mockBremse.kalender;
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
const profile = new Map(Object.entries(abschnitte).map(([id, liste]) => [id, { teil: 'ki', abschnitte: liste }]));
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
function Ansicht({ menue, darfPlanen = true, schmal = false, offen = true }) {
  const ablauf = useMenueAblauf({ menu: menue, recipes, darfPlanen, offenAnsicht: offen });
  return offen && <MenueAblauf menu={menue} recipes={recipes} ablauf={ablauf} darfPlanen={darfPlanen} schmal={schmal} onZeiten={() => {}} onClose={onClose} />;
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
/** Der zuletzt gespeicherte Plan; jeder muss vor dem Prüfer bestehen */
const gespeichert = () => {
  const [id, plan] = saveMenuAblauf.mock.calls[saveMenuAblauf.mock.calls.length - 1];
  expect(id).toBe('m1');
  const dabei = plan.ereignisse.filter((x) => zeile(plan, x.id));
  const eingabe = { ...eingabeVon(plan.personen), fest: plan.fest, ereignisse: ereignisseFuerPlaner(dabei, plan.personen) };
  const zeilen = plan.zeilen.map((z) => (z.zwischendurch ? { ...z, unterbricht: plan.zeilen.find((x) => x !== z && x.von <= z.von && z.von < x.bis && x.art !== 'griff') } : z));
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
const Y = 2000; // weit weg vom Rand, an dem der Kalender mitblättert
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
    expect(meldung()).toContain('Zieh einen Schritt auf eine andere Uhrzeit.');
    expect(saveMenuAblauf).not.toHaveBeenCalled();
  });

  describe('Ziehen', () => {
    it('mit der Maus: Der Planer rechnet nach, die Uhrzeit bleibt fest, der Rest steht still', async () => {
      const menue = await mitPlan();
      await zeige(menue);
      const vorher = starts(menue.ablauf);
      await ziehe(block('Gemüse schneiden'), 1080 - vorher.a1);
      const plan = gespeichert();
      expect(plan).toMatchObject({ version: 3, rechenTage: menue.ablauf.rechenTage, fest: [{ gang: 'g1', gericht: 'a', abschnitt: 'a1', von: 1080 }] });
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

  describe('Eigene Ereignisse', () => {
    const neues = async () => {
      await tippe(knopf('Ereignis'));
      return within(dialog('Neues Ereignis'));
    };

    it('ein Vorschlag genügt: Der Planer sucht die Lücke', async () => {
      const menue = await mitPlan();
      await zeige(menue);
      const fenster = await neues();
      await tippe(fenster.getByRole('button', { name: 'Tisch decken' }));
      expect(fenster.getByLabelText('Was?')).toHaveValue('Tisch decken');
      expect(fenster.queryByRole('button', { name: 'Gäste kommen' })).not.toBeInTheDocument();
      expect(fenster.getByLabelText('Fertig bis')).toHaveValue('19:00');
      expect(fenster.getByRole('button', { name: 'Hinzufügen' })).toHaveFocus();
      await tippe(fenster.getByRole('button', { name: 'Hinzufügen' }));
      const plan = gespeichert();
      expect(plan.ereignisse).toEqual([{ ...tisch, id: expect.any(String) }]);
      const { von, bis } = zeile(plan, plan.ereignisse[0].id);
      expect(bis - von).toBe(20);
      expect(bis).toBeLessThanOrEqual(1140);
      expect(meldung()).toContain(`„Tisch decken“ beginnt um ${uhrVon(von)} Uhr.`);
      expect(knopf(`Tisch decken, ${uhrVon(von)} bis ${uhrVon(bis)} Uhr`)).toBeInTheDocument();
      // Schon vergebene Vorschläge kommen nicht noch einmal
      expect((await neues()).queryByRole('button', { name: 'Tisch decken' })).not.toBeInTheDocument();
    });

    it('zu einer festen Uhrzeit, wenn dort jemand dran ist: Grund und die nächsten freien Zeiten', async () => {
      const menue = await mitPlan({ ereignisse: [telefon] });
      await zeige(menue);
      const fenster = await neues();
      await setze(fenster.getByLabelText('Was?'), 'Geschenke packen');
      await tippe(fenster.getByRole('radio', { name: 'Feste Uhrzeit' }));
      await setze(fenster.getByLabelText('Beginn'), '16:10');
      await tippe(fenster.getByRole('button', { name: '5 Minuten kürzer' }));
      await tippe(fenster.getByRole('button', { name: 'Hinzufügen' }));
      expect(fenster.getByRole('alert')).toHaveTextContent('Um 16:10 Uhr geht es nicht. Da ist schon „Telefonat“ dran.');
      expect(saveMenuAblauf).not.toHaveBeenCalled();
      const [statt] = within(fenster.getByRole('alert')).getAllByRole('button');
      await tippe(statt);
      const { ereignisse, fest } = gespeichert();
      expect(ereignisse).toEqual([telefon, { id: expect.any(String), name: 'Geschenke packen', minuten: 15, personen: 1, von: expect.any(Number), bis: null, unterbrechbar: false }]);
      expect(statt).toHaveTextContent(`${uhrVon(ereignisse[1].von)} Uhr nehmen`);
      expect(fest).toEqual([]);
      expect(screen.queryByRole('dialog', { name: 'Neues Ereignis' })).not.toBeInTheDocument();
    });

    it('gibt es bis dahin keine Lücke, sagt es das Fenster', async () => {
      await zeige(await mitPlan({ ereignisse: [{ ...telefon, von: 480, minuten: 560 }] }));
      const fenster = await neues();
      await setze(fenster.getByLabelText('Fertig bis'), '17:20');
      await tippe(fenster.getByRole('button', { name: 'Hinzufügen' }));
      expect(fenster.getByRole('alert')).toHaveTextContent(/^Bis 17:20 Uhr sind keine 20.Min\. frei\.$/);
    });

    it('was niemanden braucht, hat immer eine feste Uhrzeit und verschiebt nichts', async () => {
      const menue = await mitPlan();
      await zeige(menue);
      const fenster = await neues();
      await tippe(fenster.getByRole('button', { name: 'Gäste kommen' }));
      expect(fenster.queryByRole('radio', { name: 'Lücke suchen' })).not.toBeInTheDocument();
      await tippe(fenster.getByRole('button', { name: 'Hinzufügen' }));
      expect(gespeichert().ereignisse).toEqual([{ id: expect.any(String), name: 'Gäste kommen', minuten: 15, personen: 0, von: 1140, bis: null, unterbrechbar: false }]);
      expect(starts(gespeichert())).toEqual(starts(menue.ablauf));
    });

    it('eine Uhrzeit nach Mitternacht liegt nach dem Essen, nicht am Morgen davor', async () => {
      await zeige(await mitPlan());
      const fenster = await neues();
      await tippe(fenster.getByRole('button', { name: 'Gäste kommen' }));
      expect(fenster.queryByRole('combobox', { name: 'Tag' })).not.toBeInTheDocument();
      await setze(fenster.getByLabelText('Was?'), 'Taxi');
      await setze(fenster.getByLabelText('Beginn'), '00:30');
      expect(fenster.getByRole('combobox', { name: 'Tag' })).toHaveDisplayValue('So., 10. Jan.');
      await tippe(fenster.getByRole('button', { name: 'Hinzufügen' }));
      expect(gespeichert().ereignisse).toEqual([expect.objectContaining({ name: 'Taxi', von: 1470 })]);
      expect(knopf(/^Taxi, .*00:30 bis 00:45 Uhr/)).toBeInTheDocument();
      // Früher am Abend ist wieder derselbe Tag
      await tippe(knopf(/^Taxi, /));
      const nochmal = within(dialog('Taxi'));
      await setze(nochmal.getByLabelText('Beginn'), '22:30');
      await tippe(nochmal.getByRole('button', { name: 'Übernehmen' }));
      expect(gespeichert().ereignisse[0].von).toBe(1350);
    });

    it('ein Klick ins Freie legt es dort an, auf die Viertelstunde', async () => {
      await zeige(await mitPlan());
      const flaeche = block('Gemüse schneiden').parentElement;
      await act(async () => { fireEvent.click(flaeche, { detail: 1, clientY: 68 * PRO_MINUTE }); });
      const fenster = within(dialog('Neues Ereignis'));
      expect(fenster.getByLabelText('Beginn')).toHaveValue('07:00');
      expect(fenster.getByRole('radio', { name: 'Feste Uhrzeit' })).toBeChecked();
    });

    it('ein neuer Name braucht keine neue Rechnung, eine andere Dauer schon', async () => {
      const menue = await mitPlan({ ereignisse: [tisch] });
      await zeige(menue);
      await tippe(block('Tisch decken'));
      let fenster = within(dialog('Tisch decken'));
      await setze(fenster.getByLabelText('Was?'), ' Tafel eindecken ');
      await tippe(fenster.getByRole('button', { name: 'Übernehmen' }));
      expect(gespeichert()).toMatchObject({ ereignisse: [{ ...tisch, name: 'Tafel eindecken' }], zeilen: menue.ablauf.zeilen });
      await tippe(block('Tafel eindecken'));
      fenster = within(dialog('Tafel eindecken'));
      await tippe(fenster.getByRole('button', { name: '5 Minuten länger' }));
      await tippe(fenster.getByRole('button', { name: 'Übernehmen' }));
      const { von, bis } = zeile(gespeichert(), 'x1');
      expect(bis - von).toBe(25);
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

    it('ebenso im Fenster zu einem Ereignis, das dabei offen bleibt', async () => {
      const naechster = await zeige(await mitPlan());
      await tippe(knopf('Ereignis'));
      const fenster = within(dialog('Neues Ereignis'));
      await tippe(fenster.getByRole('button', { name: 'Tisch decken' }));
      const weiter = bremse();
      await tippe(fenster.getByRole('button', { name: 'Hinzufügen' }));
      await naechster(await vomAnderen({ ereignisse: [telefon] }));
      await weiter();
      expect(fenster.getByRole('alert')).toHaveTextContent('Der Ablauf hat sich inzwischen geändert');
      expect(saveMenuAblauf).not.toHaveBeenCalled();
      mockBremse.kalender = null;
      await tippe(fenster.getByRole('button', { name: 'Hinzufügen' }));
      expect(gespeichert().ereignisse).toEqual([telefon, expect.objectContaining({ name: 'Tisch decken' })]);
    });

    it('eine angebotene Uhrzeit gehört zu dem Plan, zu dem sie angeboten wurde', async () => {
      const naechster = await zeige(await mitPlan({ ereignisse: [telefon] }));
      await tippe(knopf('Ereignis'));
      const fenster = within(dialog('Neues Ereignis'));
      await tippe(fenster.getByRole('radio', { name: 'Feste Uhrzeit' }));
      await setze(fenster.getByLabelText('Beginn'), '16:10');
      await tippe(fenster.getByRole('button', { name: 'Hinzufügen' }));
      const [statt] = fenster.getAllByRole('button', { name: /nehmen$/ });
      await naechster(await vomAnderen({ ereignisse: [telefon, tisch] }));
      await tippe(statt);
      expect(saveMenuAblauf).not.toHaveBeenCalled();
      expect(fenster.getByRole('alert')).toHaveTextContent('Der Ablauf hat sich inzwischen geändert');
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
    it('behält Uhrzeiten und Ereignisse; „lösen“ gibt nur die Uhrzeiten frei', async () => {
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
    ['Ereignis', 'Rückgängig'].forEach((name) => expect(screen.queryByRole('button', { name })).not.toBeInTheDocument());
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

  it('auf dem Handy: ein Knopf für den Maßstab, das Ereignis als Symbol, Rückgängig erst, wenn es etwas gibt', async () => {
    const menue = await mitPlan();
    await zeige(menue, { schmal: true });
    expect(screen.queryByRole('button', { name: 'Rückgängig' })).not.toBeInTheDocument();
    expect(knopf('Ereignis hinzufügen')).toBeInTheDocument();
    const hoehe = () => block('Reh braten').style.height;
    const vorher = hoehe();
    await tippe(knopf('Maßstab ändern'));
    expect(hoehe()).not.toBe(vorher);
    await ziehe(block('Gemüse schneiden'), -30);
    expect(document.querySelector('.ablauf-kalender-werkzeuge')).toContainElement(screen.getAllByRole('button', { name: 'Rückgängig' })[0]);
  });

  it('auf Englisch ist alles englisch', async () => {
    await zeige(await mitPlan({ ereignisse: [{ ...tisch, name: '' }] }), {}, { sprache: 'en' });
    ['To do', 'Runs by itself'].forEach((text) => expect(screen.getByText(text)).toBeInTheDocument());
    expect(screen.getByRole('button', { name: /^Event, / })).toBeInTheDocument();
    expect(screen.queryByText(/Läuft|Zu tun|Uhr/)).not.toBeInTheDocument();
  });
});
