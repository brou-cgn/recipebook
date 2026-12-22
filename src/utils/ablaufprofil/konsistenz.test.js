/**
 * Client und Cloud Function müssen dasselbe unter dem Ablaufprofil verstehen: gleiche Wertelisten,
 * gleiche Schrittnummern, gleicher inputHash und dieselbe Wahl des geltenden Teils. Weicht eins ab,
 * hielte die App jedes Profil für veraltet oder zeigte Abschnitte bei den falschen Schritten.
 */
import { webcrypto } from 'crypto';
import { TextEncoder as NodeTextEncoder } from 'util';
import {
  HASH_KENNUNG,
  zubereitung,
  nummerierteSchritte,
  portionenBasis,
  ablaufHashEingabe,
  ablaufInputHash,
  geltenderTeil,
  hatFehlversuch,
} from './hash';
import {
  SCHEMA_VERSION,
  BETREUUNG,
  GERAETE,
  HEISSE_GERAETE,
  HEIZARTEN,
  GRIFFE,
  EMPFINDLICH,
  QUELLEN,
  STUFEN,
  MINUTEN_MIN,
  MINUTEN_MAX,
  STANDARD_PORTIONEN,
} from './schema';
import { titelVerlinkterRezepte } from './anzeige';
import { SICHERHEIT, roheGruppen, sicherheitsGrenzen } from './sicherheit';
import { STANDARD_REGELN } from '../ablauf/regeln';

const functionsSeite = require('../../../functions/shared/ablaufprofil');

const { subtle } = webcrypto;

beforeAll(() => {
  if (typeof globalThis.TextEncoder === 'undefined') globalThis.TextEncoder = NodeTextEncoder;
});

const REZEPTE = [
  {
    title: '  Ofenhähnchen ',
    portionen: 2,
    ingredients: [{ type: 'ingredient', text: '500 g Hähnchenschenkel' }, '', null, { type: 'heading', text: 'Sauce' }, '200 ml Sahne'],
    steps: [
      { type: 'heading', text: 'Vorbereiten' },
      'Würzen.',
      '   ',
      { type: 'step', text: ' 40–45 Minuten im Ofen garen. ' },
      { type: 'heading', text: '' },
      { type: 'heading', text: 'Sauce' },
      'Sahne 5 Min. einkochen.',
      { text: 'Guten Appetit', isAuthorSignature: true },
    ],
  },
  { title: 'Ohne Portionen', ingredients: ['Mehl'], steps: ['Backen.'], portionen: 0 },
  { title: 'Portionen als Text', portionen: '6', steps: ['Rühren.', 'Kühlen.'] },
  { title: 'Leer' },
  {},
  { title: 'Umlaute & Zeichen: ÄÖÜß „Zitat“ – 3/4', ingredients: ['½ TL Salz'], steps: ['1 Std. 30 Min. schmoren'], portionen: 1.5 },
];

const fall = (liste) => liste.map((rezept, index) => [index, rezept]);

describe('Konsistenz mit functions/shared/ablaufprofil.js', () => {
  it('hat dieselben Wertelisten, Grenzen und Kennungen', () => {
    expect(functionsSeite.SCHEMA_VERSION).toBe(SCHEMA_VERSION);
    expect(functionsSeite.HASH_KENNUNG).toBe(HASH_KENNUNG);
    expect(functionsSeite.BETREUUNG).toEqual(BETREUUNG);
    expect(functionsSeite.GERAETE).toEqual(GERAETE);
    expect(functionsSeite.HEISSE_GERAETE).toEqual(HEISSE_GERAETE);
    expect(functionsSeite.HEIZARTEN).toEqual(HEIZARTEN);
    expect(functionsSeite.GRIFFE).toEqual(GRIFFE);
    expect(functionsSeite.EMPFINDLICH).toEqual(EMPFINDLICH);
    expect(functionsSeite.QUELLEN).toEqual(QUELLEN);
    expect(functionsSeite.STUFEN).toEqual(STUFEN);
    expect(functionsSeite.MINUTEN_MIN).toBe(MINUTEN_MIN);
    expect(functionsSeite.MINUTEN_MAX).toBe(MINUTEN_MAX);
    expect(functionsSeite.STANDARD_PORTIONEN).toBe(STANDARD_PORTIONEN);
  });

  it('hat dieselben Grenzen der Lebensmittelsicherheit', () => {
    expect(functionsSeite.SICHERHEIT).toEqual(SICHERHEIT);
    const abschnitte = [
      { id: 'a', geraet: 'keins', nach: [] },
      { id: 'b', geraet: 'keins', nach: [], empfindlich: ['ei', 'sahne'] },
      { id: 'c', geraet: 'ofen', nach: ['a', 'b'] },
      { id: 'd', geraet: 'keins', nach: ['c'], empfindlich: [] },
      { id: 'e', geraet: 'kuehlschrank', nach: ['d'], empfindlich: ['ei'] },
      { id: 'f', geraet: 'keins', nach: ['e'] },
      { id: 'g', geraet: 'keins', nach: ['f'], empfindlich: ['fisch'] },
      { id: 'h', geraet: 'herd', nach: [] },
      { id: 'i', geraet: 'grill', nach: [] },
      { id: 'j', geraet: 'pizzaofen', nach: [] },
      { id: 'k', geraet: 'keins', nach: ['j'] },
    ];
    expect(sicherheitsGrenzen(abschnitte)).toEqual(functionsSeite.sicherheitsGrenzen(abschnitte));
    expect(sicherheitsGrenzen(abschnitte)).toEqual({ a: null, b: 0, c: 120, d: 120, e: null, f: null, g: 120, h: 120, i: 120, j: 120, k: 120 });
  });

  it('übersetzt die Stufen für ältere App-Versionen nie länger, als der Planer erlaubt', () => {
    expect(Object.keys(functionsSeite.WARTEN_JE_STUFE)).toEqual(STUFEN);
    expect(Object.keys(STANDARD_REGELN.stufenMinuten)).toEqual(STUFEN);
    for (const stufe of STUFEN) {
      // Ältere Versionen sagen bei Wartezeiten nie „kalt stellen“
      expect(functionsSeite.WARTEN_JE_STUFE[stufe]).toBeLessThanOrEqual(Math.min(STANDARD_REGELN.stufenMinuten[stufe], SICHERHEIT.UNGEKUEHLT));
    }
  });

  it('erkennt dasselbe Rohe', () => {
    const abschnitte = [
      { id: 'a', geraet: 'keins', nach: [], empfindlich: ['fleisch', 'ei'] },
      { id: 'b', geraet: 'kuehlschrank', nach: ['a'] },
      { id: 'c', geraet: 'herd', nach: ['b'], empfindlich: ['fleisch'] },
      { id: 'd', geraet: 'keins', nach: ['c'], empfindlich: ['fleisch', 'sahne'] },
      { id: 'e', geraet: 'keins', nach: [], empfindlich: ['raeucherfisch'] },
      { id: 'f', geraet: 'keins', nach: ['d', 'e'], empfindlich: ['fisch'] },
      { id: 'g', geraet: 'ofen', nach: ['a'], empfindlich: ['ei'] },
      { id: 'h', geraet: 'keins', nach: [], empfindlich: ['hackfleisch', 'gefluegel'] },
    ];
    expect(roheGruppen(abschnitte)).toEqual(functionsSeite.roheGruppen(abschnitte));
    expect(roheGruppen(abschnitte)).toEqual({ a: ['fleisch', 'ei'], b: ['fleisch', 'ei'], c: [], d: [], e: [], f: ['fisch'], g: ['ei'], h: ['hackfleisch', 'gefluegel'] });
  });

  it.each(fall(REZEPTE))('nummeriert Rezept %i gleich', (_index, rezept) => {
    expect(zubereitung(rezept)).toEqual(functionsSeite.zubereitung(rezept));
    expect(nummerierteSchritte(rezept)).toEqual(functionsSeite.nummerierteSchritte(rezept));
    expect(portionenBasis(rezept)).toBe(functionsSeite.portionenBasis(rezept));
  });

  it.each(fall(REZEPTE))('bildet für Rezept %i dieselbe Hash-Eingabe', (_index, rezept) => {
    expect(ablaufHashEingabe(rezept)).toBe(functionsSeite.ablaufHashEingabe(rezept));
  });

  it.each(fall(REZEPTE))('berechnet für Rezept %i denselben sha256', async (_index, rezept) => {
    await expect(ablaufInputHash(rezept, { subtle })).resolves.toBe(functionsSeite.ablaufInputHash(rezept));
  });

  it('wählt denselben geltenden Teil', () => {
    const teil = (inputHash, extra = {}) => ({ abschnitte: [{ id: 'a' }], inputHash, schemaVersion: SCHEMA_VERSION, ...extra });
    const dokumente = [
      { ki: teil('h'), autor: teil('h') },
      { ki: teil('h'), autor: teil('alt') },
      { ki: teil('alt') },
      { ki: teil('h', { schemaVersion: 99 }) },
      { autor: teil('h', { abschnitte: [] }), ki: teil('h') },
      { ki: 'kaputt' },
      // Profile vor den verlinkten Rezepten (Version 1) gelten nicht mehr, auch bestätigte
      { autor: teil('h', { schemaVersion: 1 }), ki: teil('h', { schemaVersion: 1 }) },
      null,
      undefined,
    ];
    for (const dokument of dokumente) {
      expect(geltenderTeil(dokument, 'h')).toBe(functionsSeite.geltenderTeil(dokument, 'h'));
    }
    expect(geltenderTeil(dokumente[6], 'h')).toBeNull();
    expect(dokumente.slice(0, 5).map((dokument) => geltenderTeil(dokument, 'h'))).toEqual(['autor', 'ki', null, null, 'ki']);
  });

  it('erkennt dieselben verlinkten Rezepte wie die Function', () => {
    const zutaten = [
      '500 g #recipe:teig01:Pizzateig',
      { type: 'heading', text: '#recipe:kopf:Überschrift' },
      { text: '150 ml #recipe:sauce02:Tomatensauce ' },
      '#recipe:sau ce03:Mit Leerzeichen in der ID',
      '200 g Champignons',
      '1 Portion #recipe:teig01:Pizzateig',
      '#recipe::Ohne ID',
      'Salz # nach Geschmack',
    ];
    const server = functionsSeite.verlinkteRezepte({ ingredients: zutaten });
    expect(Object.fromEntries(server.map(({ recipeId, titel }) => [recipeId, titel]))).toEqual(titelVerlinkterRezepte(zutaten));
    expect(server.map(({ recipeId }) => recipeId)).toEqual(['teig01', 'sauce02', 'sauce03']);
  });

  it('erkennt denselben Fehlversuch', () => {
    const versuch = (inputHash, extra = {}) => ({ inputHash, schemaVersion: SCHEMA_VERSION, fehler: 'nach', ...extra });
    const dokumente = [
      { fehlversuch: versuch('h') },
      { fehlversuch: versuch('alt') },
      { fehlversuch: versuch('h', { schemaVersion: 99 }) },
      { fehlversuch: null },
      { fehlversuch: 'kaputt' },
      null,
      undefined,
    ];
    for (const dokument of dokumente) {
      expect(hatFehlversuch(dokument, 'h')).toBe(functionsSeite.hatFehlversuch(dokument, 'h'));
    }
    expect(dokumente.map((dokument) => hatFehlversuch(dokument, 'h'))).toEqual([true, false, false, false, false, false, false]);
  });
});
