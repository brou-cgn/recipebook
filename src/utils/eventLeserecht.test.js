import fs from 'fs';
import path from 'path';
import { darfEventLesen } from './eventLeserecht';

describe('darfEventLesen', () => {
  it('erlaubt dem Besitzer und Admins das Lesen, sonst niemandem', () => {
    expect(darfEventLesen({ id: 'u1', role: 'edit' }, 'u1')).toBe(true);
    expect(darfEventLesen({ id: 'admin', role: 'admin' }, 'u1')).toBe(true);
    expect(darfEventLesen({ id: 'u2', role: 'edit' }, 'u1')).toBe(false);
    expect(darfEventLesen({ id: 'u2', role: 'read' }, 'u1')).toBe(false);
    expect(darfEventLesen(null, 'u1')).toBe(false);
    expect(darfEventLesen({ id: 'u1' }, null)).toBe(false);
  });

  it.each([
    ['Events (darfEventLesen)', 'match /users/{userId}/events/{eventId}'],
    ['Gästeprofile (darfGaesteLesen)', 'match /guests/{userId}/profiles/{guestId}'],
  ])('entspricht der Lese-Regel in firestore.rules: %s', (_name, sammlung) => {
    // Ändert sich die Regel, muss die Funktion mitziehen (sonst abonniert das Menü vergeblich oder gar nicht)
    const regeln = fs.readFileSync(path.join(__dirname, '../../firestore.rules'), 'utf8');
    expect(regeln).toContain(sammlung);
    const block = regeln.slice(regeln.indexOf(sammlung));
    expect(block.split('\n').find((zeile) => zeile.includes('allow read')).trim())
      .toBe('allow read: if isAuthenticated() && (request.auth.uid == userId || isAdmin());');
  });
});
