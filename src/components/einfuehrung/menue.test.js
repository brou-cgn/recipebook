import fs from 'fs';
import path from 'path';
import { schritteFuer } from './seiten';
import einfuehrungTexte from '../../i18n/texte/einfuehrung';

const kontext = (currentUser = {}) => ({ currentUser, listen: [], menues: [] });
const MENUE = `
  <div class="hamburger-dropdown" data-einfuehrung="menue">
    <button class="menu-item">Kochschule</button>
    <button class="menu-item" data-einfuehrung="menue-kurzbefehl">Kurzbefehl installieren</button>
    <button class="menu-item">Abmelden</button>
  </div>`;
const eintrag = () => document.querySelector('[data-einfuehrung="menue-kurzbefehl"]');

beforeEach(() => {
  document.body.innerHTML = MENUE;
});

afterEach(() => {
  document.body.innerHTML = '';
});

test('fünf Schritte: der Eintrag, drei Bildschirmfotos, wieder der Eintrag', () => {
  const schritte = schritteFuer('menue', kontext());
  expect(schritte.map((s) => s.text)).toEqual(['menueKurzbefehl', 'menueSeite', 'menueApp', 'menueSchluessel', 'menueInstallieren']);
  expect(schritte.map((s) => Boolean(s.bild))).toEqual([false, true, true, true, false]);
});

test('nur wer den Eintrag im Menü hat: Ohne ihn (kein Apple-Gerät, kein Recht auf Kurzbefehle) gibt es keinen Schritt', () => {
  eintrag().remove();
  expect(schritteFuer('menue', kontext())).toEqual([]);
});

test('wer schon einen Kurzbefehl-Schlüssel hat, bekommt keinen Schritt: Er hat den Kurzbefehl eingerichtet', () => {
  expect(schritteFuer('menue', kontext({ shortcutTokenEnabled: true }))).toEqual([]);
});

test('der erste Tipp auf den Eintrag zählt nur, erst der letzte löst aus und beendet die Einführung', () => {
  const schritte = schritteFuer('menue', kontext());
  const [erster] = schritte;
  const letzter = schritte[schritte.length - 1];

  expect(erster.ziel()).toBe(eintrag());
  expect(erster).toMatchObject({ ereignis: 'click', ohneWirkung: true });
  expect(erster.verlaesst).toBeUndefined();

  expect(letzter.ziel()).toBe(eintrag());
  expect(letzter).toMatchObject({ ereignis: 'click', verlaesst: true });
  expect(letzter.ohneWirkung).toBeUndefined();
});

test('die beiden Schritte am Eintrag nennen das aufgeklappte Menü: Darin holt die Einführung den Eintrag ins Bild', () => {
  const schritte = schritteFuer('menue', kontext());
  const menue = document.querySelector('.hamburger-dropdown');
  expect(schritte[0].innerhalb(eintrag())).toBe(menue);
  expect(schritte[4].innerhalb(eintrag())).toBe(menue);
  expect(schritte.slice(1, 4).every((schritt) => !schritt.innerhalb)).toBe(true);
});

describe('die drei Bildschirmfotos', () => {
  const fotos = () => schritteFuer('menue', kontext()).filter((s) => s.bild).map((s) => s.bild);

  test('liegen dort, wo die Schritte sie suchen (public/ kommt unverändert ins Hosting)', () => {
    expect(fotos().map((foto) => foto.src)).toEqual([
      '/einfuehrung/kurzbefehl-1.webp',
      '/einfuehrung/kurzbefehl-2.webp',
      '/einfuehrung/kurzbefehl-3.webp',
    ]);
    fotos().forEach((foto) => {
      expect(fs.existsSync(path.join(__dirname, '../../../public', foto.src))).toBe(true);
    });
  });

  test('die Stelle des Knopfs liegt im Foto, mit Platz für den Rahmen', () => {
    fotos().forEach(({ breite, hoehe, stelle }) => {
      expect(stelle.x).toBeGreaterThan(20);
      expect(stelle.y).toBeGreaterThan(20);
      expect(stelle.x + stelle.w).toBeLessThan(breite - 20);
      expect(stelle.y + stelle.h).toBeLessThan(hoehe - 20);
    });
  });

  test('jedes hat einen Text für Vorlesehilfen, in jeder Sprache', () => {
    fotos().forEach(({ alt }) => {
      ['de', 'en', 'fr'].forEach((sprache) => expect(einfuehrungTexte[sprache][alt]).toBeTruthy());
    });
  });

  // Entscheidung des Eigentümers vom 01.01.2027 („Deutsche Fotos“): Wie die Knöpfe auf einem englischen oder französischen iPhone
  // heißen, ist nicht geprüft
  test('zeigen ein deutsches iPhone: Auf Englisch und Französisch nennen ihre Sätze keinen Knopf beim Namen', () => {
    ['menueSeite', 'menueApp', 'menueSchluessel'].forEach((text) => {
      expect(einfuehrungTexte.de[text]).toMatch(/„Kurzbefehl (erhalten|konfigurieren|hinzufügen)“/);
      expect(einfuehrungTexte.en[text]).toMatch(/blue button/);
      expect(einfuehrungTexte.fr[text]).toMatch(/bouton bleu/);
      ['en', 'fr'].forEach((sprache) => expect(einfuehrungTexte[sprache][text]).not.toMatch(/Kurzbefehl/));
    });
  });
});
