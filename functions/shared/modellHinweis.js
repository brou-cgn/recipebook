/**
 * KI-Modelle in der täglichen Recalc-Mail (Tech-Check F29). Google schaltet Gemini-Modelle mit
 * Ankündigung ab (gemini-2.5-flash wurde zum 01.12.2026 still umgeleitet). Die Mail nennt deshalb
 * jeden Tag die Modelle aus shared/geminiConfig.js mit Abschaltdatum und Prüfdatum und warnt:
 * - ab 60 Tagen vor dem angekündigten Abschaltdatum,
 * - wenn das Abschaltdatum zuletzt vor mehr als 90 Tagen nachgesehen wurde.
 * Rein, ohne Firestore und ohne Netz: Die Daten stehen in GEMINI_MODELLE.
 */

const {GEMINI_MODELLE} = require('./geminiConfig');
const {escapeHtml} = require('./common');

const WARNUNG_TAGE_VOR_ABSCHALTUNG = 60;
const PRUEFUNG_HOECHSTENS_TAGE = 90;
const TAG_MS = 24 * 60 * 60 * 1000;
const ISO_DATUM = /^(\d{4})-(\d{2})-(\d{2})$/;
const ZEITZONE = 'Europe/Berlin';

/**
 * Tag eines 'JJJJ-MM-TT' als Tageszahl (UTC-Mitternacht / Tag), null bei ungültigem Datum.
 * @param {*} iso
 * @return {number|null}
 */
function tagNummer(iso) {
  const treffer = typeof iso === 'string' ? ISO_DATUM.exec(iso) : null;
  if (!treffer) return null;
  const [jahr, monat, tag] = treffer.slice(1).map(Number);
  const zeit = Date.UTC(jahr, monat - 1, tag);
  const datum = new Date(zeit);
  // 2026-02-30 und Ähnliches nicht still auf den März schieben
  if (datum.getUTCFullYear() !== jahr || datum.getUTCMonth() !== monat - 1 || datum.getUTCDate() !== tag) return null;
  return Math.round(zeit / TAG_MS);
}

/**
 * Der heutige Tag in Berlin als Tageszahl wie tagNummer.
 * @param {number} jetzt - Date.now()
 * @return {number}
 */
function heute(jetzt) {
  return tagNummer(new Date(jetzt).toLocaleDateString('sv-SE', {timeZone: ZEITZONE}));
}

/**
 * 'JJJJ-MM-TT' als 'TT.MM.JJJJ'.
 * @param {string} iso
 * @return {string}
 */
function datumDeutsch(iso) {
  const [jahr, monat, tag] = iso.split('-');
  return `${tag}.${monat}.${jahr}`;
}

/**
 * Je Modell: Name, Zweck, Abschaltdatum, Prüfdatum und die Warnungen.
 * @param {number} [jetzt=Date.now()]
 * @param {object} [modelle=GEMINI_MODELLE] - wie GEMINI_MODELLE, für Tests
 * @return {Array<{aufgabe: string, name: string, zweck: string, abschaltung: (string|null),
 *   geprueftAm: (string|null), warnungen: string[]}>}
 */
function modellHinweise(jetzt = Date.now(), modelle = GEMINI_MODELLE) {
  const tag = heute(jetzt);
  return Object.entries(modelle).map(([aufgabe, modell]) => {
    const warnungen = [];
    const abschaltTag = tagNummer(modell.abschaltung);
    if (modell.abschaltung != null && abschaltTag === null) {
      warnungen.push(`Abschaltdatum „${modell.abschaltung}“ ist kein Datum (JJJJ-MM-TT)`);
    } else if (abschaltTag !== null) {
      const tage = abschaltTag - tag;
      const datum = datumDeutsch(modell.abschaltung);
      if (tage < 0) {
        warnungen.push(`seit ${datum} abgeschaltet – Modell in shared/geminiConfig.js wechseln`);
      } else if (tage <= WARNUNG_TAGE_VOR_ABSCHALTUNG) {
        const wann = tage === 0 ? 'heute' : tage === 1 ? 'morgen' : `in ${tage} Tagen`;
        warnungen.push(`wird am ${datum} abgeschaltet (${wann}) – Modell in shared/geminiConfig.js wechseln`);
      }
    }
    const pruefTag = tagNummer(modell.geprueftAm);
    if (pruefTag === null) {
      warnungen.push('Prüfdatum fehlt – Abschaltdatum nachsehen und geprueftAm in shared/geminiConfig.js setzen');
    } else if (tag - pruefTag > PRUEFUNG_HOECHSTENS_TAGE) {
      warnungen.push(`Abschaltdatum zuletzt vor ${tag - pruefTag} Tagen geprüft – nachsehen und geprueftAm ` +
        'in shared/geminiConfig.js aktualisieren');
    }
    return {
      aufgabe,
      name: modell.name,
      zweck: modell.zweck,
      abschaltung: abschaltTag === null ? null : modell.abschaltung,
      geprueftAm: pruefTag === null ? null : modell.geprueftAm,
      warnungen,
    };
  });
}

/**
 * Abschnitt „KI-Modelle“ für die Recalc-Mail.
 * @param {number} [jetzt=Date.now()]
 * @param {object} [modelle=GEMINI_MODELLE]
 * @return {{text: string, html: string, betreff: (string|undefined)}} `betreff` steht im Betreff der Mail: mindestens ein Modell
 *   braucht Aufmerksamkeit
 */
function buildModellHinweisSection(jetzt = Date.now(), modelle = GEMINI_MODELLE) {
  const hinweise = modellHinweise(jetzt, modelle);
  const zeile = (h) => `${h.zweck}: ${h.name} – Abschaltung: ` +
    `${h.abschaltung ? datumDeutsch(h.abschaltung) : 'nicht angekündigt'}` +
    ` (geprüft am ${h.geprueftAm ? datumDeutsch(h.geprueftAm) : '–'})`;

  let text = '\nKI-Modelle:\n';
  for (const h of hinweise) {
    text += `- ${zeile(h)}\n`;
    for (const warnung of h.warnungen) text += `  ⚠️ ${warnung}\n`;
  }
  text += 'Abschaltdaten: https://aistudio.google.com/docs/deprecations\n';

  const html = `
      <h3>KI-Modelle</h3>
      <ul>${hinweise.map((h) => `<li>${escapeHtml(zeile(h))}` +
        h.warnungen.map((warnung) => `<br><span style="color:#c62828">⚠️ ${escapeHtml(warnung)}</span>`).join('') +
        '</li>').join('')}</ul>
      <p style="color:#666;font-size:12px">Abschaltdaten: ` +
    '<a href="https://aistudio.google.com/docs/deprecations">aistudio.google.com/docs/deprecations</a></p>';

  return {text, html, betreff: hinweise.some((h) => h.warnungen.length > 0) ? '⚠️ KI-Modell prüfen' : undefined};
}

module.exports = {
  WARNUNG_TAGE_VOR_ABSCHALTUNG,
  PRUEFUNG_HOECHSTENS_TAGE,
  modellHinweise,
  buildModellHinweisSection,
};
