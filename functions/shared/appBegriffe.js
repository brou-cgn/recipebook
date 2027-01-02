/**
 * Wie die App ihre Bereiche, Knöpfe und Listen auf Englisch und Französisch nennt (Vorhaben Mehrsprachigkeit,
 * docs/vorhaben/mehrsprachigkeit.md, PR 6w). Die Einträge der Kochschule erklären die Bedienung und nennen dabei
 * Beschriftungen („Tippe auf „Bewerten““). Übersetzt die KI sie frei, sucht man den Knopf vergeblich; deshalb stehen
 * die passenden im Prompt (shared/namenUebersetzung.js).
 *
 * Maßgeblich sind die Wörterbücher der App (src/i18n/texte). Von dort stammt jede Zeile: Schlüssel, Deutsch, Englisch,
 * Französisch und, wo ein Wort zweierlei heißt, was gemeint ist. src/i18n/appBegriffe.test.js prüft, dass beide gleich lauten und dass keine Beschriftung aus
 * public/FAQ.md fehlt.
 */
const APP_BEGRIFFE = [
  ['bereiche.kueche', 'Küche', 'Kitchen', 'Cuisine', 'Startseite'],
  ['bereiche.kochbuch', 'Kochbuch', 'Cookbook', 'Recettes'],
  ['bereiche.festtafel', 'Festtafel', 'Feast', 'Festin'],
  ['bereiche.events', 'Events', 'Events', 'Événements'],
  ['bereiche.kochatelier', 'Kochatelier', 'Cooking studio', 'Atelier cuisine'],
  ['bereiche.atelier', 'Atelier', 'Studio', 'Atelier'],
  ['bereiche.chefkoch', 'Chefkoch', 'Chef', 'Chef'],
  ['bereiche.kochschule', 'Kochschule', 'Cooking school', 'École de cuisine'],
  ['startseite.meineKochideen', 'Meine Kochideen', 'My cooking ideas', 'Mes idées de cuisine'],
  ['startseite.meineAlltagsklassiker', 'Meine Alltagsklassiker', 'My everyday classics', 'Mes classiques du quotidien'],
  ['startseite.imTrend', 'Im Trend', 'Trending', 'Tendances'],
  ['startseite.saisonal', 'Saisonale Rezepte', 'Seasonal recipes', 'Recettes de saison'],
  ['startseite.neu', 'Neue Rezepte', 'New recipes', 'Nouvelles recettes'],
  ['startseite.relevant', 'Relevante Rezepte', 'Relevant recipes', 'Recettes pertinentes'],
  ['startseite.mehr', 'mehr', 'more', 'plus'],
  ['startseite.fuerDichEntdeckt', 'Für dich entdeckt', 'Discovered for you', 'Découvert pour toi'],
  ['startseite.neuesRezept', 'Neues Rezept hinzufügen', 'Add new recipe', 'Ajouter une nouvelle recette'],
  ['kochbuch.sortRelevanz', 'Nach Relevanz', 'By relevance', 'Par pertinence'],
  ['kochbuch.sortBewertung', 'Nach Bewertung', 'By rating', 'Par note'],
  ['kochbuch.tutorials', 'Tutorials', 'Tutorials', 'Tutoriels'],
  ['kochbuch.kueche', 'Küche', 'Cuisine', 'Cuisine', 'Filter nach Kulinarik'],
  ['kochbuch.favoriten', 'Favoriten', 'Favourites', 'Favoris'],
  ['kochbuch.saisonal', 'Saisonal', 'Seasonal', 'De saison'],
  ['kochbuch.privatesRezeptHinzufuegen', 'Privates Rezept hinzufügen', 'Add private recipe', 'Ajouter une recette privée'],
  ['kochbuch.meinKochbuch', 'Mein Kochbuch', 'My cookbook', 'Mes recettes'],
  ['tagesmenu.zumTagesmenue', 'Zum Tagesmenü', 'To the daily menu', 'Vers le menu du jour'],
  ['tagesmenu.zurueckZumStapel', 'Zurück zum Swipestapel', 'Back to the swipe stack', 'Retour à la pile'],
  ['tagesmenu.menuePrompt', 'Erzähl, wie war es?', 'Tell us, how was it?', 'Raconte, c’était comment\u00a0?'],
  ['tagesmenu.menueEnttaeuscht', 'Ich bin enttäuscht', 'I’m disappointed', 'Ça m’a déçu'],
  ['tagesmenu.menueZweiteChance', 'Zweite Chance, bitte', 'Second chance, please', 'Une deuxième chance, s’il te plaît'],
  ['tagesmenu.menueMalWieder', 'Koche ich mal wieder', 'I’ll cook it again sometime', 'Je le referai un jour'],
  ['tagesmenu.menueRegelmaessig', 'Koche ich regelmäßig', 'I cook it regularly', 'Je le cuisine régulièrement'],
  ['tagesmenu.meineAuswahl', 'Meine Auswahl', 'My selection', 'Ma sélection'],
  ['rezeptansicht.favoritHinzufuegen', 'Zu Favoriten hinzufügen', 'Add to favourites', 'Ajouter aux favoris'],
  ['rezeptansicht.versionOhneBeschreibung', 'Ohne Beschreibung weiter', 'Continue without a description', 'Continuer sans description'],
  ['rezeptansicht.einkaufsliste', 'Einkaufsliste', 'Shopping list', 'Liste de courses'],
  ['rezeptansicht.einkaufslisteOeffnen', 'Einkaufsliste öffnen', 'Open shopping list', 'Ouvrir la liste de courses'],
  ['rezeptansicht.kochdatumErfassen', 'Kochdatum erfassen', 'Record cooking date', 'Noter quand tu l’as cuisinée'],
  ['rezeptansicht.rezeptDrucken', 'Rezept drucken', 'Print recipe', 'Imprimer la recette'],
  ['rezeptansicht.rezeptVeroeffentlichen', 'Rezept veröffentlichen', 'Publish recipe', 'Publier la recette'],
  ['rezeptansicht.naehrwerteBerechnen', 'Nährwerte berechnen', 'Calculate nutrition', 'Calculer les valeurs nutritionnelles'],
  ['rezeptformular.eigeneVersion', 'Eigene Version erstellen', 'Create your own version', 'Créer ta propre version'],
  ['rezeptformular.kiEinarbeiten', 'Änderungen einarbeiten', 'Apply changes', 'Intégrer les modifications'],
  ['rezeptformular.scanTitel', 'Rezept mit Kamera scannen', 'Scan recipe with the camera', 'Scanner une recette avec l’appareil photo'],
  ['rezeptformular.webimport', 'Webimport', 'Web import', 'Import web'],
  ['rezeptformular.fotoscan', 'Fotoscan', 'Photo scan', 'Scan photo'],
  ['rezeptimport.webTitel', 'Rezept von Website importieren', 'Import recipe from a website', 'Importer une recette depuis un site web'],
  ['rezeptimport.csvTitel', 'Rezept importieren', 'Import recipe', 'Importer une recette'],
  ['chefkochUndMehr.miseEnPlace', 'Meine Mise en Place', 'My mise en place', 'Ma mise en place'],
  ['chefkochUndMehr.eventplanung', 'Eventplanung', 'Event planning', 'Planification d’événements'],
  ['chefkochUndMehr.meinNetzwerk', 'Mein Netzwerk', 'My network', 'Mon réseau'],
  ['chefkochUndMehr.kuechenstars', 'Meine Küchenstars', 'My kitchen stars', 'Mes stars en cuisine'],
  ['gruppen.artKlassisch', 'Klassische Sammlung', 'Classic collection', 'Collection classique'],
  ['gruppen.artInteraktiv', 'Interaktive Liste', 'Interactive list', 'Liste interactive'],
  ['gruppen.mitgliedHinzufuegen', 'Mitglied hinzufügen', 'Add member', 'Ajouter un membre'],
  ['persoenlicheDaten.persoenlicheDaten', 'Persönliche Daten', 'Personal details', 'Données personnelles'],
  ['persoenlicheDaten.inspirationssammlung', 'Inspirationssammlung', 'Inspiration collection', 'Collection d’inspiration'],
  ['persoenlicheDaten.alltagsklassiker', 'Alltagsklassiker', 'Everyday classics', 'Classiques du quotidien'],
  ['festtafel.menueErstellen', 'Menü erstellen', 'Create menu', 'Créer un menu'],
  ['festtafel.mengenkalkulation', 'Mengenkalkulation (für Getränke)', 'Quantity calculation (for drinks)', 'Calcul des quantités (pour les boissons)'],
  ['ablaufplan.planen', 'Ablauf planen', 'Plan the cooking', 'Planifier la cuisine'],
  ['ablaufplan.zuZweit', 'Zu zweit', 'Two people', 'À deux'],
  ['gaeste.gaesteVerwalten', 'Gäste verwalten', 'Manage guests', 'Gérer les invités'],
  ['getraenke.einkaufVerbrauch', 'Einkauf & Verbrauch', 'Shopping & consumption', 'Achats et consommation'],
  ['allgemein.bearbeiten', 'Bearbeiten', 'Edit', 'Modifier'],
  ['vorrat.habeIch', 'Habe ich immer da', 'Always in my kitchen', 'Toujours chez moi'],
  ['vorrat.auswahlAendern', 'Auswahl ändern', 'Edit selection', 'Modifier la sélection'],
  ['einkaufsliste.zuruecksetzen', 'Zurücksetzen', 'Reset', 'Réinitialiser'],
  ['einkaufsliste.rezeptFehlt', 'Rezept fehlt', 'recipe missing', 'recette absente'],
  ['kochmodus.kochmodus', 'Kochmodus', 'Cooking mode', 'Mode cuisine'],
  ['kochmodus.kochmodusBeenden', 'Kochmodus beenden', 'Exit cooking mode', 'Quitter le mode cuisine'],
  ['kochmodus.heuteGekocht', 'Heute gekocht', 'Cooked today', 'Cuisinée aujourd’hui'],
  ['kochtagebuch.kochtagebuch', 'Kochtagebuch', 'Cooking diary', 'Journal de cuisine'],
  ['bewertung.bewerten', 'Bewerten', 'Rate', 'Noter'],
  ['bewertung.alleBewertungen', 'Alle Bewertungen', 'All ratings', 'Toutes les notes'],
  ['kopfzeile.kurzbefehlInstallieren', 'Kurzbefehl installieren', 'Install shortcut', 'Installer le raccourci'],
  ['kurzbefehlSchluessel.name', 'Kurzbefehl-Schlüssel', 'Shortcut key', 'Clé du raccourci'],
  ['naehrwerte.zusammensetzungAnzeigen', 'Zusammensetzung anzeigen', 'Show breakdown', 'Afficher le détail'],
  ['netzwerk.wasWirdSichtbar', 'Was wird sichtbar?', 'What becomes visible?', 'Qu’est-ce qui devient visible\u00a0?'],
];

/**
 * Die Begriffe, die in einem der Texte vorkommen, für den Prompt. Gesucht wird ohne Rücksicht auf Groß- und
 * Kleinschreibung („unter Chefkoch → persönliche Daten“), lieber einer zu viel als einer zu wenig.
 * @param {string[]} texte
 * @return {Array<{de: string, en: string, fr: string, wo?: string}>}
 */
function begriffeIn(texte) {
  const alles = texte.join('\n').toLowerCase();
  return APP_BEGRIFFE
      .filter(([, de]) => alles.includes(de.toLowerCase()))
      .map(([, de, en, fr, wo]) => ({de, en, fr, ...(wo ? {wo} : {})}));
}

module.exports = {APP_BEGRIFFE, begriffeIn};
