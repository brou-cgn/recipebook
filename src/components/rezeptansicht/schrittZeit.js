import { formatRemaining } from '../../utils/cookingSessionStatus';

// Erkennt eine Zeitangabe im deutschen Original: „10 Minuten“, „2 Stunden“, „45 Sek“
const ZEIT = /(\d+(?:[.,]\d+)?)\s*(Stunden?|h\b|Minuten?|Min\.?|Sekunden?|Sek\.?)/i;

const ART = [
  { art: 'Stunden', sekunden: 3600, passt: (einheit) => einheit === 'h' || einheit.startsWith('stund') },
  { art: 'Minuten', sekunden: 60, passt: (einheit) => einheit.startsWith('min') },
  { art: 'Sekunden', sekunden: 1, passt: () => true },
];

/**
 * Die erste Zeitangabe eines Schritts, für seinen Timer.
 *
 * @param {string} text - Schritt im Original
 * @param {function(string, object): string} t - Texte des Kochmodus: Die Dauer steht in der geltenden Sprache da (Mehrsprachigkeit PR 6a)
 * @returns {{sekunden: number, lang: string, kurz: string}|null} lang für Beschriftung und Alarm, kurz für den Knopf der Schrittkarte:
 *   „90 Minuten“ und „90 Min.“
 */
export function zeitImSchritt(text, t) {
  const treffer = ZEIT.exec(text);
  if (!treffer) return null;
  const anzahl = parseFloat(treffer[1].replace(',', '.'));
  const einheit = treffer[2].toLowerCase();
  const { art, sekunden } = ART.find(({ passt }) => passt(einheit));
  return { sekunden: Math.round(anzahl * sekunden), lang: t(`dauer${art}`, { anzahl }), kurz: t(`dauer${art}Kurz`, { anzahl }) };
}

/** Restzeit im Timer eines Schritts: „05:00“, ab einer Stunde „1:05:00“ */
export const restzeit = (sekunden) => formatRemaining(sekunden).padStart(5, '0');
