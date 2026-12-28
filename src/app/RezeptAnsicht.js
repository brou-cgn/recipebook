import React, { lazy, useRef, useState } from 'react';

const RecipeDetail = lazy(() => import('../components/RecipeDetail'));
const RecipeVersionDescribe = lazy(() => import('../components/RecipeVersionDescribe'));

/**
 * Ein geöffnetes Rezept. Soll daraus eine eigene Version entstehen, liegt davor der Vorschritt „Änderungen beschreiben“, und der runde
 * Knopf des Rezepts wird zu „Weiter“. Die Props sind die von Ansicht.js.
 */
export default function RezeptAnsicht({ currentUser, daten, nav, rezepte, rezeptformular, menues, onHeaderVisibilityChange }) {
  const { selectedRecipe: recipe, rezeptFormular: formular } = nav;
  const { offenesMenue } = menues;
  const { weg, angekommen } = rezepte.ablaufWeg;
  // Aus dem Ablauf geöffnet: an diesem Schritt und mit diesen Portionen
  const ziel = weg?.rezeptId === recipe.id ? weg : null;
  const beschreibt = Boolean(formular?.beschreiben);
  const weiter = useRef(null);
  const [beschreibungHatText, setBeschreibungHatText] = useState(false);

  return (
    <>
      <RecipeDetail
        recipe={recipe}
        onBack={rezepte.schliesse}
        onEdit={rezeptformular.bearbeite}
        onDelete={rezepte.loesche}
        onPublish={rezepte.veroeffentliche}
        onToggleFavorite={rezepte.schalteFavorit}
        onCreateVersion={rezeptformular.neueVersion}
        currentUser={currentUser}
        allRecipes={daten.recipes}
        allUsers={daten.allUsers}
        seasonMatrixEntries={daten.seasonMatrixEntries}
        cookDatesMap={daten.cookDatesMap}
        onHeaderVisibilityChange={onHeaderVisibilityChange}
        publicGroupId={daten.publicGroupId}
        // Gerichte des Menüs haben ihre Portionen dort; ein Rezept, das nur verlinkt ist, bekommt sie aus dem Ablauf
        menuPortionCount={offenesMenue?.portionCounts?.[recipe.id] ?? ziel?.portionen ?? null}
        onPortionCountChange={menues.aenderePortionen}
        menu={offenesMenue}
        ausAblauf={Boolean(weg)}
        startSchritt={ziel?.stepIndex ?? null}
        onGestartet={angekommen}
        versionDescribeHasText={beschreibungHatText}
        onVersionDescribeContinue={beschreibt ? () => weiter.current?.() : undefined}
      />
      {beschreibt && (
        <RecipeVersionDescribe
          recipe={formular.recipe}
          onApply={rezeptformular.uebernimmBeschreibung}
          onSkip={rezeptformular.ueberspringeBeschreibung}
          onCancel={rezeptformular.brichAb}
          continueRef={weiter}
          onHasTextChange={setBeschreibungHatText}
        />
      )}
    </>
  );
}
