import { aendereMitAufgaben } from './__fixtures__/aufgabenZufall';

it('bleibt bei 500 Änderungen mit Aufgaben gültig, die andere Hälfte der 1.000 steht in aufgabenZufallZwei.test.js', () => {
  const zahl = aendereMitAufgaben(1, 500);
  expect(zahl.gelegt).toBeGreaterThan(150);
  expect(zahl.amKochbeginn).toBeGreaterThan(15);
  expect(zahl.gewandert).toBeGreaterThan(20);
  expect(zahl.dauer).toBeGreaterThan(80);
  expect(zahl.spaeter).toBeGreaterThan(3);
  expect(zahl.weg).toBeGreaterThan(30);
  expect(zahl.wiederDa).toBeGreaterThan(50);
}, 120000);
