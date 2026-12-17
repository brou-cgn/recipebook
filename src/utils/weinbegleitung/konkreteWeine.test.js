import { weineFuerGang, weineFuerEinWein } from './konkreteWeine';
import { weineMitStil } from './getraenkStil';
import { gaengeAusMenue } from './gang';
import { berechneWeinbegleitung } from './engine';
import { festmenue, rezept } from './__fixtures__/profile';
import { LABEL_BEDINGT, LABEL_BASIS, LABEL_GUT, LABEL_TOP, MODUS_EIN_WEIN } from './konstanten';

// Scores im Festmenü (G1 Lachstatar, G5 Rinderschmorbraten, G6 Schokoladenmousse):
// Vorspeise weiss_leicht_frisch 5,8, rot_mittel 2,3, rot_kraeftig 0,3;
// Hauptgang rot_kraeftig 7,9, rot_mittel 2,6, weiss_leicht_frisch −6,9;
// Dessert likoerwein 3,5, weiss_leicht_frisch −5,5.
const RIESLING = { id: 'riesling', name: 'Riesling vom Testweingut', kategorie: 'wein_weisswein', rebsorten: ['Riesling'] };
const CHIANTI = { id: 'chianti', name: 'Chianti Classico', kategorie: 'wein_rotwein', rebsorten: ['Sangiovese'] };
const CABERNET = { id: 'cabernet', name: 'Napa Cabernet', kategorie: 'wein_rotwein', rebsorten: ['Cabernet Sauvignon'] };
const PORT = { id: 'port', name: 'Ruby Portwein', kategorie: 'wein_rotwein' };
const BIER = { id: 'pils', name: 'Pils', kategorie: 'bier_pils' };

const { menu, rezepte } = festmenue();
const gaenge = gaengeAusMenue(menu, rezepte);
const [vorspeise, hauptgang, dessert] = gaenge;
const weine = weineMitStil([RIESLING, CHIANTI, CABERNET, PORT, BIER]);

const kurz = (eintraege) => eintraege.map(({ wein, label, istEmpfehlung }) => [wein.id, label, istEmpfehlung]);

describe('weineFuerGang (Pro Gang)', () => {
  it('empfiehlt den besten Wein und je Farbe den besten der anderen', () => {
    expect(kurz(weineFuerGang(vorspeise, weine))).toEqual([
      ['riesling', LABEL_TOP, true],
      ['chianti', LABEL_BASIS, false],
    ]);
    expect(kurz(weineFuerGang(hauptgang, weine))).toEqual([
      ['cabernet', LABEL_TOP, true],
      ['riesling', LABEL_BEDINGT, false],
    ]);
  });

  it('zeigt Süßweine nur, wo sie infrage kommen', () => {
    expect(kurz(weineFuerGang(dessert, weine))).toEqual([
      ['port', LABEL_GUT, true],
      ['riesling', LABEL_BEDINGT, false],
    ]);
    expect(weineFuerGang(hauptgang, weine).map((eintrag) => eintrag.wein.id)).not.toContain('port');
  });

  it('liefert Stil, Farbe und Gründe je Wein', () => {
    const [empfehlung] = weineFuerGang(vorspeise, weine);
    expect(empfehlung).toMatchObject({ stilId: 'weiss_leicht_frisch', farbe: 'weiss', fixiert: false });
    expect(empfehlung.regelIds.length).toBeGreaterThan(0);
  });

  it('nimmt den Stil des gespeicherten Gangs, wenn ein Wein ihn hat', () => {
    expect(kurz(weineFuerGang(hauptgang, weine, { bevorzugterStilId: 'rot_mittel' }))).toEqual([
      ['chianti', LABEL_BASIS, true],
      ['riesling', LABEL_BEDINGT, false],
    ]);
    // Ohne Wein in diesem Stil zählt der Score
    expect(weineFuerGang(hauptgang, weine, { bevorzugterStilId: 'rot_leicht' })[0].wein.id).toBe('cabernet');
  });

  it('nimmt einen fixierten Stil auch unter S_MIN, sonst nicht', () => {
    expect(weineFuerGang(hauptgang, weine, { bevorzugterStilId: 'weiss_leicht_frisch' })[0].wein.id).toBe('cabernet');
    const fixiert = weineFuerGang(hauptgang, weine, { bevorzugterStilId: 'weiss_leicht_frisch', fixiert: true });
    expect(kurz(fixiert)).toEqual([
      ['riesling', LABEL_BEDINGT, true],
      ['cabernet', LABEL_TOP, false],
    ]);
    expect(fixiert[0].fixiert).toBe(true);
  });

  it('gibt null, wenn kein Wein S_MIN erreicht: dann bleiben die Weinstile', () => {
    expect(weineFuerGang(vorspeise, weineMitStil([CABERNET]))).toBeNull();
    expect(weineFuerGang(hauptgang, weineMitStil([RIESLING]))).toBeNull();
  });

  it('gibt null ohne Weine oder ohne Profil', () => {
    expect(weineFuerGang(vorspeise, [])).toBeNull();
    expect(weineFuerGang(vorspeise, undefined)).toBeNull();
    const [ohneProfil] = gaengeAusMenue({ sections: [{ name: 'Vorspeise', recipeIds: ['x'] }] }, [rezept('x')]);
    expect(weineFuerGang(ohneProfil, weine)).toBeNull();
    expect(weineFuerGang(null, weine)).toBeNull();
  });

  it('nimmt bei gleichem Stil den zuerst genannten Wein', () => {
    const zweiRieslinge = weineMitStil([{ ...RIESLING, id: 'r2', name: 'Zweiter' }, RIESLING]);
    expect(weineFuerGang(vorspeise, zweiRieslinge)[0].wein.id).toBe('r2');
  });
});

describe('weineFuerEinWein (Ein Wein für alles)', () => {
  it('wählt je Farbe einen Wein für alle Gänge, Empfehlung mit dem höheren Minimum', () => {
    const { optionen } = weineFuerEinWein(gaenge, weine);
    expect(optionen.map(({ wein, label, istEmpfehlung }) => [wein.id, label, istEmpfehlung])).toEqual([
      ['chianti', LABEL_BASIS, true],
      ['riesling', LABEL_BEDINGT, false],
    ]);
    expect(optionen[0].besteGaenge).toEqual([{ sektionIndex: 1, sektionName: 'Hauptgang' }]);
    expect(optionen[0].gaenge.map((gang) => [gang.sektionName, gang.label])).toEqual([
      ['Vorspeise', LABEL_BASIS],
      ['Hauptgang', LABEL_BASIS],
    ]);
    expect(optionen[1].besteGaenge).toEqual([{ sektionIndex: 0, sektionName: 'Vorspeise' }]);
  });

  it('gibt Dessert-Gängen ihren eigenen Wein', () => {
    const { desserts } = weineFuerEinWein(gaenge, weine);
    expect([...desserts.keys()]).toEqual([2]);
    expect(kurz(desserts.get(2))).toEqual([['port', LABEL_GUT, true]]);
  });

  it('folgt einem festgelegten gemeinsamen Stil', () => {
    const { optionen } = weineFuerEinWein(gaenge, weine, { bevorzugterStilId: 'weiss_leicht_frisch', fixiert: true });
    expect(optionen.map(({ wein, istEmpfehlung, fixiert }) => [wein.id, istEmpfehlung, fixiert])).toEqual([
      ['riesling', true, true],
      ['chianti', false, false],
    ]);
  });

  it('gibt keine Optionen, wenn kein Wein zu allen Gängen passt', () => {
    const ergebnis = weineFuerEinWein(gaenge, weineMitStil([RIESLING]));
    expect(ergebnis.optionen).toBeNull();
    expect(ergebnis.desserts.size).toBe(0);
    expect(weineFuerEinWein(gaenge, []).optionen).toBeNull();
  });

  it('stimmt mit der Engine überein, wenn die Weine die Stile der Optionen haben', () => {
    // Engine: Rot mittelkräftig (Empfehlung) und Weiß vollmundig
    const grauburgunder = { id: 'grau', name: 'Grauburgunder', kategorie: 'wein_weisswein', rebsorten: ['Grauburgunder'] };
    const ergebnis = berechneWeinbegleitung({ menu, rezepte, modus: MODUS_EIN_WEIN });
    const { optionen } = weineFuerEinWein(gaenge, weineMitStil([grauburgunder, CHIANTI, RIESLING]));
    const felder = ({ stilId, label, besteGaenge, gaenge: jeGang }) => ({
      stilId,
      label,
      besteGaenge,
      gaenge: jeGang.map(({ sektionName, label: gangLabel, regelIds }) => ({ sektionName, label: gangLabel, regelIds })),
    });
    expect(optionen.map(felder)).toEqual(ergebnis.einWeinOptionen.map(felder));
    expect(optionen[0].stilId).toBe(ergebnis.gemeinsamerStilId);
  });
});
