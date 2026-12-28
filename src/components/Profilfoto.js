import React from 'react';
import './Profilfoto.css';
import useProfilfoto from '../hooks/useProfilfoto';

/** Erster Buchstabe jedes Teils, „AB“ für ['Anna', 'Berg']. Aus einem ganzen Namen zählen der erste und der letzte Teil. */
function initialenAus(name) {
  let teile = name;
  if (!Array.isArray(name)) {
    const woerter = (name || '').trim().split(/\s+/);
    teile = woerter.length > 1 ? [woerter[0], woerter[woerter.length - 1]] : woerter;
  }
  return teile
    .map((teil) => (teil || '').trim().charAt(0))
    .join('')
    .toUpperCase();
}

/**
 * Kreis mit einem Profilfoto, ohne Foto mit den Initialen. Für Vorleseprogramme unsichtbar: Der Name steht immer daneben.
 * @param {Object} props
 * @param {string|null} props.bild
 * @param {string|string[]} props.name - ganzer Name oder [Vorname, Nachname]
 * @param {string} [props.className] - Größe des Kreises, wenn sie von 40 px abweicht
 */
export default function Profilfoto({ bild, name, className = '' }) {
  const initialen = initialenAus(name);
  if (!bild && !initialen) return null;
  return (
    <span className={`profilfoto${className ? ` ${className}` : ''}`} aria-hidden="true">
      {bild ? <img src={bild} alt="" draggable="false" /> : initialen}
    </span>
  );
}

/** Profilfoto eines Mitglieds; ohne `userId` (Gäste) bleibt es bei den Initialen. */
export function MitgliedFoto({ userId, ...rest }) {
  return <Profilfoto bild={useProfilfoto(userId)} {...rest} />;
}
