import React from 'react';
import { useTexte } from '../contexts/SpracheContext';
import allgemeinTexte from '../i18n/texte/allgemein';

/** Steht da, solange der Code einer Ansicht noch lädt */
export default function LadeHinweis() {
  const t = useTexte(allgemeinTexte);
  return <div style={{ padding: '2rem', textAlign: 'center' }}>{t('laden')}</div>;
}
