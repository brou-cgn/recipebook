import { ab } from '../ablauf/__fixtures__/profil';
import { fuerPlanung } from './bereinigen';

const mitStufe = { stufe: 'kurz' };
const einrichten = (text = 'Grill einrichten', mehr = mitStufe) => ab('g1', text, 15, 'hand+grill', [], 30, mehr);
const grillen = ab('g2', 'Fisch grillen', 10, 'grill', ['g1'], 5, { stufe: 'sofort' });
const erster = (abschnitte) => fuerPlanung(abschnitte)[0];

describe('fuerPlanung', () => {
  it('macht aus dem Einrichten des Grills Vorarbeit, die ihn nicht belegt; der Rest bleibt, wie er ist', () => {
    const profil = [einrichten(), grillen];
    const vorher = JSON.stringify(profil);
    expect(fuerPlanung(profil)).toEqual([{ ...einrichten(), nurGeraet: true, geraet: 'keins', grad: null, heizart: null, stufe: 'haltbar' }, grillen]);
    expect(JSON.stringify(profil)).toBe(vorher);
  });

  it.each([
    'Grill einrichten', 'Grill vorbereiten', 'Gasgrill reinigen', 'Holzkohle-Grill aufbauen', 'Kohlegrill säubern', 'Smoker vorbereiten', 'Grillrost reinigen und ölen', 'Rost säubern, einölen',
    'Grill einrichten und Rost reinigen', 'Grill und Rost putzen', 'Grill für direkte und indirekte Hitze einrichten', 'Backofen reinigen',
  ])('erkennt „%s“', (text) => {
    expect(erster([einrichten(text), grillen])).toMatchObject({ nurGeraet: true, geraet: 'keins', stufe: 'haltbar' });
  });

  it.each([
    'Grillgemüse vorbereiten', 'Grill und Gemüse vorbereiten', 'Grill einrichten und Lachs salzen', 'Grill vorbereiten, Gemüse schneiden', 'Fisch für den Grill vorbereiten', 'Grillen',
    'Gemüse grillen', 'Mixed-Grill vorbereiten', 'Grill vorheizen', 'Grill einrichten und vorheizen', 'Form einfetten', 'Ofengemüse vorbereiten', 'Rösti vorbereiten', '',
  ])('lässt „%s“ in Ruhe', (text) => {
    expect(erster([einrichten(text), grillen])).toEqual(einrichten(text));
  });

  it('bleibt auf dem Gerät, wenn es sonst niemand braucht, und ohne Hände immer', () => {
    expect(erster([einrichten(), { ...grillen, geraet: 'ofen' }])).toEqual(einrichten());
    const allein = { ...einrichten(), haende: false };
    expect(erster([allein, grillen])).toEqual(allein);
  });

  it('steht es schon auf keinem Gerät, wächst es trotzdem nicht mit', () => {
    expect(erster([{ ...einrichten(), geraet: 'keins' }, { ...grillen, geraet: 'ofen' }])).toMatchObject({ nurGeraet: true, stufe: 'haltbar' });
  });

  it('gibt einem Ablauf ohne Stufen keine', () => {
    const [abschnitt] = fuerPlanung([einrichten('Grill einrichten', {}), grillen]);
    expect(abschnitt).toMatchObject({ nurGeraet: true, geraet: 'keins', wartetHoechstens: 30 });
    expect(abschnitt).not.toHaveProperty('stufe');
  });

  it.each([['nach', ['g0']], ['rezepte', ['r1']], ['empfindlich', ['fisch']]])('lässt die Stufe stehen, wenn Essen darauf wartet (%s)', (feld, wert) => {
    const profil = [einrichten('Grill einrichten', { ...mitStufe, [feld]: wert }), grillen, ab('g0', 'Fisch salzen', 5, 'hand', [], 5, { stufe: 'kuehl' })];
    expect(erster(profil)).toMatchObject({ nurGeraet: true, geraet: 'keins', stufe: 'kurz' });
  });

  it('kommt mit Abschnitten zurecht, denen Felder fehlen', () => {
    expect(fuerPlanung([{ id: 'a1' }, { id: 'a2', haende: true, kurz: {} }])).toEqual([{ id: 'a1' }, { id: 'a2', haende: true, kurz: {} }]);
    expect(fuerPlanung([])).toEqual([]);
  });
});
