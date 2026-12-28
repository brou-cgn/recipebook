import React, { useEffect, useRef } from 'react';
import { useRezeptTitel, useTexte } from '../../contexts/SpracheContext';
import useButtonIcons from '../../hooks/useButtonIcons';
import kochmodusTexte from '../../i18n/texte/kochmodus';
import { countSteps } from '../../utils/cookingSessionStatus';
import CookingModeTitleBar from '../CookingModeTitleBar';
import CookingSessionCarousel from '../CookingSessionCarousel';
import CookingSessionDock from '../CookingSessionDock';
import CookingSessionRail from '../CookingSessionRail';
import Scrollbalken from '../Scrollbalken';
import Schrittkarussell from './Schrittkarussell';
import Zutaten from './Zutaten';

function ZurueckKnopf({ text, onClick }) {
  return (
    <button type="button" className="cooking-mode-zurueck" onClick={onClick}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
      <span className="cooking-mode-zurueck-text">{text}</span>
    </button>
  );
}

/**
 * Inhalt der Rezeptansicht im Kochmodus: Zutaten und Schritte und, was die Kochsitzung dazustellt: Titelzeile, Schiene, Karussell oder
 * Leiste mit den anderen Rezepten. Was davon da ist, sagt das Layout (useKochlayout.js), mehr als Zutaten und Schritte sieht nur, wer das
 * Rollen-Flag parallelKochen hat.
 *
 * @param {object} props
 * @param {object} props.stand - aus useRezeptStand
 * @param {object} props.text - aus useRezeptText
 * @param {object} props.portionen - aus usePortionen
 * @param {object} props.layout - aus useKochlayout
 * @param {object} props.sitzung - aus useCookingSession
 * @param {object[]} props.timerChips - Timer anderer Schritte dieses Rezepts
 * @param {boolean} props.chipsAllein - Sie stehen über den Schritten statt in der Titelzeile
 * @param {object[]} props.allRecipes
 * @param {boolean} [props.isSharedView]
 * @param {boolean} props.ausAblauf - siehe RecipeDetail
 * @param {function(): void} props.onRezeptDazu
 * @param {function(): void} [props.onHeuteGekocht]
 */
export default function Kochmodus({
  stand, text, portionen, layout, sitzung, timerChips, chipsAllein, allRecipes, isSharedView, ausAblauf, onRezeptDazu, onHeuteGekocht,
}) {
  const tKoch = useTexte(kochmodusTexte);
  const zeigeTitel = useRezeptTitel();
  const { icon, geladen } = useButtonIcons();
  const zutatenRef = useRef(null);
  const { recipe, schritt, faktor, voriges, setSchritt } = stand;
  const { quer } = layout;

  // Ein anderes Rezept zeigt seine Zutaten von oben, nicht ab der Stelle, bis zu der im vorigen gescrollt war
  useEffect(() => {
    zutatenRef.current.scrollTop = 0;
  }, [recipe.id]);

  // Tippen auf ein anderes Rezept tauscht, dieses parkt dabei mit Schritt und Portionen. Im Karussell übernimmt es den Platz des gewählten,
  // die übrigen Karten bleiben stehen
  const dieses = { recipe, stepIndex: schritt, servingMultiplier: faktor };
  const tausche = (eintrag) => sitzung.swapWith(dieses, eintrag.recipe.id);
  const tauscheAmPlatz = (eintrag) => sitzung.swapWith(dieses, eintrag.recipe.id, { inPlace: true });
  const dazu = { onAdd: onRezeptDazu, addIcon: icon('cookingAddRecipe'), addIconLoaded: geladen };

  // Oben links geht es einen Schritt zurück: ins Rezept mit der verlinkten Zutat (Tech-Check P49), sonst in den Ablauf
  const zumAblauf = ausAblauf ? tKoch('zurueckZumAblauf') : null;
  const zurueckText = voriges ? tKoch('zurueckZuRezept', { titel: zeigeTitel(voriges) }) : zumAblauf;
  const zurueck = zurueckText && <ZurueckKnopf text={zurueckText} onClick={stand.zurueck} />;
  const schritte = countSteps(recipe);

  return (
    <>
      {!quer && zurueck}
      {layout.titelzeile && (
        <CookingModeTitleBar
          recipe={recipe}
          title={text.titel}
          tablet={layout.tablet}
          stepNumber={Math.min(schritt + 1, schritte)}
          totalSteps={schritte}
          timerChips={timerChips}
          onJumpToStep={setSchritt}
          {...dazu}
        />
      )}
      {layout.schiene && (
        <CookingSessionRail
          currentRecipe={recipe}
          currentStepIndex={schritt}
          side={layout.schieneRechts ? 'right' : 'left'}
          onSelect={tausche}
          {...dazu}
        />
      )}
      {layout.karussell && (
        <CookingSessionCarousel
          currentRecipeId={recipe.id}
          onSelect={tauscheAmPlatz}
          onAdd={onRezeptDazu}
          portrait={layout.lage === 'portrait'}
        />
      )}

      <section className="cooking-mode-ingredients" ref={zutatenRef}>
        {/* Eigener Balken: Hochkant klebt die Kopfzeile „Zutaten für … / Portionen“ oben im Sheet, und unten liegt der Home-Indikator im
            Innenabstand; der native liefe über beides (Scrollbalken.js) */}
        <Scrollbalken bereichRef={zutatenRef} />
        {quer && zurueck}
        {quer && (layout.schiene || zurueck) && <h2 className="cooking-mode-landscape-title">{text.titel}</h2>}
        <Zutaten
          recipe={recipe}
          zutaten={text.zutaten}
          portionen={portionen}
          allRecipes={allRecipes}
          isSharedView={isSharedView}
          onVerweis={stand.oeffneVerweis}
          klebt
        />
      </section>

      <Schrittkarussell
        stand={stand}
        text={text}
        layout={layout}
        sitzung={sitzung}
        chips={chipsAllein ? timerChips : []}
        onHeuteGekocht={onHeuteGekocht}
      />

      {layout.leiste && <CookingSessionDock placement="inline" currentRecipeId={recipe.id} onSelect={tausche} />}
    </>
  );
}
