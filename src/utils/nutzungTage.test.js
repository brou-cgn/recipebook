import {
  ZEILEN,
  berlinTag,
  kalenderwoche,
  montagVon,
  tagesSpalten,
  wertDerZeile,
  wertInSpalte,
  wochenSpalten,
} from './nutzungTage';

const zeile = (pfad) => ZEILEN.find((z) => z.pfad === pfad);
const zeileMitLabel = (label) => ZEILEN.find((z) => z.label === label);

/** Tagesdokument wie vom Nachtlauf, mit lauter Nullen außer den übergebenen Werten. */
function tagDok(tag, werte = {}, { gerechnet = true } = {}) {
  const dok = {
    tag,
    menues: { neu: 0, fuerSpaeter: 0, mitEvent: 0, abDreiGerichten: 0 },
    abende: { geplant: 0, gekocht: 0, gerichteGeplant: 0, gerichteGekocht: 0 },
    kochtagebuch: { neu: 0 },
    events: { neu: 0, amTag: 0, mitMenue: 0 },
    rezepte: { neu: 0, perLink: { instagram: 0, tiktok: 0, youtube: 0, pinterest: 0, facebook: 0, web: 0 } },
    importFehler: { instagram: 0, tiktok: 0, youtube: 0, pinterest: 0, facebook: 0, web: 0, ohneLink: 0 },
    ki: { scanAufrufe: 0 },
    personen: { aktiv7Tage: 0, planend7Tage: 0 },
  };
  if (gerechnet) dok.berechnetAm = new Date(`${tag}T03:45:00Z`);
  Object.entries(werte).forEach(([pfad, wert]) => {
    const teile = pfad.split('.');
    let knoten = dok;
    teile.slice(0, -1).forEach((teil) => { knoten[teil] = knoten[teil] || {}; knoten = knoten[teil]; });
    knoten[teile[teile.length - 1]] = wert;
  });
  return dok;
}

describe('nutzungTage – Kalender', () => {
  it('berlinTag nimmt den Berliner Tag, auch kurz nach Mitternacht', () => {
    expect(berlinTag(new Date('2026-12-21T23:30:00Z'))).toBe('2026-12-22');
    expect(berlinTag(new Date('2026-07-01T21:30:00Z'))).toBe('2026-07-01');
  });

  it('montagVon und kalenderwoche folgen ISO 8601', () => {
    expect(montagVon('2026-12-21')).toBe('2026-12-21');
    expect(montagVon('2026-12-27')).toBe('2026-12-21');
    expect(kalenderwoche('2026-12-21')).toBe(52);
    expect(kalenderwoche('2026-12-28')).toBe(53);
    expect(kalenderwoche('2027-01-04')).toBe(1);
  });
});

describe('nutzungTage – Tagesansicht', () => {
  it('zeigt die 14 Tage bis gestern, neueste zuerst; ein fehlender Tag fällt auf', () => {
    const tage = [tagDok('2026-12-21', { 'menues.neu': 2 }), tagDok('2026-12-19', { 'menues.neu': 1 })];
    const spalten = tagesSpalten(tage, '2026-12-22');
    expect(spalten).toHaveLength(14);
    expect(spalten[0].schluessel).toBe('2026-12-21');
    expect(spalten[13].schluessel).toBe('2026-12-08');
    expect(wertInSpalte(zeile('menues.neu'), spalten[0])).toBe(2);
    expect(spalten[1].tageGerechnet).toBe(0); // 20.12. fehlt
    expect(wertInSpalte(zeile('menues.neu'), spalten[1])).toBeNull();
    expect(spalten[2].tageGerechnet).toBe(1);
  });

  it('der heutige Tag (nur Kochsitzungen vom Trigger) steht nicht in der Tabelle', () => {
    const tage = [{ tag: '2026-12-22', kochsitzungen: { mehrereRezepte: 1 } }];
    expect(tagesSpalten(tage, '2026-12-22').map((s) => s.schluessel)).not.toContain('2026-12-22');
  });

  it('ein Tag nur mit dem Trigger-Zähler zeigt die Kochsitzungen, gilt aber als nicht gerechnet', () => {
    const tage = [{ tag: '2026-12-21', kochsitzungen: { mehrereRezepte: 2 } }];
    const [gestern] = tagesSpalten(tage, '2026-12-22');
    expect(gestern.tageGerechnet).toBe(0);
    expect(wertInSpalte(zeile('kochsitzungen.mehrereRezepte'), gestern)).toBe(2);
    expect(wertInSpalte(zeile('menues.neu'), gestern)).toBeNull();
  });
});

describe('nutzungTage – Abläufe (seit Schema Version 2)', () => {
  it('zeigt die Summe je Tag; Tage aus der Zeit davor bleiben leer statt 0', () => {
    const tage = [tagDok('2026-12-23', { 'ablaeufe.gerechnet': 4 }), tagDok('2026-12-21')];
    const spalten = tagesSpalten(tage, '2026-12-24');
    expect(wertInSpalte(zeile('ablaeufe.gerechnet'), spalten[0])).toBe(4);
    expect(wertInSpalte(zeile('ablaeufe.gerechnet'), spalten[2])).toBeNull();
  });
});

describe('nutzungTage – Wochenansicht', () => {
  const tage = [
    tagDok('2026-12-21', { 'abende.geplant': 1, 'abende.gekocht': 1, 'personen.aktiv7Tage': 4 }),
    tagDok('2026-12-20', { 'abende.geplant': 2, 'personen.aktiv7Tage': 3 }),
    tagDok('2026-12-15', { 'abende.geplant': 1, 'personen.aktiv7Tage': 2 }),
    tagDok('2026-12-14', { 'abende.geplant': 5, 'personen.aktiv7Tage': 9 }),
  ];

  it('summiert je Woche bis gestern; die laufende Woche ist unvollständig', () => {
    const spalten = wochenSpalten(tage, '2026-12-22');
    expect(spalten).toHaveLength(8);
    expect(spalten[0]).toMatchObject({ schluessel: '2026-12-21', titel: 'KW 52', tageGerechnet: 1, tageGesamt: 1 });
    expect(spalten[1]).toMatchObject({ schluessel: '2026-12-14', titel: 'KW 51', untertitel: '14.12.–20.12.' });
    expect(spalten[1].tageGerechnet).toBe(3);
    expect(spalten[1].tageGesamt).toBe(7);
    expect(wertInSpalte(zeile('abende.geplant'), spalten[1])).toBe(8);
    expect(wertInSpalte(zeile('abende.gekocht'), spalten[0])).toBe(1);
  });

  it('Mitglieder sind ein Stand: in der Woche gilt der letzte gerechnete Tag, nicht die Summe', () => {
    const spalten = wochenSpalten(tage, '2026-12-22');
    expect(wertInSpalte(zeile('personen.aktiv7Tage'), spalten[1])).toBe(3);
  });

  it('Wochen ohne Daten zeigen keinen Wert', () => {
    const spalten = wochenSpalten(tage, '2026-12-22');
    expect(wertInSpalte(zeile('abende.geplant'), spalten[5])).toBeNull();
    expect(spalten[5].tageGerechnet).toBe(0);
  });
});

describe('nutzungTage – Zeilen', () => {
  it('„davon per Link“ zählt alle Quellen zusammen, „Importfehler“ auch die ohne Link', () => {
    const dok = tagDok('2026-12-21', {
      'rezepte.perLink.instagram': 2, 'rezepte.perLink.web': 1, 'importFehler.ohneLink': 3, 'importFehler.tiktok': 1,
    });
    expect(wertDerZeile(zeileMitLabel('davon per Link'), dok)).toBe(3);
    expect(wertDerZeile(zeileMitLabel('Importfehler'), dok)).toBe(4);
  });

  it('jede Zeile zeigt auf einen Zähler, den der Nachtlauf schreibt', () => {
    const dok = tagDok('2026-12-21');
    dok.kochsitzungen = { mehrereRezepte: 0 };
    dok.ablaeufe = { gerechnet: 0 };
    ZEILEN.forEach((z) => {
      expect(wertDerZeile(z, dok)).toBe(0);
    });
  });
});
