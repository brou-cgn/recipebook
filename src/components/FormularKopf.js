import React from 'react';
import { useTexte } from '../contexts/SpracheContext';
import allgemeinTexte from '../i18n/texte/allgemein';
import Button from './Button';
import './FormularKopf.css';

/**
 * Kopf eines Formulars: auf dem Handy der Titel, am Rechner Abbrechen und Speichern. Auf dem Handy stehen die beiden unten
 * (FormularKnoepfe.js).
 *
 * @param {object} props
 * @param {string} props.titel
 * @param {string} [props.abbrechen] - was der Knopf tut, etwa „Rezeptbearbeitung abbrechen“
 * @param {string} [props.speichern] - etwa „Rezept speichern“
 * @param {string} [props.kurz] - was auf dem Speichern-Knopf steht
 * @param {boolean} props.speichert
 * @param {boolean} [props.gesperrt] - noch nicht zu speichern
 * @param {function(): void} props.onAbbrechen
 * @param {function(): void} props.onSpeichern
 */
export default function FormularKopf({ titel, abbrechen, speichern, kurz, speichert, gesperrt = false, onAbbrechen, onSpeichern }) {
  const t = useTexte(allgemeinTexte);
  return (
    <div className="formular-kopf">
      <h2 className="formular-kopf-titel">{titel}</h2>
      <div className="formular-kopf-aktionen">
        <Button onClick={onAbbrechen} title={t('abbrechen')} aria-label={abbrechen}>{t('abbrechen')}</Button>
        <Button variant="primary" onClick={onSpeichern} loading={speichert} disabled={gesperrt} title={speichern} aria-label={speichern}>
          {speichert ? t('speichert') : kurz || t('speichern')}
        </Button>
      </div>
    </div>
  );
}
