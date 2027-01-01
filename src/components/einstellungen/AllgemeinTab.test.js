import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import Fehlergrenze from '../../app/Fehlergrenze';
import { melde } from '../../utils/fehlerMeldung';
import { zeigeHinweis } from '../../utils/hinweis';
import { vergissEinfuehrungen } from '../../utils/userManagement';
import AllgemeinTab from './AllgemeinTab';

jest.mock('../../utils/fehlerMeldung', () => ({ melde: jest.fn() }));
jest.mock('../../utils/hinweis', () => ({ zeigeHinweis: jest.fn() }));
jest.mock('../../utils/userManagement', () => ({ vergissEinfuehrungen: jest.fn() }));

describe('„Einführungen für mich wieder zeigen“ (Onboarding in der App)', () => {
  const aendereNutzer = jest.fn();
  const oeffne = () => render(
    <AllgemeinTab
      werte={{}}
      setze={() => {}}
      allRecipes={[]}
      onOnboardingTestmodeChange={() => {}}
      einfuehrungTexte={{}}
      onEinfuehrungTexteChange={() => {}}
      currentUser={{ id: 'admin-1' }}
      aendereNutzer={aendereNutzer}
      onSave={() => {}}
    />
  );
  const knopf = () => screen.getByRole('button', { name: 'Einführungen für mich wieder zeigen' });

  test('vergisst für das eigene Konto, welche gesehen sind: am Profil und sofort in der App', async () => {
    vergissEinfuehrungen.mockResolvedValue();
    oeffne();
    fireEvent.click(knopf());
    await waitFor(() => expect(aendereNutzer).toHaveBeenCalledWith({ einfuehrungenGesehen: [] }));
    expect(vergissEinfuehrungen).toHaveBeenCalledWith('admin-1');
    expect(zeigeHinweis).toHaveBeenCalledWith(expect.stringContaining('erscheinen für dich wieder'), { art: 'fertig' });
    await waitFor(() => expect(knopf()).toBeEnabled());
  });

  test('scheitert das Speichern, bleibt in der App alles, wie es war, und ein Hinweis sagt es', async () => {
    const fehler = new Error('offline');
    vergissEinfuehrungen.mockRejectedValue(fehler);
    const meldung = jest.spyOn(console, 'error').mockImplementation(() => {});
    oeffne();
    fireEvent.click(knopf());
    await waitFor(() => expect(zeigeHinweis).toHaveBeenCalledWith(expect.stringContaining('nicht geklappt'), { art: 'fehler' }));
    expect(aendereNutzer).not.toHaveBeenCalled();
    expect(meldung).toHaveBeenCalledWith('Einführungen nicht zurückgesetzt:', fehler);
    meldung.mockRestore();
  });
});

test('„Testfehler auslösen“ lässt die Ansicht abstürzen und lädt ein Bild, das die Richtlinie nicht erlaubt (Tech-Check M29, M5)', () => {
  const bild = {};
  jest.spyOn(window, 'Image').mockImplementation(() => bild);
  erwarteMeldung('Testfehler aus den Einstellungen');
  render(
    <Fehlergrenze onKochbuch={() => {}}>
      <AllgemeinTab werte={{}} setze={() => {}} allRecipes={[]} onOnboardingTestmodeChange={() => {}} einfuehrungTexte={{}} onSave={() => {}} />
    </Fehlergrenze>
  );
  fireEvent.click(screen.getByRole('button', { name: 'Testfehler auslösen' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Hier ist etwas schiefgegangen');
  expect(melde).toHaveBeenCalledWith('absturz', expect.objectContaining({ message: 'Testfehler aus den Einstellungen' }));
  expect(bild.src).toBe('https://testfehler.invalid/bild.png');
  window.Image.mockRestore();
});
