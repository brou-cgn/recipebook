/**
 * JSON für einen script-Block einer HTML-Seite (Tech-Check F6, S55).
 *
 * JSON.stringify lässt `<` stehen, für den HTML-Parser könnte ein Text den Block damit vorzeitig beenden. Als \u003c ist
 * es für jeden JSON- und JavaScript-Parser dasselbe Zeichen. U+2028 und U+2029 lesen ältere Parser als Zeilenumbruch.
 *
 * Was eine Function in einen script-Block setzt, geht durch diesen Helfer; erzwungen durch jsonImScript.test.js.
 */

/**
 * @param {*} wert - alles, was JSON.stringify kennt
 * @return {string} JSON, das in einem script-Block stehen darf
 */
function jsonImScript(wert) {
  return JSON.stringify(wert)
      .replace(/</g, '\\u003c')
      .replace(/\u2028/g, '\\u2028')
      .replace(/\u2029/g, '\\u2029');
}

module.exports = {jsonImScript};
