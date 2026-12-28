import React, { lazy, Suspense } from 'react';

const AtelierOnboardingOverlay = lazy(() => import('../components/AtelierOnboardingOverlay'));
const AtelierSwipeTrainerOverlay = lazy(() => import('../components/AtelierSwipeTrainerOverlay'));
const AtelierTasteIntroOverlay = lazy(() => import('../components/AtelierTasteIntroOverlay'));

/** Schritte der Einführung über dem Atelier, dazwischen liegt die Auswahl der Kategorien. @param {{atelier: object}} props - aus useAtelier */
export default function AtelierEinfuehrung({ atelier }) {
  const { einfuehrung, nachWillkommen, nachWischen, nachGeschmack } = atelier;
  return (
    <Suspense fallback={null}>
      {einfuehrung === 'willkommen' && <AtelierOnboardingOverlay onConfirm={nachWillkommen} />}
      {einfuehrung === 'wischen' && <AtelierSwipeTrainerOverlay onComplete={nachWischen} />}
      {einfuehrung === 'geschmack' && <AtelierTasteIntroOverlay onContinue={nachGeschmack} />}
    </Suspense>
  );
}
