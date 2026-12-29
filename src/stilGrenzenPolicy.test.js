/**
 * Wie ein Bildschirm aussieht, darf nicht davon abhängen, welcher vorher offen war (Tech-Check D13): Eine Stildatei, die erst mit ihrer
 * Ansicht nachgeladen wird, gestaltet nur, was zu dieser Ansicht gehört. Verlässt sich umgekehrt eine Ansicht auf die Stildatei einer
 * anderen, ist sie ungestaltet, bis jene einmal offen war; so stand das Symbol des Löschknopfs einer Liste einmal in voller Größe da.
 * Wie das gerechnet wird, steht in scripts/stilGrenzen.js.
 *
 * Schlägt der Test an, hilft eins von beiden:
 * - Die Regel gehört nur der eigenen Ansicht: deren äußerste Klasse davor, `:where(.recipe-form-container) .form-group`. :where() zählt
 *   nicht zum Gewicht der Regel, an der Reihenfolge innerhalb der Ansicht ändert sich also nichts.
 * - Mehrere Ansichten brauchen dieselbe Gestaltung: ein gemeinsamer Baustein, der seine Stildatei selbst importiert.
 */
const path = require('path');
const { leseQuellen, stilGrenzen } = require('../scripts/stilGrenzen');

const ERLAUBT = {
  // Hebt die runden Knöpfe über die KI-Eingabe. Die Klasse tragen sie nur, solange das Fenster offen ist, das diese Datei mitbringt.
  'components/RecipeVersionDescribe.css': [
    '.new-version-fab-button.version-describing', '.edit-fab-button.version-describing', '.save-fab-button.version-describing',
  ],
};

const quellen = leseQuellen(__dirname);

test('keine Ansicht gestaltet eine andere mit', () => {
  const funde = stilGrenzen(quellen);
  const erlaubt = ({ datei, selektor }) => ERLAUBT[datei]?.includes(selektor);

  expect(funde.filter((fund) => !erlaubt(fund)).map(({ datei, selektor, trifft }) => `${path.basename(datei)}: ${selektor} trifft ${trifft.join(', ')}`))
    .toEqual([]);
  expect(funde.filter(erlaubt)).toHaveLength(Object.values(ERLAUBT).flat().length);
});

test('jede Animation ist nur einmal definiert, sonst gilt die zuletzt geladene', () => {
  const namen = Object.keys(quellen).filter((datei) => datei.endsWith('.css'))
    .flatMap((datei) => [...quellen[datei].matchAll(/@keyframes\s+([\w-]+)/g)].map((treffer) => treffer[1]));
  expect(namen.length).toBeGreaterThan(20);
  expect(namen.filter((name, i) => namen.indexOf(name) !== i)).toEqual([]);
});

describe('stilGrenzen', () => {
  const ansicht = (name, inhalt) => `import './${name}.css'; import Knopf from './Knopf'; export default () => ${inhalt};`;
  const app = {
    'index.js': "import './App.css'; import './Leiste'; const A = lazy(() => import('./A')); const B = lazy(() => import('./B'));",
    'App.css': '.knopf { color: red; }',
    'Leiste.js': 'export default () => <div className="leiste" />;',
    'Knopf.js': 'export default ({ gross }) => <button className={`knopf${gross ? " knopf--gross" : ""}`} />;',
    'A.js': ansicht('A', '<div className="a"><p className="feld"><input /></p></div>'),
    'B.js': ansicht('B', '<div className="b"><p className="feld"><input /></p><i className={`stufe-${s}`} /></div>'),
    'A.css': '', 'B.css': '',
  };
  const funde = (css) => stilGrenzen({ ...app, ...css }).map(({ datei, selektor, trifft }) => [datei, selektor, trifft]);

  test('nennt Regeln für Klassen, die auch eine andere Ansicht trägt', () => {
    expect(funde({ 'A.css': '.feld, .a .feld { margin: 0 } @media print { .feld input:focus { color: red } }' })).toEqual([
      ['A.css', '.feld', ['B.js']], ['A.css', '.feld input:focus', ['B.js']],
    ]);
    expect(funde({ 'A.css': '.stufe-hoch { margin: 0 }' })).toEqual([['A.css', '.stufe-hoch', ['B.js']]]);
  });

  test('nennt Regeln für Bausteine, die schon beim Start da sind, und für alles', () => {
    expect(funde({ 'B.css': '.leiste { color: red } .knopf--gross { color: red } body { margin: 0 }' })).toEqual([
      ['B.css', '.leiste', ['Leiste.js']], ['B.css', '.knopf--gross', ['Knopf.js']], ['B.css', 'body', ['index.js', 'A.js']],
    ]);
  });

  test('lässt gelten, was an der eigenen Ansicht, einer ID oder einem Zustand der Seite hängt', () => {
    expect(funde({
      'A.css': ':where(.a) .feld { margin: 0 } .a > .leiste { margin: 0 } #a-import { color: red } :root[data-wechsel] * { color: red } '
        + '@keyframes a-ein { from { opacity: 0 } }',
    })).toEqual([]);
  });

  test('eine Stildatei, die beide Ansichten laden, darf beide gestalten', () => {
    const gemeinsam = { 'Feld.css': '.feld { margin: 0 }', 'A.js': `import './Feld.css'; ${app['A.js']}`, 'B.js': `import './Feld.css'; ${app['B.js']}` };
    expect(funde(gemeinsam)).toEqual([]);
    expect(funde({ ...gemeinsam, 'B.js': app['B.js'] })).toEqual([['Feld.css', '.feld', ['B.js']]]);
  });

  test('ein Fenster, das nur aus einer Ansicht aufgeht, darf sich auf deren Stildatei verlassen', () => {
    const fenster = {
      'A.js': `${app['A.js']} const F = lazy(() => import('./F'));`, 'A.css': '.fenster-titel { margin: 0 }', 'F.js': 'export default () => <h2 className="fenster-titel" />;',
    };
    expect(funde(fenster)).toEqual([]);
    expect(funde({ ...fenster, 'B.js': `${app['B.js']} const F = lazy(() => import('./F'));` })).toEqual([['A.css', '.fenster-titel', ['F.js']]]);
  });
});
