import React from 'react';
import { useTexte } from '../../contexts/SpracheContext';
import allgemeinTexte from '../../i18n/texte/allgemein';
import rezeptformularTexte from '../../i18n/texte/rezeptformular';
import Button from '../Button';

/**
 * Auf dem Handy der Titel der Seite, am Rechner Abbrechen und Speichern. Auf dem Handy stehen die beiden unten (FormularKnoepfe.js).
 *
 * @param {object} props
 * @param {string} props.titel
 * @param {string} props.speichern - was der Knopf tut, etwa „Rezept speichern“
 * @param {string} props.kurz - was darauf steht
 * @param {boolean} props.speichert
 * @param {function(): void} props.onSpeichern
 * @param {function(): void} props.onAbbrechen
 */
export default function Kopf({ titel, speichern, kurz, speichert, onSpeichern, onAbbrechen }) {
  const t = useTexte(rezeptformularTexte);
  const tAllgemein = useTexte(allgemeinTexte);
  return (
    <div className="recipe-form-header">
      <h2 className="recipe-form-header-title">{titel}</h2>
      <div className="recipe-form-header-actions">
        <Button onClick={onAbbrechen} title={tAllgemein('abbrechen')} aria-label={t('bearbeitungAbbrechen')}>{tAllgemein('abbrechen')}</Button>
        <Button variant="primary" onClick={onSpeichern} loading={speichert} title={speichern} aria-label={speichern}>
          {speichert ? t('speichert') : kurz}
        </Button>
      </div>
    </div>
  );
}
