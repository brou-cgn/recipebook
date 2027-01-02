import fs from 'fs';
import path from 'path';

const lies = (name) => fs.readFileSync(path.join(__dirname, name), 'utf8');

// Ohne die Zeile legt iOS bei jedem Tipp eine graue Fläche über den Knopf; die Rezeptansicht hat sie an ihrer Knopfleiste
test('die Knöpfe der Menüansicht blitzen beim Tippen nicht grau auf, wie die der Rezeptansicht', () => {
  expect(lies('MenuDetail.css')).toMatch(/:where\(\.menu-detail-container\) button \{\s*-webkit-tap-highlight-color: transparent;\s*\}/);
  expect(lies('RecipeDetail.css')).toMatch(/\.mobile-action-buttons \{[^}]*-webkit-tap-highlight-color: transparent;/);
});
