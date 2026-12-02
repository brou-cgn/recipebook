// Signature-Satz aus den persönlichen Einstellungen als letzter Zubereitungsschritt.
//
// Der Schritt trägt `isAuthorSignature: true`, damit Funktionen, die Schritttexte
// umschreiben (z. B. „Zubereitungsschritte umformulieren“), ihn erkennen und
// auslassen. Rezepte aus der Zeit vor dieser Markierung können den Satz als
// gewöhnlichen Schritt enthalten; er wird über den Text erkannt.

const stepText = (item) => (typeof item === 'string' ? item : item?.text || '').trim();

/**
 * Ist dieser Schritt ein Signature-Satz: markiert, oder (Altbestand) ein
 * Schritt mit genau dem Text des aktuellen Signature-Satzes?
 */
export function isSignatureStep(item, signatureSatz) {
  if (item && typeof item === 'object' && item.isAuthorSignature === true) return true;
  if (item && typeof item === 'object' && item.type === 'heading') return false;
  const satz = (signatureSatz || '').trim();
  return Boolean(satz) && stepText(item) === satz;
}

/**
 * Ergänzt den Signature-Satz als letzten Schritt, wenn das Rezept noch keinen hat.
 *
 * @param {Array<{type: string, text: string}>} steps - die zu speichernden Schritte
 *   (Objekte, leere bereits entfernt)
 * @param {Object} options
 * @param {string} [options.signatureSatz] - Signature-Satz des Nutzers
 * @param {Array} [options.storedSteps] - Schritte des Rezepts, wie es geladen wurde
 *   (leer bei einem neuen Rezept). Hatte es einen Signature-Satz und fehlt er in
 *   `steps`, hat der Nutzer ihn beim Bearbeiten entfernt: dann nicht wieder anhängen.
 * @returns {Array} neue Schritte; `steps` selbst bleibt unverändert
 */
export function withSignatureStep(steps, { signatureSatz, storedSteps = [] } = {}) {
  const satz = (signatureSatz || '').trim();
  if (!satz) return steps;

  if (steps.some((item) => item.isAuthorSignature === true)) return steps;

  // Altbestand: der Satz steht schon als gewöhnlicher Schritt drin. Nicht doppelt
  // anhängen, sondern markieren, damit das Umformulieren ihn künftig auslässt.
  const legacyIndex = steps.findIndex((item) => isSignatureStep(item, satz));
  if (legacyIndex >= 0) {
    return steps.map((item, index) => (
      index === legacyIndex ? { ...item, isAuthorSignature: true } : item
    ));
  }

  if ((storedSteps || []).some((item) => isSignatureStep(item, satz))) return steps;

  return [...steps, { type: 'step', text: satz, isAuthorSignature: true }];
}
