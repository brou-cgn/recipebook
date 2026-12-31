import { useCallback } from 'react';
import { useSprache, useTexte } from '../contexts/SpracheContext';
import startseiteTexte from '../i18n/texte/startseite';
import { listenAnzeigeName } from '../utils/fuerDichEntdeckt';
import { namenFassungen, uebersetzterText } from '../i18n/textUebersetzung';
import { suchText } from '../utils/suchText';

/**
 * Anzeigename einer Liste in der geltenden Sprache (Mehrsprachigkeit PR 6p, PR 6s, PR 6u): die Systemliste
 * „Für dich entdeckt“ und die öffentliche Gruppe über die Wörterbücher, eigene Namen über ihre Übersetzung
 * (`textUebersetzung`, nur mit der Berechtigung sprachwahl), sonst wie gespeichert (listenAnzeigeName).
 * @returns {(liste: object) => string}
 */
export default function useListenName() {
  const t = useTexte(startseiteTexte);
  const { sprache, inhalteUebersetzen } = useSprache();
  return useCallback(
    (liste) => listenAnzeigeName(liste, t, { sprache, aktiv: inhalteUebersetzen }),
    [t, sprache, inhalteUebersetzen],
  );
}

/**
 * Beschreibung einer Liste in der geltenden Sprache (PR 6u), getrimmt; leer, wenn sie keine hat.
 * @returns {(liste: object) => string}
 */
export function useListenBeschreibung() {
  const { sprache, inhalteUebersetzen } = useSprache();
  return useCallback(
    (liste) => uebersetzterText(liste, 'description', sprache, inhalteUebersetzen),
    [sprache, inhalteUebersetzen],
  );
}

/**
 * Rubrik über dem Thema der Liste „Für dich entdeckt“ („Saison“, „Erinnerung“) in der geltenden Sprache,
 * getrimmt; leer, wenn sie keine hat.
 * @returns {(liste: object) => string}
 */
export function useListenRubrik() {
  const { sprache, inhalteUebersetzen } = useSprache();
  return useCallback(
    (liste) => uebersetzterText(liste, 'rubrik', sprache, inhalteUebersetzen, 'themeLabel'),
    [sprache, inhalteUebersetzen],
  );
}

/**
 * Für die Suche nach Listen: angezeigter Name, Original und Übersetzungen (ohne Doppelte), damit „Grill“
 * auf Englisch auch „Grillabend“ findet und „Barbecue“ dieselbe Liste.
 * @returns {(liste: object) => string[]}
 */
export function useListenNamenSuche() {
  const listenName = useListenName();
  const { inhalteUebersetzen } = useSprache();
  return useCallback(
    (liste) => [...new Set([listenName(liste), ...namenFassungen(liste, inhalteUebersetzen)])],
    [listenName, inhalteUebersetzen],
  );
}

/**
 * @param {string[]} fassungen - aus useListenNamenSuche
 * @param {string} suche - Suchbegriff; Groß-/Kleinschreibung und Akzente zählen nicht (suchText.js)
 * @returns {boolean}
 */
export const passtZurSuche = (fassungen, suche) => {
  const s = suchText(suche);
  return fassungen.some((name) => suchText(name).includes(s));
};
