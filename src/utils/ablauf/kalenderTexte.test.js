/** Sätze im Kalender: wie ein Termin heißt, was eine Änderung bewirkt und warum etwas nicht geht. */
import { formatiereDauer, formatiereUhrzeit } from '../../i18n/format';
import { erstelleT } from '../../i18n/texte';
import ablaufTexte from '../../i18n/texte/ablauf';
import kalenderTexte from '../../i18n/texte/ablaufKalender';
import ablaufplanTexte from '../../i18n/texte/ablaufplan';
import { uhr } from './__fixtures__/profil';
import { absageText, erfolgText, grenzeText, grundText, terminDetails, terminName } from './kalenderTexte';

const ohneSchmal = (text) => text.replace(/[\u00a0\u202f]/g, ' ');
const worte = (sprache = 'de') => ({
  t: erstelleT(ablaufplanTexte, sprache),
  tProfil: erstelleT(ablaufTexte, sprache),
  tKalender: erstelleT(kalenderTexte, sprache),
  uhr: (minuten) => `${formatiereUhrzeit(minuten, sprache)}${sprache === 'de' ? ' Uhr' : ''}`,
  uhrMitTag: (minuten, gewaehlt = 0) => {
    const zeit = worte(sprache).uhr(minuten);
    if (minuten < 0) return worte(sprache).t('zeitAmVortag', { zeit });
    return gewaehlt !== 0 ? worte(sprache).t('zeitAmTag', { zeit }) : zeit;
  },
  zeit: (minuten) => formatiereUhrzeit(minuten, sprache),
  dauer: (minuten) => ohneSchmal(formatiereDauer(minuten, sprache)),
  titelVon: (id) => ({ reh: 'Rehrücken' })[id] ?? null,
  kurz: (abschnitt) => abschnitt.kurz[sprache],
  gangName: (gang) => gang.name,
});
const kurz = (de) => ({ de, en: de, fr: de });
const OFEN = { haende: false, betreuung: 'keine', geraet: 'ofen', grad: 180, heizart: 'umluft' };
const HAND = { haende: true, betreuung: 'dauernd', geraet: 'keins', grad: null, heizart: null };
const schritt = (name, von, bis, mehr = {}) => ({ id: name, art: 'schritt', haende: true, gericht: 'reh', abschnitt: { ...HAND, kurz: kurz(name) }, von, bis, ...mehr });
const tisch = { id: 'e|x', art: 'ereignis', haende: true, von: uhr('18:00'), bis: uhr('18:20'), ereignis: { name: 'Tisch decken', personen: 1 } };

describe('Wie ein Termin heißt', () => {
  it('nach dem Schritt, der Aufgabe oder dem, was von selbst dazugehört', () => {
    const braten = schritt('Reh braten', 0, 40, { haende: false, abschnitt: { ...OFEN, kurz: kurz('Reh braten') } });
    expect(terminName(braten, worte())).toBe('Reh braten');
    expect(terminName({ ...braten, art: 'vorheizen' }, worte())).toBe('Ofen vorheizen');
    expect(terminName({ ...braten, art: 'aufwaermen' }, worte())).toBe('Aufwärmen');
    expect(terminName(tisch, worte())).toBe('Tisch decken');
    expect(terminName({ ...tisch, ereignis: { name: '' } }, worte())).toBe('Aufgabe');
    expect(ohneSchmal(terminDetails(braten, worte()))).toBe('Ofen 180 °C, Umluft, Rehrücken');
    expect(terminDetails(schritt('Würzen', 0, 10), worte())).toBe('Rehrücken');
    expect(terminDetails(schritt('Würzen', 0, 10, { gericht: 'geheim' }), worte())).toBe('');
    expect(terminDetails(tisch, worte())).toBe('20 Min.');
  });

  it('ruht etwas in Folie, weil der Ofen belegt ist, steht das da statt des Ofens', () => {
    const ruhen = schritt('Im ausgeschalteten Ofen ruhen lassen', 0, 20, { haende: false, folie: true, abschnitt: { ...OFEN, grad: null, kurz: kurz('Im ausgeschalteten Ofen ruhen lassen') } });
    expect(['de', 'en', 'fr'].map((sprache) => terminName(ruhen, worte(sprache)))).toEqual(['In Folie ruhen lassen', 'Rest in foil', 'Laisser reposer sous papier aluminium']);
    expect(terminDetails(ruhen, worte())).toBe('Rehrücken');
    expect(terminDetails({ ...ruhen, folie: false }, worte())).toBe('Im ausgeschalteten Ofen, Rehrücken');
  });

  it('bei einer Aufgabe steht dabei, woran sie hängt', () => {
    const an = (woran, sprache) => terminDetails({ ...tisch, woran }, worte(sprache));
    expect(an({ lage: 'vor', gang: { name: 'Vorspeise' } })).toBe('20 Min., vor „Vorspeise“');
    expect(an({ lage: 'nach', abschnitt: { kurz: kurz('Reh braten') } })).toBe('20 Min., nach „Reh braten“');
    expect(an({ lage: 'nach', ereignis: { name: '' } })).toBe('20 Min., nach „Aufgabe“');
    expect(an({ lage: 'vor', gang: { name: 'Vorspeise' } }, 'en')).toContain('before “Vorspeise”');
    expect(an({ lage: 'vor', kochbeginn: true })).toBe('20 Min., nach allen Vorbereitungen');
  });
});

describe('Warum es nicht geht', () => {
  const eintraege = [schritt('Würzen', 1000, 1020), schritt('Schneiden', 1010, 1040), schritt('Backen', 1000, 1060, { haende: false }), tisch];
  const wunsch = (von) => ({ eintrag: tisch, von, eintraege });

  it('nennt, wer dort schon dran ist', () => {
    expect(grundText('haende', wunsch(1022), worte())).toBe('Da ist schon „Schneiden“ dran.');
    expect(grundText('haende', wunsch(1005), worte())).toBe('Da sind schon „Würzen“ und „Schneiden“ dran.');
    expect(grundText('haende', wunsch(1080), worte())).toBe('Da hat niemand Zeit.');
    expect(absageText('haende', wunsch(1022), worte())).toBe('„Tisch decken“ geht um 17:02 Uhr nicht. Da ist schon „Schneiden“ dran.');
  });

  it('kennt zu jedem Grund des Planers einen Satz, auch zu einem neuen', () => {
    const saetze = ['geraet', 'nacht', 'tisch', 'wartet', 'servieren', 'fest', 'bezug', 'jetzt', 'sonst', 'etwas Neues'].map((grund) => grundText(grund, wunsch(1000), worte()));
    expect(new Set(saetze).size).toBe(9);
    expect(saetze[9]).toBe('Sonst geht der Rest nicht mehr auf.');
  });

  it('sagt beim Ziehen, wo Schluss ist', () => {
    const spanne = { ab: uhr('17:30'), bis: uhr('19:10'), abGrund: 'jetzt', bisGrund: 'servieren' };
    expect(grenzeText(spanne, 'ab', worte())).toBe('Frühestens 17:30 Uhr. Davor ist die Zeit schon vorbei.');
    expect(grenzeText(spanne, 'bis', worte())).toBe('Spätestens 19:10 Uhr. Sonst ist der Gang nicht rechtzeitig fertig.');
  });

  it('nennt den Vortag dazu, denn dieselbe Uhrzeit gibt es dann zweimal', () => {
    const wartet = { ab: uhr('21:15') - 1440, bis: uhr('19:10'), abGrund: 'wartet', bisGrund: 'servieren' };
    expect(absageText('wartet', wunsch(uhr('20:00') - 1440), worte())).toMatch(/^„Tisch decken“ geht um 20:00 Uhr am Vortag nicht\. /);
    expect(grenzeText(wartet, 'ab', worte())).toMatch(/^Frühestens 21:15 Uhr am Vortag\. /);
    expect(grenzeText(wartet, 'bis', worte())).toMatch(/^Spätestens 19:10 Uhr\. /);
    // Wer den Vortag gewählt hat, soll die Uhrzeit nicht für seine halten
    expect(grenzeText({ ab: uhr('8:00'), abGrund: 'wartet' }, 'ab', worte(), -1)).toBe('Frühestens 08:00 Uhr am Tag selbst. Sonst steht danach etwas zu lange.');
  });
});

describe('Was eine Änderung bewirkt', () => {
  const plan = (mehr = {}) => ({ gaenge: [{ name: 'Hauptspeise', beginn: uhr('20:00'), tischBis: uhr('20:35') }], hinweise: [], ...mehr });
  const vorarbeit = { hinweise: [{ art: 'vorarbeit_fertig', bis: uhr('17:30') }] };
  const nach = (von, { eintrag = tisch, bewegt = [], vorher = plan(), nachher = plan() } = {}) => erfolgText(eintrag, von, { vorher, nachher, bewegt: new Map(bewegt) }, worte());

  it('nichts sonst, ein Schritt, mehrere', () => {
    expect(nach(uhr('18:10'))).toBe('„Tisch decken“ beginnt um 18:10 Uhr. Sonst bleibt alles, wie es war.');
    expect(nach(uhr('18:10'), { bewegt: [['a', -5]] })).toBe('„Tisch decken“ beginnt um 18:10 Uhr. Ein anderer Schritt rückt 5 Min. mit.');
    expect(nach(uhr('18:10'), { bewegt: [['a', -12], ['b', 5]] })).toBe('„Tisch decken“ beginnt um 18:10 Uhr. 2 andere Schritte rücken bis zu 12 Min. mit.');
    expect(nach(uhr('21:00') - 1440)).toBe('„Tisch decken“ beginnt um 21:00 Uhr am Vortag. Sonst bleibt alles, wie es war.');
  });

  it('sagt dazu, wenn die Vorarbeit nicht mehr rechtzeitig getan ist oder etwas in die Zeit am Tisch fällt', () => {
    expect(nach(uhr('18:10'), { vorher: plan(vorarbeit), nachher: plan(vorarbeit) })).not.toContain('Vorarbeit');
    expect(nach(uhr('18:10'), { vorher: plan(vorarbeit) })).toContain('Die Vorarbeit ist dann nicht mehr bis 17:30 Uhr getan.');
    expect(nach(uhr('20:10'))).toContain('Das liegt in der Zeit am Tisch (Hauptspeise).');
    expect(nach(uhr('20:10'), { eintrag: { ...tisch, haende: false } })).not.toContain('Tisch (');
  });
});

it.each(['de', 'en', 'fr'])('kein Satz auf %s behält einen offenen Platzhalter', (sprache) => {
  const w = worte(sprache);
  const spanne = { ab: 1050, bis: 1150, abGrund: 'jetzt', bisGrund: 'nacht' };
  const plan = { gaenge: [{ name: 'Dessert', beginn: 1080, tischBis: 1110 }], hinweise: [] };
  const mitVorarbeit = { ...plan, hinweise: [{ art: 'vorarbeit_fertig', bis: 1050 }] };
  const eintraege = [schritt('a', 1080, 1090), schritt('b', 1080, 1090)];
  const saetze = [
    ...['haende', 'geraet', 'jetzt'].map((grund) => absageText(grund, { eintrag: tisch, von: 1080, eintraege }, w)),
    grenzeText(spanne, 'ab', w), grenzeText(spanne, 'bis', w),
    erfolgText(tisch, 1080, { vorher: mitVorarbeit, nachher: plan, bewegt: new Map([['a', 5]]) }, w),
    erfolgText(tisch, 1080, { vorher: mitVorarbeit, nachher: plan, bewegt: new Map([['a', 5], ['b', 6]]) }, w),
  ];
  saetze.forEach((satz) => expect(satz).not.toMatch(/[{}]|undefined|null/));
});
