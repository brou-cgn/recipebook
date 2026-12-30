/**
 * Die Beschriftungen, die der Prompt für die Kochschule nennt (functions/shared/appBegriffe.js, Mehrsprachigkeit PR 6w),
 * gleichen denen der App. Wer einen Knopf oder Bereich umbenennt, ändert ihn auch dort.
 */
import fs from 'fs';
import path from 'path';

const { APP_BEGRIFFE, begriffeIn } = require('../../functions/shared/appBegriffe');

const TEXTE = path.join(__dirname, 'texte');
const woerterbuch = Object.fromEntries(fs.readdirSync(TEXTE).filter((datei) => /^\w+\.js$/.test(datei))
  .map((datei) => [datei.replace('.js', ''), require(path.join(TEXTE, datei)).default]));

/** Wörter, die jede Übersetzung von selbst trifft; „Abschnitte“ heißt im Wörterbuch nur beim Ablauf etwas anderes */
const GEWOEHNLICH = ['Abschnitte', 'Alphabetisch', 'Anfragen', 'Autoren', 'Dessert', 'Gäste', 'Getränke', 'Kategorien', 'Listen',
  'Menü', 'Portionen', 'Rezept', 'Rezepte', 'Schwierigkeitsgrad', 'Titel', 'Vorspeise', 'Zubereitungsschritte', 'Zutaten', 'pro 100 g'];

describe('Beschriftungen der App für die Übersetzung der Kochschule', () => {
  it.each(APP_BEGRIFFE)('%s lautet wie im Wörterbuch', (schluessel, de, en, fr) => {
    const [datei, text] = schluessel.split('.');
    const texte = woerterbuch[datei];
    expect([texte.de[text], texte.en[text], texte.fr[text]]).toEqual([de, en, fr]);
  });

  it('nennt jede Beschriftung, die in public/FAQ.md fett oder in Anführungszeichen steht', () => {
    const faq = fs.readFileSync(path.join(__dirname, '../../public/FAQ.md'), 'utf8');
    const stellen = [...faq.matchAll(/\*\*(.+?)\*\*/g), ...faq.matchAll(/„([^"“”]+)["“”]/g)]
      .flatMap(([, stelle]) => stelle.split(/ → | \/ /))
      .map((stelle) => stelle.replace(/[„“”":]/g, '').trim());
    const beschriftungen = new Set(Object.values(woerterbuch).flatMap((texte) => Object.values(texte.de)));
    const bekannt = new Set([...APP_BEGRIFFE.map(([, de]) => de), ...GEWOEHNLICH]);
    const fehlend = [...new Set(stellen)].filter((stelle) => beschriftungen.has(stelle) && !bekannt.has(stelle));
    expect(fehlend).toEqual([]);
  });

  it('findet die Begriffe eines Textes ohne Rücksicht auf Groß- und Kleinschreibung', () => {
    const gefunden = begriffeIn(['Einstellen unter Chefkoch → persönliche Daten']);
    expect(gefunden.map(({ de }) => de)).toEqual(['Chefkoch', 'Persönliche Daten']);
    expect(gefunden[1]).toEqual({ de: 'Persönliche Daten', en: 'Personal details', fr: 'Données personnelles' });
  });
});
