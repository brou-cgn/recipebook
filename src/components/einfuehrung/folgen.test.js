import folgenVon from './folgen';
import SEITEN from './seiten';

test('die Folge einer Seite heißt wie die Seite und läuft zuerst', () => {
  Object.keys(SEITEN).forEach((seite) => expect(folgenVon(seite)[0]).toBe(seite));
});

test('jede weitere Folge hat ihre Schritte bei der Seite, und keine steht nur dort: Sonst fände die App ihre Schritte nicht, oder sie liefe nie', () => {
  Object.entries(SEITEN).forEach(([seite, { folgen }]) => {
    expect(folgenVon(seite).slice(1).sort()).toEqual(Object.keys(folgen || {}).sort());
  });
});

test('kein Name kommt zweimal vor, und alle passen in die Liste am Profil (höchstens 50 Einträge, firestore.rules)', () => {
  const namen = Object.keys(SEITEN).flatMap(folgenVon);
  expect(new Set(namen).size).toBe(namen.length);
  expect(namen.length).toBeLessThanOrEqual(50);
});

describe('eine Folge, die an einer Berechtigung hängt (regeln.md R8)', () => {
  test('steht nur an, wenn die Rolle die Funktion hat', () => {
    expect(folgenVon('chefkoch', { follow: true })).toEqual(['chefkoch', 'chefkoch-netzwerk']);
    expect(folgenVon('chefkoch', { follow: false })).toEqual(['chefkoch']);
    expect(folgenVon('chefkoch', {})).toEqual(['chefkoch']);
  });

  test('ohne Mitglied zählen alle Folgen der Seite: Einstellungen und Sichtprüfung kennen jede', () => {
    expect(folgenVon('chefkoch')).toEqual(['chefkoch', 'chefkoch-netzwerk']);
  });

  test('die übrigen Folgen hängen an keiner Berechtigung', () => {
    expect(folgenVon('rezeptansicht', {})).toEqual(folgenVon('rezeptansicht'));
  });
});
