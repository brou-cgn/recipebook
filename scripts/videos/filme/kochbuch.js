/**
 * Drehbuch: die Rezeptübersicht (Seite „Kochbuch“). Regel R3: ein Video je Seite, kurz, nur was dort zu sehen ist.
 * Reihenfolge von oben nach unten: Sortier-Karussell, Kachel, Lupe, neues Rezept.
 * Aufbau eines Drehbuchs: docs/setup/videos.md.
 */
const karussell = (f, name) => f.page.locator('.sort-carousel-item', { hasText: name });

module.exports = {
  titel: 'Das Kochbuch',
  // Start: Kochbuch, ganz oben, alphabetisch. Ist für die Rolle die Startseite („Küche“) freigeschaltet, beginnt die App dort
  vorher: async (f) => {
    const kochbuch = f.page.locator('.bottom-navigation__tab[data-nav-key="recipes"]');
    if (await kochbuch.count()) await kochbuch.click();
    await f.page.getByText('Apfelkuchen vom Blech', { exact: true }).first().waitFor();
    await f.warte(1200);
  },
  szenen: [
    {
      text: 'Oben sortierst du das Kochbuch, zum Beispiel nach Bewertung.',
      aktion: async (f) => {
        // Die Leiste ist breiter als der Bildschirm: erst mit dem Finger weiterziehen, dann antippen
        const leiste = await f.page.locator('.sort-carousel').boundingBox();
        await f.wische({ x: 300, y: leiste.y + leiste.height / 2 }, { dx: -170, dauer: 460, danach: 600 });
        await f.tippe(karussell(f, 'Nach Bewertung'), { danach: 400 });
        await f.page.locator('.recipe-card h3').first().filter({ hasText: 'Spaghetti aglio e olio' }).waitFor();
        await f.warte(900);
      },
    },
    {
      text: 'Wische eine Kachel nach rechts und leg das Rezept in eine deiner Listen.',
      aktion: async (f) => {
        // Bis zum Symbol: Die Auswahl der Liste ist ein Fenster des Handys und lässt sich nicht aufnehmen
        const karte = await f.page.locator('.recipe-card').first().boundingBox();
        const start = { x: karte.x + 110, y: karte.y + 150 };
        await f.wische(start, { dx: 150, dauer: 460, danach: 400 });
        await f.page.locator('.recipe-card-swipe-wrapper--verschoben').first().waitFor();
        await f.warte(1500);
        await f.wische({ x: start.x + 130, y: start.y }, { dx: -150, dauer: 400, danach: 500 });
      },
    },
    {
      text: 'Die Lupe öffnet Suche und Filter, zum Beispiel nur Hauptspeisen.',
      aktion: async (f) => {
        await f.tippe(f.page.locator('.filter-button'), { danach: 300 });
        await f.page.locator('.mobile-search-panel').waitFor();
        await f.warte(1000);
        await f.tippe(f.page.locator('.mobile-search-filter-pill', { hasText: 'Hauptspeisen' }), { danach: 1300 });
        // Ein Tipp neben das Fenster schließt es; das Kochbuch zeigt dann nur noch die gefilterten Rezepte
        await f.tippe({ x: 195, y: 190 }, { danach: 300 });
        await f.page.locator('.mobile-search-overlay').waitFor({ state: 'detached' });
        await f.warte(900);
      },
    },
    {
      text: 'Unten rechts legst du ein neues Rezept an.',
      aktion: async (f) => {
        await f.tippe(f.page.locator('.add-icon-button'), { danach: 300 });
        await f.page.getByRole('heading', { name: 'Neues Rezept hinzufügen' }).waitFor();
        await f.warte(1200);
      },
    },
  ],
  ausklang: 1000,
};
