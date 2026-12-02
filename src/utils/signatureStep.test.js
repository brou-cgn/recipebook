import { isSignatureStep, withSignatureStep } from './signatureStep';

const SATZ = 'Guten Appetit!';
const signatur = { type: 'step', text: SATZ, isAuthorSignature: true };

describe('isSignatureStep', () => {
  test('erkennt einen markierten Schritt, auch mit anderem Text', () => {
    expect(isSignatureStep({ type: 'step', text: 'Alter Satz', isAuthorSignature: true }, SATZ)).toBe(true);
  });

  test('erkennt Altbestand über den Text (String oder Objekt, Leerraum egal)', () => {
    expect(isSignatureStep('  Guten Appetit!  ', SATZ)).toBe(true);
    expect(isSignatureStep({ type: 'step', text: SATZ }, SATZ)).toBe(true);
  });

  test('eine Überschrift mit dem Text ist kein Signature-Satz', () => {
    expect(isSignatureStep({ type: 'heading', text: SATZ }, SATZ)).toBe(false);
  });

  test('ohne Signature-Satz zählt nur die Markierung', () => {
    expect(isSignatureStep({ type: 'step', text: '' }, '')).toBe(false);
    expect(isSignatureStep('Schritt', undefined)).toBe(false);
  });
});

describe('withSignatureStep', () => {
  const schritt = { type: 'step', text: 'Schritt 1' };

  test('hängt den Satz an, wenn das Rezept keinen hat', () => {
    expect(withSignatureStep([schritt], { signatureSatz: `  ${SATZ} ` })).toEqual([schritt, signatur]);
  });

  test('verändert das übergebene Array nicht', () => {
    const steps = [schritt];
    withSignatureStep(steps, { signatureSatz: SATZ });
    expect(steps).toEqual([schritt]);
  });

  test('ohne Signature-Satz bleibt alles wie es ist', () => {
    const steps = [schritt];
    expect(withSignatureStep(steps, { signatureSatz: '   ' })).toBe(steps);
    expect(withSignatureStep(steps, {})).toBe(steps);
  });

  test('kein zweiter Satz, wenn schon ein markierter da ist - auch ein älterer Wortlaut', () => {
    const alt = { type: 'step', text: 'Lasst es euch schmecken!', isAuthorSignature: true };
    const steps = [schritt, alt];
    expect(withSignatureStep(steps, { signatureSatz: SATZ })).toBe(steps);
  });

  test('Altbestand: ein gleichlautender Schritt wird markiert statt doppelt angehängt', () => {
    expect(withSignatureStep([schritt, { type: 'step', text: SATZ }], { signatureSatz: SATZ }))
      .toEqual([schritt, signatur]);
  });

  test('beim Bearbeiten entfernter Satz wird nicht wieder angehängt', () => {
    const steps = [schritt];
    expect(withSignatureStep(steps, { signatureSatz: SATZ, storedSteps: [schritt, signatur] })).toBe(steps);
    expect(withSignatureStep(steps, { signatureSatz: SATZ, storedSteps: ['Schritt 1', SATZ] })).toBe(steps);
  });

  test('gespeicherte Schritte ohne Satz verhindern das Anhängen nicht', () => {
    expect(withSignatureStep([schritt], { signatureSatz: SATZ, storedSteps: ['Schritt 1'] }))
      .toEqual([schritt, signatur]);
  });
});
