/**
 * Browser-Umgebung der Tests (jsdom), die nach jedem Test sofort aufräumt (Tech-Check T7).
 *
 * Die Testing Library entfernt die gezeichneten Seiten erst in ihrem afterEach. Bis dahin kommen noch Antworten an, auf die
 * der Test nicht mehr wartet (Icons, Einstellungen, Listen), und React meldet für jede „not wrapped in act“, obwohl der Seite
 * niemand mehr zusieht. Hier läuft dasselbe Aufräumen gleich nach der letzten Zeile des Tests.
 */
const { TestEnvironment } = require('jest-environment-jsdom');

const vonTestingLibrary = ({ hookType, asyncError }) => hookType === 'afterEach'
  && /@testing-library[\\/]react[\\/]/.test(asyncError.stack.split('\n')[1]);

module.exports = class extends TestEnvironment {
  handleTestEvent(ereignis) {
    if (ereignis.name === 'add_hook' && vonTestingLibrary(ereignis)) this.raeumeAuf = ereignis.fn;
    if (ereignis.name === 'test_start' && this.raeumeAuf) this.raeumeNachTestAuf(ereignis.test);
  }

  raeumeNachTestAuf(test) {
    const { fn } = test;
    // Tests mit `done` melden ihr Ende selbst: Für sie bleibt es beim afterEach
    if (!fn || fn.length > 0) return;
    const { raeumeAuf } = this;
    test.fn = function mitAufraeumen(...args) {
      let ergebnis;
      try {
        ergebnis = fn.apply(this, args);
      } catch (fehler) {
        raeumeAuf();
        throw fehler;
      }
      if (typeof ergebnis?.then === 'function') return ergebnis.finally(raeumeAuf);
      raeumeAuf();
      return ergebnis;
    };
  }
};
