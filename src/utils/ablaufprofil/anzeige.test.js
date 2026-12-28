import { erstelleT } from '../../i18n/texte';
import ablaufTexte from '../../i18n/texte/ablauf';
import {
  artText,
  bestaetigenFehler,
  geraetText,
  ergebnisText,
  kurzText,
  minutenAusEingabe,
  rezepteText,
  schaetzenFehlertext,
  nummerImRezept,
  schritteText,
  titelVerlinkterRezepte,
  vorschlaegeAusAltemAutor,
} from './anzeige';

const t = erstelleT(ablaufTexte, 'de');
const kurz = (de) => ({ de, en: `${de} (en)`, fr: `${de} (fr)` });

describe('kurzText', () => {
  const abschnitt = { kurz: kurz('Rotkohl schmoren') };

  it('zeigt Englisch und Französisch nur mit übersetzten Inhalten, sonst das deutsche Original', () => {
    expect(kurzText(abschnitt, 'en', true)).toBe('Rotkohl schmoren (en)');
    expect(kurzText(abschnitt, 'en', false)).toBe('Rotkohl schmoren');
    expect(kurzText(abschnitt, 'de', true)).toBe('Rotkohl schmoren');
    expect(kurzText({ kurz: { de: 'Nur Deutsch' } }, 'fr', true)).toBe('Nur Deutsch');
    expect(kurzText({}, 'de', false)).toBe('');
  });
});

describe('ergebnisText', () => {
  const abschnitt = { kurz: { de: 'Sud einkochen lassen', en: 'Reduce the stock', fr: 'Réduire le fond' }, ergebnis: { de: 'Suppensud', en: 'Soup base', fr: 'Fond de soupe' } };

  it('nennt, was daliegt, in der Sprache der App', () => {
    expect(ergebnisText(abschnitt, 'de', true, 'Suppe')).toBe('Suppensud');
    expect(ergebnisText(abschnitt, 'fr', true, 'Suppe')).toBe('Fond de soupe');
    expect(ergebnisText(abschnitt, 'fr', false, 'Suppe')).toBe('Suppensud');
  });

  it('setzt den Titel des Rezepts ein, wenn der Betrachter es lesen darf', () => {
    const fertig = { ...abschnitt, ergebnis: { de: 'Geschmortes {gericht}', en: '{gericht}', fr: '{gericht}' } };
    expect(ergebnisText(fertig, 'de', true, 'Gulasch für $& Gäste')).toBe('Geschmortes Gulasch für $& Gäste');
    expect(ergebnisText(fertig, 'en', true, 'Goulash')).toBe('Goulash');
    expect(ergebnisText(fertig, 'de', true, null)).toBeNull();
  });

  it('ohne Namen steckt er oft im deutschen Kurztext', () => {
    const aus = (de) => ergebnisText({ kurz: { de } }, 'de', true, null);
    expect(['Parmesanchips entfetten', 'Sud einkochen lassen', 'Butter kalt stellen', 'Möhre und Zwiebel schneiden', 'Suppe pürieren und verfeinern', 'Aprikose, Rosmarin und Honig zerdrücken', 'Öl erhitzen'].map(aus))
      .toEqual(['Parmesanchips', 'Sud', 'Butter', 'Möhre und Zwiebel', 'Suppe', 'Aprikose, Rosmarin und Honig', 'Öl']);
    // Hier wäre es geraten
    ['Mit Wein ablöschen', 'Im Kühlschrank durchziehen', 'Abkühlen lassen', 'Anbraten und würzen', 'Teig kneten und Ofen vorheizen', 'Teig kneten, rollen und füllen', 'Zutaten vorbereiten', 'Kalt stellen',
      'Weißen Spargel garen', 'Teigruhe', ''].forEach((de) => expect([de, aus(de)]).toEqual([de, null]));
    expect(ergebnisText({ kurz: abschnitt.kurz }, 'en', true, null)).toBeNull();
    expect(ergebnisText({ kurz: abschnitt.kurz }, 'en', false, null)).toBe('Sud');
    expect(ergebnisText(undefined, 'de', true, null)).toBeNull();
  });
});

describe('vorschlaegeAusAltemAutor', () => {
  const neu = [
    { id: 'a1', kurz: kurz('Rotkohl hobeln'), minuten: 15 },
    { id: 'a2', kurz: kurz('Rotkohl schmoren'), minuten: 60 },
    { id: 'a3', kurz: kurz('Kirschen unterheben'), minuten: 5 },
  ];

  it('ordnet über den deutschen Kurztext zu, nicht über die id, und schlägt nur Abweichungen vor', () => {
    const alt = {
      abschnitte: [
        { id: 'a1', kurz: kurz('Zwiebeln schneiden'), minuten: 10 },
        { id: 'a2', kurz: kurz('  rotkohl HOBELN '), minuten: 25 },
        { id: 'a3', kurz: kurz('Rotkohl schmoren'), minuten: 60 },
      ],
    };
    expect(vorschlaegeAusAltemAutor(neu, alt)).toEqual({ a1: 25 });
  });

  it('nutzt jeden alten Abschnitt höchstens einmal und übergeht ungültige Minuten', () => {
    const doppelt = [...neu, { id: 'a4', kurz: kurz('Rotkohl hobeln'), minuten: 15 }];
    const alt = {
      abschnitte: [
        { kurz: kurz('Rotkohl hobeln'), minuten: 20 },
        { kurz: kurz('Kirschen unterheben'), minuten: 0 },
        { kurz: kurz('Rotkohl schmoren'), minuten: 'viel' },
      ],
    };
    expect(vorschlaegeAusAltemAutor(doppelt, alt)).toEqual({ a1: 20 });
  });

  it('ohne alten Teil gibt es keine Vorschläge', () => {
    expect(vorschlaegeAusAltemAutor(neu, null)).toEqual({});
    expect(vorschlaegeAusAltemAutor(neu, { abschnitte: 'kaputt' })).toEqual({});
    expect(vorschlaegeAusAltemAutor(null, { abschnitte: neu })).toEqual({});
  });
});

describe('minutenAusEingabe', () => {
  it('nimmt nur ganze Minuten von 1 bis 2880', () => {
    expect(minutenAusEingabe('45')).toBe(45);
    expect(minutenAusEingabe(' 7 ')).toBe(7);
    expect(minutenAusEingabe('2880')).toBe(2880);
    ['', '0', '2881', '1,5', '1.5', '-3', 'zehn', null, undefined].forEach((eingabe) => {
      expect(minutenAusEingabe(eingabe)).toBeNull();
    });
  });
});

describe('Texte eines Abschnitts', () => {
  it('beschreibt Hände und Betreuung', () => {
    expect(artText({ haende: true, betreuung: 'dauernd' }, t)).toBe('Mit den Händen');
    expect(artText({ haende: true, betreuung: 'dauernd', schneiden: false }, t)).toBe('Mit den Händen');
    expect(artText({ haende: true, betreuung: 'dauernd', schneiden: true }, t)).toBe('Schneidearbeit');
    expect(artText({ haende: false, betreuung: 'dauernd' }, t)).toBe('Nicht verlassen');
    expect(artText({ haende: false, betreuung: 'ab_und_zu' }, t)).toBe('Ab und zu nachsehen');
    expect(artText({ haende: false, betreuung: 'keine' }, t)).toBe('Läuft allein');
  });

  it('nennt das Gerät, beim Ofen mit Grad und Heizart, bei „keins“ nichts', () => {
    expect(geraetText({ geraet: 'ofen', grad: 180, heizart: 'umluft' }, t)).toBe('Ofen 180 °C, Umluft');
    expect(geraetText({ geraet: 'ofen', grad: null, heizart: null }, t)).toBe('Im ausgeschalteten Ofen');
    expect(geraetText({ geraet: 'herd' }, t)).toBe('Herd');
    expect(geraetText({ geraet: 'grill' }, t)).toBe('Auf dem Grill');
    expect(geraetText({ geraet: 'pizzaofen' }, t)).toBe('Pizzaofen');
    expect(geraetText({ geraet: 'kuehlschrank' }, t)).toBe('Kühlschrank');
    expect(geraetText({ geraet: 'keins' }, t)).toBeNull();
  });

  it('nennt die Schritte in Einzahl und Mehrzahl', () => {
    expect(schritteText({ schritte: [2] }, t)).toBe('Schritt 2');
    expect(schritteText({ schritte: [1, 3] }, t)).toBe('Schritte 1, 3');
    expect(schritteText({ schritte: [] }, t)).toBeNull();
  });

  it('nennt die Nummern, die in der Rezeptansicht an den Schritten stehen', () => {
    const teig = { type: 'heading', text: 'Teig' };
    const backen = { type: 'heading', text: 'Backen' };
    const gegliedert = nummerImRezept({ steps: [teig, 'Kneten', '', 'Ruhen lassen', backen, 'Formen', 'Backen'] });
    expect(schritteText({ schritte: [2, 3] }, t, gegliedert)).toBe('Schritte 1.2, 2.1');
    expect(schritteText({ schritte: [2, 3] }, t, nummerImRezept({ steps: [teig, 'Kneten', 'Ruhen lassen', 'Backen'] }))).toBe('Schritte 2, 3');
    // Einen Schritt, den es nicht mehr gibt, nennt die durchlaufende Zählung
    expect(gegliedert(9)).toBe('9');
  });
});

describe('verlinkte Rezepte', () => {
  it('liest die Titel aus den Zutaten, ohne Überschriften, jedes Rezept einmal', () => {
    expect(titelVerlinkterRezepte([
      '500 g #recipe:teig01:Pizzateig',
      { type: 'heading', text: '#recipe:kopf:Überschrift' },
      { text: '150 ml #recipe:sauce02:Tomatensauce' },
      '200 g Champignons',
      '1 Portion #recipe:teig01:Anderer Titel',
    ])).toEqual({ teig01: 'Pizzateig', sauce02: 'Tomatensauce' });
    expect(titelVerlinkterRezepte(undefined)).toEqual({});
  });

  it('nennt, welche fertigen Rezepte ein Abschnitt braucht, in Einzahl und Mehrzahl', () => {
    const titel = { teig01: 'Pizzateig', sauce02: 'Tomatensauce' };
    expect(rezepteText({ rezepte: ['teig01'] }, titel, t)).toBe('Braucht fertiges Rezept: Pizzateig');
    expect(rezepteText({ rezepte: ['teig01', 'sauce02'] }, titel, t)).toBe('Braucht fertige Rezepte: Pizzateig, Tomatensauce');
    expect(rezepteText({ rezepte: ['weg'] }, titel, t)).toBeNull();
    expect(rezepteText({ rezepte: [] }, titel, t)).toBeNull();
    expect(rezepteText({}, titel, t)).toBeNull();
    expect(rezepteText({ rezepte: ['teig01'] }, titel, erstelleT(ablaufTexte, 'fr'))).toBe('Recette prête requise\u00a0: Pizzateig');
  });
});

describe('Fehlertexte', () => {
  it('übersetzt Gründe aus der Antwort und geworfene Fehler beim Schätzen', () => {
    expect(schaetzenFehlertext('tageslimit', t)).toMatch(/Tageslimit/);
    expect(schaetzenFehlertext('kiFehler', t)).toMatch(/nicht geantwortet/);
    expect(schaetzenFehlertext('unbekannt', t)).toBe(t('fehlerAllgemein'));
    expect(schaetzenFehlertext({ code: 'functions/resource-exhausted' }, t)).toMatch(/Tageslimit/);
    expect(schaetzenFehlertext({ code: 'functions/permission-denied' }, t)).toBe(t('fehlerRolle'));
    expect(schaetzenFehlertext(new Error('Netz'), t)).toBe(t('fehlerAllgemein'));
  });

  it('bietet beim Bestätigen nach einer Änderung des Rezepts „Neu laden“ an', () => {
    expect(bestaetigenFehler({ code: 'functions/failed-precondition' }, t)).toEqual({ text: t('fehlerVeraendert'), neuLaden: true });
    expect(bestaetigenFehler({ code: 'functions/permission-denied' }, t)).toEqual({ text: t('fehlerRolle'), neuLaden: false });
    expect(bestaetigenFehler(new Error('Netz'), t)).toEqual({ text: t('fehlerAllgemein'), neuLaden: false });
  });

  it('nennt zu knappe Minuten mit Schritt und Mindestzeit, verschärfte Regeln ohne „Neu laden“', () => {
    const details = { fehler: 'zeit_fehlt', schritt: 1, mindestens: 240, abgedeckt: 20 };
    expect(bestaetigenFehler({ code: 'functions/invalid-argument', details }, t)).toEqual({
      text: 'Zu wenig Zeit für Schritt 1: Laut Rezept braucht er mindestens 240 Minuten, die Abschnitte dazu haben zusammen 20.',
      neuLaden: false,
    });
    expect(bestaetigenFehler({ code: 'functions/failed-precondition', details: { grund: 'regeln' } }, t))
      .toEqual({ text: t('fehlerRegeln'), neuLaden: false });
    // Andere ungültige Eingaben bleiben allgemein
    expect(bestaetigenFehler({ code: 'functions/invalid-argument' }, t)).toEqual({ text: t('fehlerAllgemein'), neuLaden: false });
  });
});
