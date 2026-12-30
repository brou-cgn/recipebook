import fs from 'fs';
import path from 'path';
import { leseQuellen } from '../../scripts/stilGrenzen';

// Der Hinweis „… entfernt · Rückgängig“ schwebt unten in der Mitte. Am Handy liegt dort die untere
// Navigation auf derselben Ebene (--z-bar) und wird später gezeichnet: Ohne ihren Versatz
// verschwand der Hinweis dahinter, „Rückgängig“ ließ sich weder lesen noch antippen (aufgefallen am
// 25.11.2026 beim Entfernen eines Druckformats, betraf alle Bereiche mit unterer Navigation).
describe('UndoSnackbar CSS', () => {
  const read = (...parts) => fs.readFileSync(path.join(__dirname, ...parts), 'utf8');
  const css = read('UndoSnackbar.css').replace(/\/\*[\s\S]*?\*\//g, '');
  const rule = css.match(/\.undo-snackbar\s*\{([\s\S]*?)\}/)[1];
  const bottom = rule.match(/bottom:\s*([^;]+);/)[1];
  // Ebene einer Regel als Zahl, die Tokens aus tokens.css aufgelöst
  const ebene = (text, klasse) => {
    const wert = text.match(new RegExp(`\\.${klasse}\\s*\\{[^}]*?z-index:\\s*([^;]+);`))[1];
    const [, token, mehr = 0] = wert.match(/var\((--z-[\w-]+)\)(?: \+ (\d+))?/);
    return Number(read('..', 'tokens.css').match(new RegExp(`${token}:\\s*(\\d+);`))[1]) + Number(mehr);
  };

  test('steht über der unteren Navigation und über der Rezeptleiste des Kochmodus', () => {
    expect(bottom).toContain('var(--bottom-nav-offset, 0px)');
    expect(bottom).toContain('var(--cooking-dock-offset, 0px)');
  });

  test('hält nur dort Abstand zur unteren Navigation, wo es sie gibt: nicht am Rechner, am Tablet und am quer gehaltenen Handy', () => {
    const app = read('..', 'App.css').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(app).toMatch(/^\.App \{[^}]*--bottom-nav-height: 0px;/);
    expect(app).toMatch(/@media \(max-width: 768px\) \{\s*\.App \{\s*--bottom-nav-height: calc\(/);
    expect(read('BottomNavigation.css')).toMatch(/@media \(max-width: 768px\) \{\s*\.bottom-navigation \{\s*display: flex;/);
  });

  test('„… läuft im Hintergrund“ steht über dem Ablauf eines Menüs, aus dem jemand gekocht hat, und unter dessen Fenstern', () => {
    const hinweis = ebene(css, 'undo-snackbar--ueber-ablauf');
    expect(hinweis).toBeGreaterThan(ebene(read('MenueAblauf.css'), 'menue-ablauf'));
    expect(hinweis).toBeLessThan(ebene(read('UntenSheet.css'), 'unten-sheet-root'));
    expect(read('..', 'contexts', 'CookingSessionContext.js')).toMatch(/<UndoSnackbar[^>]*\n\s*ueberAblauf\n/);
  });

  test('der Hinweis der App (HinweisAnzeige) liegt über den Dialogen, aber unter dem Wecker des Kochmodus', () => {
    const hinweis = ebene(css, 'undo-snackbar--ueber-allem');
    expect(hinweis).toBeGreaterThan(ebene(read('ConfirmDialog.css'), 'confirm-dialog-overlay'));
    expect(hinweis).toBeLessThan(ebene(read('CookingAlarmModal.css'), 'alarm-modal-overlay'));
    expect(read('..', 'index.js')).toMatch(/<\/?App \/>[\s\S]*<HinweisAnzeige \/>/);
  });

  test('die Leisten neben .App kennen die untere Navigation über den body, mit denselben Maßen wie App.css', () => {
    const app = read('..', 'App.css');
    const hoehe = `calc(${app.match(/--bottom-nav-min-height: ([^;]+);/)[1]} + ${app.match(/--bottom-nav-total-vertical-padding: ([^;]+);/)[1].replace(/^\./, '0.')} + env(safe-area-inset-bottom, 0px))`;
    expect(css).toContain(`body:has(.bottom-navigation:not(.bottom-navigation--hidden)) {\n    --bottom-nav-offset: ${hoehe};`);
  });

  test('der Hinweis der App rückt über ein laufendes „Rückgängig“', () => {
    expect(css).toMatch(/body:has\(\.undo-snackbar:not\(\.undo-snackbar--ueber-allem\)\) \.undo-snackbar--ueber-allem \{[^}]*margin-bottom: 76px;/);
  });

  test('steht am Handy über „Abbrechen“ und „Speichern“ der Formulare und stapelt sich nach oben', () => {
    expect(bottom).toContain('var(--undo-abstand, 0px)');
    expect(bottom).toContain('var(--undo-platz, 0)');
    // Der Hinweis der App und ihr eigenes „Rückgängig“ liegen nicht im Formular, deshalb steht der Abstand am body
    [['RecipeForm.css', 'recipe-form-container'], ['MenuForm.css', 'menu-form-container'], ['EventsPage.css', 'events-page-container']].forEach(([datei, ansicht]) => {
      expect(read(datei)).toMatch(new RegExp(`@media \\(max-width: 768px\\) \\{\\s*body:has\\(\\.${ansicht}\\) \\{\\s*--undo-abstand: calc\\(\\d+px \\+ env\\(safe-area-inset-bottom, 0px\\)\\);`));
    });
  });

  test('das der App liegt nicht auf dem einer Ansicht: nach dem Verlassen eines Formulars stünden sonst beide an derselben Stelle', () => {
    expect(css).toMatch(/\.App:has\(> :not\(\.undo-snackbar\) \.undo-snackbar\) > \.undo-snackbar \{\s*margin-bottom: 76px;/);
    // Und nicht auf „Löschen“ und „Bearbeiten“ in Rezept und Menü
    expect(css).toMatch(/body:has\(\.recipe-detail-container, \.menu-detail-container[^)]*\) :is\(#root, \.App\) > \.undo-snackbar \{\s*--undo-abstand: calc\(92px /);
    // Beide Regeln gelten nur, wenn es direkt in .App steht
    expect(read('..', 'app', 'Hauptapp.js')).toMatch(/<UndoLeisten banners=\{eingaben\.banners\}[^>]*\/>\n\s*<\/div>\n\s*<\/CookingSessionProvider>/);
  });

  test('gibt es nur einmal: Keine Ansicht baut eine eigene Leiste (UndoLeisten für mehrere)', () => {
    const quellen = leseQuellen(path.join(__dirname, '..'));
    const eigene = Object.keys(quellen).filter((datei) => /className=[^>]*undo-snackbar/.test(quellen[datei]));
    expect(eigene).toEqual(['components/UndoSnackbar.js']);
  });

  test('liegt nicht auf den runden Knöpfen der Übersichten: Ihre Klassen gibt es noch', () => {
    const quellen = Object.values(leseQuellen(path.join(__dirname, '..'))).join('\n');
    const regeln = [...css.matchAll(/([^{}]+)\{\s*--undo-abstand/g)]
      .flatMap(([, regel]) => [...regel.matchAll(/body:has\(([^)]+)\)/g)]).flatMap(([, klassen]) => klassen.split(', '));
    expect(regeln).toEqual(expect.arrayContaining(['.add-icon-button', '.recipe-detail-container', '.group-edit-fab-button']));
    expect(regeln.filter((klasse) => !quellen.includes(klasse.slice(1)))).toEqual([]);
  });

  test('wer einen Fehler meldet, sagt es der Leiste auch: sonst stünde dort das Symbol eines Hinweises', () => {
    const quellen = leseQuellen(path.join(__dirname, '..'));
    const ohneArt = Object.keys(quellen).flatMap((datei) => quellen[datei].split('\n')
      .filter((zeile) => /zeigeHinweis\((?=.*fehl)/i.test(zeile) && !/art: [^,}]*'fehler'/.test(zeile))
      .map((zeile) => `${datei}: ${zeile.trim()}`));
    expect(ohneArt).toEqual([]);
  });

  test('die beiden Versätze gibt es unter diesen Namen: Hauptapp.js und CookingSessionDock.js setzen sie', () => {
    expect(read('..', 'app', 'Hauptapp.js')).toContain("'--bottom-nav-offset'");
    expect(read('CookingSessionDock.js')).toContain("'--cooking-dock-offset'");
  });
});
