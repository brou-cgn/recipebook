/** Was ist Vorbereitung, und was gehört zum Abend? */
import { schrittImRezept, vorbereitungIm, vorbereitungVon } from './vorbereitung';
import { ab } from './__fixtures__/profil';

const mitStufe = (id, stufe, nach = [], mehr = {}) => ab(id, id, 10, 'hand', nach, 0, { stufe, ...mehr });
const von = (...rezepte) => [...vorbereitungVon(rezepte)].sort();

describe('vorbereitungVon', () => {
  it('was bis zum Abend stehen darf, und alles, was davor nötig ist', () => {
    const suppe = { id: 'suppe', abschnitte: [mitStufe('s1', 'kuehl'), mitStufe('s2', 'sofort', ['s1']), mitStufe('s3', 'vortag', ['s2']), mitStufe('s4', 'kurz', ['s3']), mitStufe('s5', 'bereit', ['s4'])] };
    // Andünsten (s2) geht nicht weit im Voraus, die fertige Suppe (s3) schon
    expect(von(suppe)).toEqual(['suppe|s1', 'suppe|s2', 'suppe|s3']);
  });

  it('auch über verlinkte Rezepte: Steht der Teller vorher, ist alles darin vorbereitet', () => {
    const fond = { id: 'fond', abschnitte: [mitStufe('f1', 'sofort'), mitStufe('f2', 'kurz', ['f1'])] };
    const sauce = (stufe) => ({ id: 'sauce', abschnitte: [mitStufe('s1', stufe, [], { rezepte: ['fond', 'nicht im Plan'] })] });
    expect(von(fond, sauce('vortag'))).toEqual(['fond|f1', 'fond|f2', 'sauce|s1']);
    expect(von(fond, sauce('sofort'))).toEqual([]);
  });

  it('ohne Wartestufe zählen `vorab` und mehr als anderthalb Stunden', () => {
    const alt = (id, wartet, mehr) => ab(id, id, 10, 'hand', [], wartet, mehr);
    expect(von({ id: 'a', abschnitte: [alt('x', 90), alt('y', 91), alt('z', 5, { vorab: true })] })).toEqual(['a|y', 'a|z']);
  });
});

describe('vorbereitungIm', () => {
  it('rechnet für den Planer aus den Profilen und liest im gespeicherten Plan, was dort steht', () => {
    const abschnitte = [mitStufe('s1', 'kuehl'), mitStufe('s2', 'sofort', ['s1'])];
    expect([...vorbereitungIm({ gaenge: [{ gerichte: [{ id: 'a', abschnitte }] }], verlinkt: [{ id: 'b', abschnitte }] })]).toEqual(['a|s1', 'b|s1']);
    const gespeichert = { gaenge: [{ gerichte: ['a'] }], rezepte: { a: { abschnitte: { s1: { vorarbeit: true }, s2: {} } } } };
    expect([...vorbereitungIm(gespeichert)]).toEqual([schrittImRezept({ gericht: 'a', abschnitt: 's1' })]);
    // Pläne bis Version 10 sagen dazu nichts
    expect(vorbereitungIm({ gaenge: [], rezepte: { a: { abschnitte: { s1: {}, s2: {} } } } }).size).toBe(0);
  });
});
