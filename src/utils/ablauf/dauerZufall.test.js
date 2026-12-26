import { aendereZufaelligeDauern } from './__fixtures__/dauerZufall';

it('bleibt bei 500 geänderten Dauern gültig, die andere Hälfte der 1.000 steht in dauerZufallZwei.test.js', () => {
  const zahl = aendereZufaelligeDauern(1, 500);
  expect(zahl.direkt).toBeGreaterThan(250);
  expect(zahl.spaeter).toBeGreaterThan(80);
  expect(zahl.laenger).toBeGreaterThan(0);
  expect(zahl.danach).toBeGreaterThan(150);
  expect(zahl.behalten).toBeGreaterThan(300);
}, 120000);
