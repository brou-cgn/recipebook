import { alsDatum, alsMs } from './zeitstempel';

const TAG = new Date('2026-05-04T10:00:00.000Z');

describe('Zeitangaben lesen (Tech-Check A18)', () => {
  test.each([
    ['Timestamp', { toDate: () => TAG }],
    ['ISO-Text', '2026-05-04T10:00:00.000Z'],
    ['Date', TAG],
    ['Millisekunden', TAG.getTime()],
  ])('%s', (_name, wert) => {
    expect(alsDatum(wert)).toEqual(TAG);
    expect(alsMs(wert)).toBe(TAG.getTime());
  });

  test.each([[undefined], [null], [''], ['kein Datum'], [{}], [{ toDate: () => null }], [{ toDate: () => new Date(NaN) }]])(
    'ohne gültiges Datum null: %p',
    (wert) => {
      expect(alsDatum(wert)).toBeNull();
      expect(alsMs(wert)).toBeNull();
    }
  );
});
