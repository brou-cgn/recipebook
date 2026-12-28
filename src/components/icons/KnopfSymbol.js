import React from 'react';
import { isBase64Image } from '../../utils/imageUtils';

/**
 * Symbol eines Knopfs aus „Bilder & Icons“ (useButtonIcons): ein hochgeladenes Bild oder ein Zeichen.
 *
 * @param {Object} props
 * @param {string|React.ReactNode} props.icon - auch ein eingebautes Symbol, wo der Schlüssel keines hat (StarIcon)
 * @param {string} [props.alt] - leer, wenn der Knopf selbst eine Beschriftung hat; weitere Props gehen an das Bild
 */
export default function KnopfSymbol({ icon, alt = '', ...bild }) {
  return typeof icon === 'string' && isBase64Image(icon) ? <img src={icon} alt={alt} {...bild} /> : icon || null;
}
