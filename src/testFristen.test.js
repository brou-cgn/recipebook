import { getConfig } from '@testing-library/react';

// Die Fristen stehen an zwei Stellen (src/setupTests.js, jest.config.js) und wirken nur zusammen.
describe('Fristen der Tests', () => {
  const { asyncUtilTimeout } = getConfig();

  test('findBy… und waitFor warten fünf Sekunden, auch über @testing-library/react', () => {
    expect(asyncUtilTimeout).toBe(5000);
  });

  // Sonst käme „Exceeded timeout“ der Meldung von findBy zuvor, die sagt, was fehlt
  test('ein Test darf länger dauern als eine einzelne Wartezeit', () => {
    expect(require('../jest.config').testTimeout).toBeGreaterThan(asyncUtilTimeout);
  });
});
