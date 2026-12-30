import React, { useEffect, useSyncExternalStore } from 'react';
import { useTexte } from '../contexts/SpracheContext';
import allgemeinTexte from '../i18n/texte/allgemein';
import { abonniereHinweis, aktuellerHinweis, hinweisDauer, schliesseHinweis } from '../utils/hinweis';
import UndoSnackbar from './UndoSnackbar';

// Zeigt den Hinweis aus src/utils/hinweis.js. Steht einmal in src/index.js neben der App: gilt für jede
// Ansicht, auch Anmeldung und Freigabe-Links, und liegt über Fenstern und Dialogen (ueberAllem), wie es
// alert() tat. Anders als alert() hält er nichts an und geht von selbst wieder weg, außer mit `bleibt`.
function HinweisAnzeige() {
  const t = useTexte(allgemeinTexte);
  const hinweis = useSyncExternalStore(abonniereHinweis, aktuellerHinweis);

  useEffect(() => {
    if (!hinweis || hinweis.bleibt) return undefined;
    const uhr = setTimeout(schliesseHinweis, hinweisDauer(hinweis.text));
    return () => clearTimeout(uhr);
  }, [hinweis]);

  if (!hinweis) return null;
  const schliesse = () => {
    schliesseHinweis();
    hinweis.aktion?.tue();
  };
  return (
    <UndoSnackbar
      key={hinweis.nummer}
      ueberAllem
      mehrzeilig
      art={hinweis.art}
      symbol={hinweis.symbol}
      message={hinweis.text}
      actionLabel={hinweis.aktion?.text || t('ok')}
      onUndo={schliesse}
    />
  );
}

export default HinweisAnzeige;
