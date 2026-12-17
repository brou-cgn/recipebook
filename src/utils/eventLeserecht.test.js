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

  it('entspricht der Lese-Regel für Events in firestore.rules', () => {
    // Ändert sich die Regel, muss darfEventLesen mitziehen (sonst abonniert das Menü vergeblich
    // oder gar nicht)
    const regeln = fs.readFileSync(path.join(__dirname, '../../firestore.rules'), 'utf8');
    const block = regeln.slice(regeln.indexOf('match /users/{userId}/events/{eventId}'));
    expect(block.split('\n').find((zeile) => zeile.includes('allow read')).trim())
      .toBe('allow read: if isAuthenticated() && (request.auth.uid == userId || isAdmin());');
  });
});
