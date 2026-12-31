/**
 * Drehbuch: Vom Rezept in den Kochmodus (Kochbuch → Rezept → Portionen → Kochmodus → Timer).
 * Aufbau eines Drehbuchs: docs/setup/videos.md.
 */
const REZEPT = 'Linsensuppe mit Kreuzkümmel';

module.exports = {
  titel: 'Vom Rezept in den Kochmodus',
  // Start: Kochbuch, ganz oben. Ist für die Rolle die Startseite („Küche“) freigeschaltet, beginnt die App dort
  vorher: async (f) => {
    const kochbuch = f.page.locator('.bottom-navigation__tab[data-nav-key="recipes"]');
    if (await kochbuch.count()) await kochbuch.click();
    await f.page.getByText('Apfelkuchen vom Blech', { exact: true }).first().waitFor();
    await f.warte(1200);
  },
  szenen: [
    {
      text: 'Such dir im Kochbuch ein Rezept aus.',
      aktion: async (f) => {
        await f.warte(900);
        await f.scrolle(700, { dauer: 620, danach: 700 });
        await f.tippe(f.page.getByText(REZEPT, { exact: true }).first(), { danach: 1300 });
      },
    },
    {
      text: 'Stell ein, für wie viele du kochst. Die Mengen rechnen sich um.',
      sprecher: 'Stell ein, für wie viele du kochst. Die Mengen rechnen sich von selbst um.',
      aktion: async (f) => {
        await f.warte(700);
        await f.scrolle(470, { dauer: 620, danach: 800 });
        const plus = f.page.locator('.serving-control:visible .serving-btn').last();
        await f.tippe(plus, { danach: 550 });
        await f.tippe(plus, { danach: 1100 });
      },
    },
    {
      text: 'Ein Tipp auf das Kochmodus-Symbol, und es geht los.',
      aktion: async (f) => {
        await f.warte(500);
        await f.scrolle(-470, { von: { x: 250, y: 400 }, dauer: 560, danach: 800 });
        await f.tippe(f.page.locator('[aria-label="Kochmodus aktivieren"]').first(), { danach: 400 });
        await f.page.locator('.step-card').first().waitFor();
        await f.warte(1200);
      },
    },
    {
      text: 'Wische von Schritt zu Schritt. Der Bildschirm bleibt dabei an.',
      aktion: async (f) => {
        await f.warte(900);
        await f.wische({ x: 300, y: 300 }, { dx: -230, dauer: 380, danach: 1300 });
        await f.wische({ x: 300, y: 300 }, { dx: -230, dauer: 380, danach: 1200 });
      },
    },
    {
      text: 'Steht eine Zeit im Schritt, startest du den Timer mit einem Tipp.',
      aktion: async (f) => {
        await f.warte(1500);
        await f.tippe(f.page.locator('.step-card.active .step-timer-start-btn, .step-card .step-timer-start-btn:visible').first(), { danach: 2600 });
      },
    },
  ],
  ausklang: 1200,
};
