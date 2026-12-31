/**
 * Drehbuch: der Kochmodus (die Ansicht für den Herd). Regel R3: ein Video je Seite, kurz, nur was dort zu sehen ist.
 * Der Weg dorthin (Kochbuch, Rezept, Kochmodus-Symbol) liegt vor der Aufnahme; er gehört zur Rezeptansicht.
 * Aufbau eines Drehbuchs: docs/setup/videos.md.
 */
const REZEPT = 'Linsensuppe mit Kreuzkümmel';

module.exports = {
  titel: 'Der Kochmodus',
  // Start: Kochmodus des Rezepts, erster Schritt
  vorher: async (f) => {
    const kochbuch = f.page.locator('.bottom-navigation__tab[data-nav-key="recipes"]');
    if (await kochbuch.count()) await kochbuch.click();
    await f.page.getByText(REZEPT, { exact: true }).first().click();
    await f.page.locator('[aria-label="Kochmodus aktivieren"]').first().click();
    await f.page.locator('.step-card').first().waitFor();
    await f.warte(1200);
  },
  szenen: [
    {
      text: 'Wische von Schritt zu Schritt. Der Bildschirm bleibt dabei an.',
      aktion: async (f) => {
        await f.wische({ x: 300, y: 300 }, { dx: -230, dauer: 380, danach: 1300 });
        await f.wische({ x: 300, y: 300 }, { dx: -230, dauer: 380, danach: 900 });
      },
    },
    {
      text: 'Steht eine Zeit im Schritt, startest du den Timer mit einem Tipp.',
      aktion: async (f) => {
        await f.tippe(f.page.locator('.step-card.active .step-timer-start-btn').first(), { danach: 2600 });
      },
    },
    {
      text: 'Die Lasche am Rand beendet den Kochmodus.',
      aktion: async (f) => {
        await f.tippe(f.page.locator('[aria-label="Kochmodus beenden"]').first(), { danach: 300 });
        await f.page.locator('[aria-label="Kochmodus aktivieren"]').first().waitFor();
        await f.warte(1100);
      },
    },
  ],
  ausklang: 1000,
};
