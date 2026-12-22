import { findeAuswege } from './auswege';
import { planeAblauf } from './planer';
import { pruefePlan } from './pruefer';
import { ab, gericht, uhr } from './__fixtures__/profil';
import { festmenue, pizzaabend, pizzaRezepte, wildmenue } from './__fixtures__/testmenues';

/** Plant, erwartet eine Absage und rechnet jeden Ausweg nach. */
const suche = (eingabe) => {
  const absage = planeAblauf(eingabe);
  expect(absage.ok).toBe(false);
  const auswege = findeAuswege(eingabe, absage);
  for (const ausweg of auswege) {
    if (!ausweg.eingabe.gaenge.some((gang) => gang.gerichte.length > 0)) continue;
    const plan = planeAblauf(ausweg.eingabe);
    expect(plan.ok).toBe(true);
    expect(pruefePlan({ ...ausweg.eingabe, zeilen: plan.zeilen, hinweise: plan.hinweise })).toEqual([]);
  }
  return auswege.map(({ schritte }) => schritte);
};
const gang = (id, zeit, gerichte) => ({ id, art: id, beginn: uhr(zeit), gerichte });
const ruehren = [ab('a', 'Rühren', 20, 'hand+herd', [], 0)];
const arten = (auswege) => auswege.map((schritte) => schritte.map(({ art }) => art).join('+'));

it('nennt beim Reh am selben Tag, wann man hätte anfangen müssen, und den Tausch', () => {
  const auswege = suche({ gaenge: wildmenue(), fruehestens: uhr('9:00') });
  expect(auswege).toEqual([
    [{ art: 'frueher_anfangen', ab: expect.any(Number) }],
    [{ art: 'tauschen', gang: 'hauptgang', gericht: 'rehruecken' }],
  ]);
  expect(auswege[0][0].ab).toBeLessThan(uhr('22:00') - 1440);
});

it('schlägt bei zu viel Handarbeit Hilfe oder einen Tausch vor, „später“ aber nicht', () => {
  const auswege = suche({ gaenge: [gang('hauptgang', '20:00', [gericht('a', ruehren), gericht('b', ruehren)])] });
  expect(auswege).toEqual([
    [{ art: 'zu_zweit', personen: 2 }],
    [{ art: 'tauschen', gang: 'hauptgang', gericht: 'a' }],
    [{ art: 'tauschen', gang: 'hauptgang', gericht: 'b' }],
  ]);
});

it('findet die kleinste Verschiebung in 5-Minuten-Schritten und schiebt spätere Gänge mit', () => {
  const vorspeise = gang('vorspeise', '19:30', [gericht('v', [ab('a', 'Anrichten', 5, 'hand', [], 5)])]);
  const gaenge = [vorspeise, gang('hauptgang', '19:55', [gericht('r', ruehren)]), gang('dessert', '21:00', [gericht('d', [ab('a', 'Anrichten', 5, 'hand', [], 5)])])];
  const auswege = suche({ gaenge });
  // Die Vorspeise dauert bis 19:50, dann 20 Minuten rühren. Am Tisch beginnen geht nicht: Die Arbeit zählt ganz.
  expect(auswege[0]).toEqual([{ art: 'gang_spaeter', gang: 'hauptgang', minuten: 15, beginn: uhr('20:10') }]);
  const [{ eingabe }] = findeAuswege({ gaenge }, planeAblauf({ gaenge }));
  expect(eingabe.gaenge.map(({ beginn }) => beginn)).toEqual([uhr('19:30'), uhr('20:10'), uhr('21:15')]);
});

it('schiebt höchstens so weit wie erlaubt', () => {
  const gaenge = [
    gang('vorspeise', '19:30', [gericht('v', [ab('a', 'Anrichten', 5, 'hand', [], 5)])]),
    gang('hauptgang', '19:55', [gericht('r', ruehren)]),
  ];
  expect(arten(suche({ gaenge, regeln: { spaeterHoechstensMinuten: 5 } }))).not.toContain('gang_spaeter');
});

it('bietet „vorher zubereiten“ zuerst an, wenn das Profil es erlaubt', () => {
  const mitVorab = (vorab) => [gang('hauptgang', '20:00', [
    gericht('a', ruehren),
    gericht('b', [ab('a', 'Creme kochen', 20, 'hand+herd', [], 5, { vorab }), ab('b', 'Ziehen', 15, 'ruht', ['a'], 0)]),
    gericht('c', [ab('a', 'Schneiden', 20, 'hand', [], 5), ab('b', 'Backen', 10, 'ofen200', ['a'], 5)]),
  ])];
  expect(suche({ gaenge: mitVorab(true) })[0]).toEqual([{ art: 'vorher', gerichte: [{ gang: 'hauptgang', gericht: 'b' }] }]);
  expect(arten(suche({ gaenge: mitVorab(false) }))).not.toContain('vorher');
});

it('rät beim Festmenü zu zweit, eine Beilage zu tauschen oder den Hauptgang zu verschieben', () => {
  const auswege = suche({ gaenge: festmenue(), regeln: { personen: 2 } });
  expect(auswege).toContainEqual([{ art: 'tauschen', gang: 'hauptgang', gericht: 'fondantkartoffeln' }]);
  expect(auswege.find(([{ art }]) => art === 'gang_spaeter')?.[0]).toMatchObject({ gang: 'hauptgang' });
});

it('verbindet zwei Schritte nur, wenn keiner allein reicht', () => {
  const vier = ['a', 'b', 'c'].map((id) => gericht(id, ruehren));
  const auswege = suche({ gaenge: [gang('hauptgang', '20:00', vier)] });
  expect(auswege.length).toBeGreaterThan(0);
  expect(auswege.every((schritte) => schritte.length === 2)).toBe(true);
  expect(arten(auswege)).toEqual(['zu_zweit+tauschen', 'tauschen+tauschen']);
});

it('sagt bei einem Gericht, das schon allein nicht geht, dass es weg muss', () => {
  const widerspruch = [ab('a', 'Braten', 30, 'ofen200', [], 0), ab('b', 'Ruhen', 10, 'ruht', ['a'], 2), ab('c', 'Sauce', 40, 'hand+herd', ['a'], 5)];
  expect(suche({ gaenge: [gang('hauptgang', '20:00', [gericht('a', widerspruch)])] })).toEqual([[{ art: 'tauschen', gang: 'hauptgang', gericht: 'a' }]]);
});

it('hat bei fehlenden Angaben keinen Ausweg und verändert die Eingabe nicht', () => {
  expect(findeAuswege({ gaenge: [gang('hauptgang', '20:00', [])] })).toEqual([]);
  const eingabe = { gaenge: wildmenue(), fruehestens: uhr('9:00') };
  const davor = JSON.stringify(eingabe);
  findeAuswege(eingabe, planeAblauf(eingabe));
  expect(JSON.stringify(eingabe)).toBe(davor);
});

it('nimmt „am Vortag kochen“ zurück, wenn der Vortag vorbei ist', () => {
  const kohl = wildmenue()[1].gerichte.find(({ id }) => id === 'rotkohl');
  const auswege = suche({ gaenge: [gang('hauptgang', '20:00', [{ ...kohl, vortag: true }])], fruehestens: uhr('9:00') });
  expect(auswege[0]).toEqual([{ art: 'am_selben_tag', gerichte: [{ gang: 'hauptgang', gericht: 'rotkohl' }] }]);
});

it('bietet auch bei einem verlinkten Rezept an, es vorher zuzubereiten', () => {
  const sauce = gericht('sauce', [ab('a', 'Sauce kochen', 20, 'hand+herd', [], 5, { vorab: true })]);
  const gaenge = [gang('hauptgang', '20:00', [
    gericht('a', [ab('a', 'Rühren', 20, 'hand+herd', [], 0, { rezepte: ['sauce'] })]),
    gericht('b', [ab('a', 'Schneiden', 20, 'hand', [], 5), ab('b', 'Backen', 20, 'ofen200', ['a'], 5)]),
  ])];
  expect(suche({ gaenge, verlinkt: [sauce] })[0]).toEqual([{ art: 'vorher', gerichte: [{ gang: null, gericht: 'sauce' }] }]);
});

it('rät beim Pizza-Abend am selben Tag, wegen des Teigs am Vortag anzufangen', () => {
  const auswege = suche({ gaenge: pizzaabend({ runden: true }), verlinkt: pizzaRezepte(), fruehestens: uhr('9:00') });
  expect(auswege).toEqual([[{ art: 'frueher_anfangen', ab: expect.any(Number) }]]);
  expect(auswege[0][0].ab).toBeLessThan(uhr('22:00') - 1440);
});
