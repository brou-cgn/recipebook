/** Speisekategorien für den Filter im Kochatelier: getrimmt, leere und ungültige fallen weg */
export const kategorienVon = ({ speisekategorie }) => (
  [speisekategorie].flat().map((name) => (typeof name === 'string' ? name.trim() : '')).filter(Boolean)
);

/** Alle, die an den Rezepten vorkommen, jede einmal und alphabetisch */
export const kategorienAus = (recipes) => (
  [...new Set(recipes.flatMap(kategorienVon))].sort((a, b) => a.localeCompare(b, 'de'))
);
