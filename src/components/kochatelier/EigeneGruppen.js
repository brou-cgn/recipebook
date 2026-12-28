import React from 'react';
import { useTexte } from '../../contexts/SpracheContext';
import tagesmenuTexte from '../../i18n/texte/tagesmenu';
import Kachelgruppe from './Kachelgruppe';

// Überschrift (Schlüssel in tagesmenu.js) und Stimme
const GRUPPEN = [
  { titel: 'gruppeKandidat', stimme: 'kandidat' },
  { titel: 'gruppeFuerSpaeter', stimme: 'geparkt' },
  { titel: 'gruppeArchiviert', stimme: 'archiv' },
];

/**
 * Die eigenen Stimmen in einer Liste, nach Kandidat, Für später und Archiviert.
 *
 * @param {object} props.liste
 * @param {Array<object>} props.rezepte - alle Rezepte der Liste
 * @param {object} props.eigene - Rezept → eigener Eintrag
 * @param {string} [props.ohne] - Stimme, deren Gruppe schon anderswo steht
 * @param {Set<string>} [props.dauerhaft] - Rezepte, die für die ganze Liste im Archiv liegen
 * @param {object} props.anzeige - siehe Tagesmenu.js
 */
export default function EigeneGruppen({ liste, rezepte, eigene, ohne, dauerhaft, anzeige }) {
  const t = useTexte(tagesmenuTexte);
  return GRUPPEN.filter(({ stimme }) => stimme !== ohne).map(({ titel, stimme }) => (
    <Kachelgruppe
      key={stimme}
      titel={t(titel)}
      kacheln={rezepte.filter(({ id }) => eigene[id]?.flag === stimme).map((recipe) => ({
        recipe,
        liste,
        archivHinweis: stimme === 'archiv' && dauerhaft?.has(recipe.id) ? t('dauerhaftArchiviert') : null,
      }))}
      anzeige={anzeige}
    />
  ));
}
