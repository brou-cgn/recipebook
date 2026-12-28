import React, { useEffect, useState } from 'react';
import { useTexte } from '../contexts/SpracheContext';
import { findeText } from '../i18n/texte';
import rezeptansichtTexte, { VERSION_MELDUNGEN } from '../i18n/texte/rezeptansicht';
import KiEingabeOverlay from './KiEingabeOverlay';

const MAX_LENGTH = 2000;

/**
 * Meldung beim Einarbeiten in der geltenden Sprache (Mehrsprachigkeit PR 6o): bekannte deutsche
 * Meldungen der Cloud Function über ihren Schlüssel, andere so, wie sie kommen, ohne Meldung der
 * eigene Ersatztext.
 * @param {string} meldung - message des Fehlers aus onApply
 * @param {Function} t - Übersetzungsfunktion für rezeptansicht.js
 */
function versionFehlerText(meldung, t) {
  if (!meldung) return t('versionFehler');
  const treffer = findeText(rezeptansichtTexte, meldung, VERSION_MELDUNGEN);
  return treffer ? t(treffer.schluessel, treffer.werte) : meldung;
}

// Gleiche Schwellen wie useRezeptFormat (hooks/useTabletOrientation.js): bis dahin zeigt das Rezept den runden
// "Eigene Version erstellen"-Button (FAB), der hier zugleich "Weiter" ist.
const TABLET_BREAKPOINT = 768;
const MOBILE_BREAKPOINT = 480;
const hasVersionFab = () => window.innerWidth <= TABLET_BREAKPOINT || window.innerHeight <= MOBILE_BREAKPOINT;

/**
 * Texte je Einsatz: „version“ beim Erstellen einer eigenen Version (Rezeptansicht),
 * „bearbeiten“ beim Bearbeiten mit KI im Rezeptformular (das aktuelle Rezept wird geändert).
 */
const MODUS_TEXTE = {
  version: {
    dialog: 'eigeneVersion',
    feld: 'versionWasAnders',
    platzhalter: 'versionPlatzhalter',
    weiter: 'versionErstellen',
    weiterOhneText: 'versionOhneBeschreibung',
  },
  bearbeiten: {
    dialog: 'kiBearbeiten',
    feld: 'kiBearbeitenWasAendern',
    platzhalter: 'kiBearbeitenPlatzhalter',
    weiter: 'kiBearbeitenEinarbeiten',
    weiterOhneText: 'kiBearbeitenOhneAenderung',
  },
};

/**
 * Vorschritt von "Eigene Version erstellen" (Berechtigung versionDictation):
 * Die Abwandlung wird frei beschrieben (getippt oder über das Mikrofon der
 * System-Tastatur diktiert); danach arbeitet die KI sie ins Rezept ein und das
 * Formular öffnet sich zur Kontrolle. Einen eigenen Mikrofon-Knopf gibt es nicht
 * mehr: iOS fragt die Freigabe in der Homescreen-App bei jedem Start neu ab.
 * Mit modus "bearbeiten" derselbe Schritt im Formular "Rezept bearbeiten": Die KI
 * arbeitet die Beschreibung in das aktuelle Rezept ein (RecipeForm).
 *
 * @param {Object} props
 * @param {Object} props.recipe - das Rezept, von dem die Version abgeleitet wird
 * @param {(description: string) => Promise<void>} props.onApply - wirft bei Fehlern
 * @param {Function} props.onSkip - Formular ohne Beschreibung öffnen
 * @param {Function} props.onCancel
 * @param {(hasText: boolean) => void} [props.onHasTextChange] - meldet, ob schon Text erfasst ist
 * @param {{current: ?Function}} [props.continueRef] - bekommt die Weiter-Aktion
 *   (ohne Text: onSkip, mit Text: einarbeiten) für den Versionsbutton des Rezepts
 * @param {'version'|'bearbeiten'} [props.modus='version'] - wählt die Texte
 * @param {() => boolean} [props.hasFab] - ob der runde Button des Aufrufers sichtbar ist
 *   und "Weiter" übernimmt (dann kein eigener Weiter-Button in der Pille)
 */
function RecipeVersionDescribe({ onApply, onSkip, onCancel, continueRef, onHasTextChange, modus = 'version', hasFab = hasVersionFab }) {
  const [text, setText] = useState('');
  const [isApplying, setIsApplying] = useState(false);
  // Fehler beim Einarbeiten: { meldung } wie geworfen, übersetzt erst bei der Anzeige
  const [error, setError] = useState(null);
  const t = useTexte(rezeptansichtTexte);
  const texte = MODUS_TEXTE[modus] || MODUS_TEXTE.version;

  const trimmed = text.trim();
  const hasText = trimmed.length > 0;
  useEffect(() => {
    onHasTextChange?.(hasText);
    return () => onHasTextChange?.(false);
  }, [hasText]); // eslint-disable-line react-hooks/exhaustive-deps

  const canSubmit = hasText && !isApplying;

  const submit = async () => {
    if (!canSubmit) return;
    setIsApplying(true);
    setError(null);
    try {
      await onApply(trimmed);
    } catch (err) {
      setError({ meldung: err?.message || '' });
      setIsApplying(false);
    }
  };

  // "Weiter": ohne Beschreibung überspringen, mit Beschreibung einarbeiten.
  const proceed = () => {
    if (isApplying) return;
    if (hasText) submit();
    else onSkip();
  };

  useEffect(() => {
    if (!continueRef) return undefined;
    continueRef.current = proceed;
    return () => { continueRef.current = null; };
  });

  const errorText = error ? versionFehlerText(error.meldung, t) : '';
  const note = errorText || (isApplying ? t('versionWirdEingearbeitet') : '');

  return (
    <KiEingabeOverlay
      dialogLabel={t(texte.dialog)}
      feldLabel={t(texte.feld)}
      platzhalter={t(texte.platzhalter)}
      text={text}
      onTextChange={setText}
      maxLength={MAX_LENGTH}
      hinweis={note}
      hinweisIstFehler={Boolean(errorText)}
      beschaeftigt={isApplying}
      hasFab={hasFab}
      imFormular={modus === 'bearbeiten'}
      weiterLabel={t(texte.weiter)}
      weiterTitel={t(hasText ? 'versionEinarbeitenTitel' : texte.weiterOhneText)}
      onWeiter={proceed}
      onSubmit={submit}
      onCancel={onCancel}
    />
  );
}

export default RecipeVersionDescribe;
