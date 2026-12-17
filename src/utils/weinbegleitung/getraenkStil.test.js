import { stilFuerGetraenk, stilAusRebsorten, vergleichsText, weineMitStil } from './getraenkStil';
import { getStil } from './wissensbasis';

const wein = (kategorie, felder = {}) => ({ id: felder.id || 'w', name: '', kategorie, ...felder });

describe('vergleichsText', () => {
  it('vergleicht ohne Akzente, ß und Satzzeichen', () => {
    expect(vergleichsText('Weißburgunder')).toBe('weissburgunder');
    expect(vergleichsText('Müller-Thurgau')).toBe('muller thurgau');
    expect(vergleichsText("Nero d'Avola")).toBe('nero d avola');
    expect(vergleichsText(null)).toBe('');
  });
});

describe('stilFuerGetraenk', () => {
  it('gibt für Nicht-Weine keinen Stil', () => {
    expect(stilFuerGetraenk(wein('bier_pils', { rebsorten: ['Riesling'] }))).toBeNull();
    expect(stilFuerGetraenk(wein('saft'))).toBeNull();
    expect(stilFuerGetraenk(null)).toBeNull();
  });

  it('ordnet Sekt und Rosé ihrem einzigen Stil zu', () => {
    expect(stilFuerGetraenk(wein('sekt', { rebsorten: ['Spätburgunder'] }))).toBe('schaumwein_trocken');
    expect(stilFuerGetraenk(wein('wein_rose', { geschmacksprofil: ['kraeftig'] }))).toBe('rose_trocken');
  });

  it('nimmt den typischen Stil der Rebsorte', () => {
    expect(stilFuerGetraenk(wein('wein_rotwein', { rebsorten: ['Sangiovese'] }))).toBe('rot_mittel');
    expect(stilFuerGetraenk(wein('wein_rotwein', { rebsorten: ['Pinot Noir'] }))).toBe('rot_leicht');
    expect(stilFuerGetraenk(wein('wein_rotwein', { rebsorten: ['Cabernet Sauvignon', 'Merlot'] }))).toBe('rot_kraeftig');
    expect(stilFuerGetraenk(wein('wein_weisswein', { rebsorten: ['Sauvignon Blanc'] }))).toBe('weiss_gruen_aromatisch');
    expect(stilFuerGetraenk(wein('wein_weisswein', { rebsorten: ['Grauburgunder'] }))).toBe('weiss_voll');
    expect(stilFuerGetraenk(wein('wein_weisswein', { rebsorten: ['Weißburgunder'] }))).toBe('weiss_mild_mittel');
  });

  it('nimmt ohne Rebsorte die Mitte der Farbe', () => {
    expect(stilFuerGetraenk(wein('wein_rotwein'))).toBe('rot_mittel');
    expect(stilFuerGetraenk(wein('wein_weisswein'))).toBe('weiss_mild_mittel');
  });

  it('sucht die Rebsorte im Namen, wenn keine angegeben ist', () => {
    expect(stilFuerGetraenk(wein('wein_rotwein', { name: 'Spätburgunder vom Kaiserstuhl' }))).toBe('rot_leicht');
    // Eine Rebsorte der anderen Farbe ändert die Farbe der Kategorie nicht
    expect(stilFuerGetraenk(wein('wein_weisswein', { rebsorten: ['Merlot'] }))).toBe('weiss_mild_mittel');
  });

  it('bestimmt bei „Wein“ die Farbe über die Rebsorte', () => {
    expect(stilFuerGetraenk(wein('wein', { rebsorten: ['Riesling'] }))).toBe('weiss_leicht_frisch');
    expect(stilFuerGetraenk(wein('wein', { rebsorten: ['Syrah'] }))).toBe('rot_kraeftig');
    expect(stilFuerGetraenk(wein('wein', { name: 'Hauswein' }))).toBeNull();
  });

  it('passt den Körper an das Geschmacksprofil an', () => {
    expect(stilFuerGetraenk(wein('wein_weisswein', { rebsorten: ['Riesling'], geschmacksprofil: ['vollmundig'] }))).toBe('weiss_voll');
    expect(stilFuerGetraenk(wein('wein_weisswein', { rebsorten: ['Chardonnay'], geschmacksprofil: ['leicht'] }))).toBe('weiss_leicht_frisch');
    // „leicht“ bei einem schon leichten Stil lässt die Rebsorte stehen
    expect(stilFuerGetraenk(wein('wein_weisswein', { rebsorten: ['Sauvignon Blanc'], geschmacksprofil: ['leicht'] }))).toBe('weiss_gruen_aromatisch');
    expect(stilFuerGetraenk(wein('wein_rotwein', { rebsorten: ['Merlot'], geschmacksprofil: ['tanninreich'] }))).toBe('rot_kraeftig');
    expect(stilFuerGetraenk(wein('wein_rotwein', { rebsorten: ['Merlot'], geschmacksprofil: ['leicht'] }))).toBe('rot_leicht');
    expect(stilFuerGetraenk(wein('wein_rotwein', { rebsorten: ['Spätburgunder'], geschmacksprofil: ['vollmundig'] }))).toBe('rot_mittel');
    expect(stilFuerGetraenk(wein('wein_rotwein', { rebsorten: ['Lemberger'], geschmacksprofil: ['holzbetont'] }))).toBe('rot_kraeftig');
  });

  it('erkennt feinherbe und süße Weine', () => {
    expect(stilFuerGetraenk(wein('wein_weisswein', { rebsorten: ['Riesling'], geschmacksprofil: ['feinherb'] }))).toBe('weiss_aromatisch_feinherb');
    expect(stilFuerGetraenk(wein('wein_weisswein', { rebsorten: ['Riesling'], geschmacksprofil: ['suess'] }))).toBe('suesswein_edel');
    expect(stilFuerGetraenk(wein('wein_rotwein', { geschmacksprofil: ['suess'] }))).toBe('likoerwein');
    expect(stilFuerGetraenk(wein('wein_rotwein', { name: 'Ruby Portwein' }))).toBe('likoerwein');
    expect(stilFuerGetraenk(wein('wein_weisswein', { name: 'Riesling Auslese' }))).toBe('suesswein_edel');
    // „trocken“ im Profil schlägt das Wort im Namen
    expect(stilFuerGetraenk(wein('wein_weisswein', { name: 'Riesling Auslese', geschmacksprofil: ['trocken'] }))).toBe('weiss_leicht_frisch');
  });

  it('liefert nur Stile der Wissensbasis', () => {
    const faelle = [
      wein('wein_weisswein', { rebsorten: ['Gelber Muskateller'] }),
      wein('wein_rotwein', { rebsorten: ['Touriga Nacional'] }),
      wein('wein', { rebsorten: ['Gewürztraminer'] }),
    ];
    faelle.forEach((fall) => expect(getStil(stilFuerGetraenk(fall))).not.toBeNull());
  });
});

describe('stilAusRebsorten', () => {
  it('nimmt die erste Rebsorte mit Zuordnung, längere Namen zuerst', () => {
    expect(stilAusRebsorten({ rebsorten: ['Unbekannt', 'Gelber Muskateller'] })).toBe('weiss_gruen_aromatisch');
    expect(stilAusRebsorten({ rebsorten: [], name: 'Cabernet Sauvignon Reserva' })).toBe('rot_kraeftig');
    expect(stilAusRebsorten({ rebsorten: ['Portugieser'] })).toBe('rot_leicht');
    expect(stilAusRebsorten({})).toBeNull();
  });
});

describe('weineMitStil', () => {
  it('behält nur Weine, jedes Getränk einmal, in der gegebenen Reihenfolge', () => {
    const ergebnis = weineMitStil([
      wein('wein_rotwein', { id: 'a', rebsorten: ['Sangiovese'] }),
      { id: 'b', kategorie: 'bier_pils' },
      wein('wein_weisswein', { id: 'c' }),
      wein('wein_rotwein', { id: 'a', rebsorten: ['Syrah'] }),
      null,
    ]);
    expect(ergebnis.map(({ id, stilId }) => [id, stilId])).toEqual([
      ['a', 'rot_mittel'],
      ['c', 'weiss_mild_mittel'],
    ]);
    expect(weineMitStil(undefined)).toEqual([]);
  });
});
