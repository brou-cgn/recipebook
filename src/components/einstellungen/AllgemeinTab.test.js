import { fireEvent, render, screen } from '@testing-library/react';
import Fehlergrenze from '../../app/Fehlergrenze';
import { melde } from '../../utils/fehlerMeldung';
import AllgemeinTab from './AllgemeinTab';

jest.mock('../../utils/fehlerMeldung', () => ({ melde: jest.fn() }));

test('„Testfehler auslösen“ lässt die Ansicht abstürzen, und die Fehlergrenze meldet es (Tech-Check M29)', () => {
  erwarteMeldung('Testfehler aus den Einstellungen');
  render(
    <Fehlergrenze onKochbuch={() => {}}>
      <AllgemeinTab werte={{}} setze={() => {}} allRecipes={[]} onOnboardingTestmodeChange={() => {}} onSave={() => {}} />
    </Fehlergrenze>
  );
  fireEvent.click(screen.getByRole('button', { name: 'Testfehler auslösen' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Hier ist etwas schiefgegangen');
  expect(melde).toHaveBeenCalledWith('absturz', expect.objectContaining({ message: 'Testfehler aus den Einstellungen' }));
});
