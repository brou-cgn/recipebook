import { alleSchritte, schritteFuer } from './seiten';

// Die Küche hat hier zwei weitere Folgen (regeln.md R8); in folgen.js stehen sie in anderer Reihenfolge als bei der Seite
jest.mock('./folgen', () => ({
  __esModule: true,
  default: (seite) => (seite === 'kueche' ? ['kueche', 'kueche-zweite', 'kueche-dritte'] : [seite]),
}));
jest.mock('./kueche', () => ({
  __esModule: true,
  default: {
    bereich: 'kueche',
    schritte: [{ text: 'erste' }],
    folgen: {
      'kueche-dritte': [{ text: 'dritte' }],
      'kueche-zweite': [{ text: 'zweite' }, { text: 'zweiteMitFunktion', wenn: ({ currentUser }) => Boolean(currentUser.hatFunktion) }],
    },
  },
}));

const texte = (schritte) => schritte.map((schritt) => schritt.text);

test('die Schritte einer Folge stehen unter ihrem Namen: die der Seite unter dem der Seite, die weiteren unter ihrem eigenen', () => {
  expect(texte(schritteFuer('kueche', { currentUser: {} }))).toEqual(['erste']);
  expect(texte(schritteFuer('kueche-dritte', { currentUser: {} }))).toEqual(['dritte']);
});

test('auch in einer weiteren Folge kommt nicht vor, was die Rolle nicht hat', () => {
  expect(texte(schritteFuer('kueche-zweite', { currentUser: {} }))).toEqual(['zweite']);
  expect(texte(schritteFuer('kueche-zweite', { currentUser: { hatFunktion: true } }))).toEqual(['zweite', 'zweiteMitFunktion']);
});

test('alle Schritte einer Seite: die ihrer Folgen in der Reihenfolge, in der sie laufen (folgen.js)', () => {
  expect(texte(alleSchritte('kueche'))).toEqual(['erste', 'zweite', 'zweiteMitFunktion', 'dritte']);
  // folgen.js nennt hier nur für die Küche weitere Folgen: Von „Chefkoch & mehr“ zählt also nur die der Seite selbst
  expect(texte(alleSchritte('chefkoch'))).toEqual([
    'chefkochZeitleiste', 'chefkochZu', 'chefkochKuechenstars', 'chefkochMiseEnPlace', 'chefkochProfil',
  ]);
});
