import React, { useEffect, useMemo, useState } from 'react';
import './DeleteFabButton.css';
import './PortionSelector.css';
import './RecipeDetail.css';
import { useCookingSession } from '../contexts/CookingSessionContext';
import { useTexte } from '../contexts/SpracheContext';
import useBildschirmWach from '../hooks/useBildschirmWach';
import useButtonIcons from '../hooks/useButtonIcons';
import { KEINE_KOCHDATEN } from '../hooks/useEigeneKochdaten';
import useKategorieBilder from '../hooks/useKategorieBilder';
import { KEINE_SAISONEINTRAEGE } from '../hooks/useSaisonmatrix';
import { useRezeptFormat } from '../hooks/useTabletOrientation';
import kochmodusTexte from '../i18n/texte/kochmodus';
import rezeptansichtTexte from '../i18n/texte/rezeptansicht';
import { stepTimerChips } from '../utils/cookingSessionStatus';
import { faktorAusVerweis, verweisMengen } from '../utils/einkaufVerweise';
import { getMenuRecipeIds } from '../utils/menuSections';
import { selectPrintFormat } from '../utils/print/printFormats';
import { getRecipeImages } from '../utils/print/printRecipe';
import { calculateRecipeSortIndexBreakdown } from '../utils/recipeSortIndex';
import { rezeptBilderGeordnet, rezeptHauptbildUrl } from '../utils/rezeptBilder';
import { weinIconsAus } from '../utils/weinbegleitung/anzeige';
import AblaufPruefen from './AblaufPruefen';
import CookDateModal from './CookDateModal';
import CookingAddRecipeSheet from './CookingAddRecipeSheet';
import CookingAlarmModal from './CookingAlarmModal';
import { printRecipe } from './print/printRunner';
import RatingModal from './RatingModal';
import Aktionszeile from './rezeptansicht/Aktionszeile';
import Angaben from './rezeptansicht/Angaben';
import EinkaufsDialoge from './rezeptansicht/EinkaufsDialoge';
import IndexDialog from './rezeptansicht/IndexDialog';
import Kochmodus from './rezeptansicht/Kochmodus';
import Kochmoduslasche from './rezeptansicht/Kochmoduslasche';
import Kopfleiste from './rezeptansicht/Kopfleiste';
import NaehrwertDialoge from './rezeptansicht/NaehrwertDialoge';
import rechteAm from './rezeptansicht/rechte';
import Rezeptbilder from './rezeptansicht/Rezeptbilder';
import Rezeptkopf from './rezeptansicht/Rezeptkopf';
import RundeKnoepfe from './rezeptansicht/RundeKnoepfe';
import Schritte from './rezeptansicht/Schritte';
import useBefehle from './rezeptansicht/useBefehle';
import useEinkauf from './rezeptansicht/useEinkauf';
import useKochlayout, { kochklassen } from './rezeptansicht/useKochlayout';
import useKochuebung from './rezeptansicht/useKochuebung';
import useNaehrwerte from './rezeptansicht/useNaehrwerte';
import usePortionen from './rezeptansicht/usePortionen';
import useRezeptStammdaten from './rezeptansicht/useRezeptStammdaten';
import useRezeptStand from './rezeptansicht/useRezeptStand';
import useRezeptText from './rezeptansicht/useRezeptText';
import useTeilen from './rezeptansicht/useTeilen';
import Zutaten from './rezeptansicht/Zutaten';
import WeinDazu from './WeinDazu';

/**
 * Rezeptansicht und Kochmodus. Hier steht nur, was zusammengehört; die Teile liegen in rezeptansicht/.
 *
 * Aus dem Ablauf eines Menüs geöffnet (useAblaufWeg.js, useRezeptAktionen.js), zeigt sie gleich den Kochmodus: `startSchritt` ist die
 * Stelle darin (ab 0), `onGestartet` meldet, dass sie offen ist und `startSchritt` nicht mehr gilt; mit `ausAblauf` steht im Kochmodus
 * „Zurück zum Ablauf“, in einem Rezept, das eine verlinkte Zutat geöffnet hat, „Zurück zu …“.
 *
 * Saisonmatrix und eigene Kochdaten hat die App schon geladen. In der geteilten Ansicht (`isSharedView`) fehlen sie, wie die Funktionen zum
 * Bearbeiten, Löschen und Merken.
 */
export default function RecipeDetail({
  recipe: initialRecipe, onBack, onEdit, onDelete, onPublish, onToggleFavorite, onCreateVersion, currentUser, allRecipes = [], allUsers = [],
  onHeaderVisibilityChange, isSharedView = false, publicGroupId, menuPortionCount, onPortionCountChange, menu = null, ausAblauf = false,
  startSchritt = null, onGestartet, onVersionDescribeContinue, versionDescribeHasText = false, seasonMatrixEntries = KEINE_SAISONEINTRAEGE,
  cookDatesMap = KEINE_KOCHDATEN,
}) {
  const tAnsicht = useTexte(rezeptansichtTexte);
  const tKoch = useTexte(kochmodusTexte);
  const { icon } = useButtonIcons();
  const weinIcons = useMemo(() => weinIconsAus(icon), [icon]);
  const sitzung = useCookingSession();
  // Mehrere Rezepte parallel kochen (Rollen-Flag parallelKochen): nur mit einer Sitzung, die Rezepte öffnen kann
  const parallel = Boolean(currentUser?.parallelKochen) && !isSharedView && sitzung.canOpenRecipes;
  const format = useRezeptFormat();
  const quer = format === 'quer';

  const stand = useRezeptStand({
    initialRecipe, allRecipes, menuPortionCount, quer, ausAblauf, startSchritt, onGestartet, onBack, sitzung, parallel,
  });
  const { recipe, kochmodus, schritt } = stand;
  const layout = useKochlayout({ sitzung, parallel, recipeId: recipe.id, quer });
  const stammdaten = useRezeptStammdaten();
  const { einheiten } = stammdaten;
  const kategorieBilder = useKategorieBilder(recipe);
  const text = useRezeptText(recipe);
  const { titel } = text;
  const portionen = usePortionen({ stand, menu, onPortionCountChange, einheiten });
  const rechte = rechteAm(recipe, { currentUser, publicGroupId, isSharedView, onEdit, onCreateVersion, onDelete, onPublish });
  const befehle = useBefehle({ stand, titel, currentUser, onDelete, onPublish, onToggleFavorite });
  const teilen = useTeilen(stand);
  const naehrwerte = useNaehrwerte({ stand, allRecipes, currentUser, einheiten });
  // Haken und Portionen der Einkaufsliste merkt sich, wer angemeldet ist
  const person = isSharedView || currentUser?.isGuest ? null : currentUser?.id;
  const einkauf = useEinkauf({ stand, portionen, allRecipes, person });
  useBildschirmWach(kochmodus);

  // Wie Kochbuch und Startseite, die nach dem Index sortieren
  const istFavorit = befehle.istFavorit(recipe.id);
  const gekochtAm = cookDatesMap.get(recipe.id) ?? null;
  const { referenzen } = naehrwerte;
  const index = useMemo(() => (rechte.index ? calculateRecipeSortIndexBreakdown({
    isFavorite: istFavorit, lastCookDateMs: gekochtAm, seasonMatrixEntries, nutritionReferenceRows: referenzen, recipe,
  }) : null), [rechte.index, istFavorit, gekochtAm, seasonMatrixEntries, referenzen, recipe]);

  // 'index', 'bewertung', 'kochdatum', 'heuteGekocht', 'rezeptDazu' oder null. Er gehört zu dem Rezept, an dem er aufgegangen ist
  const [dialog, setDialog] = useState(null);
  useEffect(() => setDialog(null), [recipe.id]);
  const schliesse = () => setDialog(null);
  // In der Einführung übt das Mitglied, ein Rezept dazuzunehmen; danach ist das Fenster dafür zu
  const uebt = useKochuebung({
    sitzung, parallel, recipeId: recipe.id, onEnde: () => setDialog((offen) => (offen === 'rezeptDazu' ? null : offen)),
  });

  // Im Querformat und im Kochmodus auf Handy und Tablet weicht die Kopfzeile der App
  const vollbild = quer || (kochmodus && (format === 'schmal' || layout.tablet));
  useEffect(() => {
    if (!onHeaderVisibilityChange) return undefined;
    onHeaderVisibilityChange(!vollbild);
    return () => onHeaderVisibilityChange(true);
  }, [vollbild, onHeaderVisibilityChange]);

  const autor = allUsers.find((user) => user.id === recipe.authorId)?.vorname || null;
  const bilder = rezeptBilderGeordnet(recipe, kategorieBilder);
  // Timer anderer Schritte (Tech-Check P9): in der Titelzeile des Kochmodus, ohne sie allein über den Schritten
  const timerChips = kochmodus ? stepTimerChips(sitzung.getTimers(recipe.id), schritt, tKoch) : [];
  const chipsAllein = !parallel && timerChips.length > 0;

  const drucke = () => {
    const servings = Math.max(1, Math.round(portionen.anzahl)); // gedruckt wird für ganze Portionen
    printRecipe({
      recipe,
      format: selectPrintFormat(stammdaten.druckformate, getRecipeImages(recipe, kategorieBilder).length),
      servings,
      authorName: autor,
      portionLabel: portionen.einheitFuer(servings),
      t: tAnsicht,
    });
  };

  // Dieses Rezept parkt mit Schritt und Portionen, das gewählte öffnet im Kochmodus. Ein verlinktes kommt in der Menge dazu, die dieses
  // braucht; steht es selbst im Menü, gelten dessen Portionen
  const nimmDazu = (naechstes) => {
    schliesse();
    const mengen = getMenuRecipeIds(menu).includes(naechstes.id) ? [] : verweisMengen(recipe, naechstes.id);
    sitzung.addRecipe(
      { recipe, stepIndex: schritt, servingMultiplier: stand.faktor },
      naechstes,
      mengen.length > 0 ? faktorAusVerweis(naechstes, mengen, stand.faktor) : null
    );
  };

  const knoepfe = { recipe, rechte, befehle, einkaufOffen: einkauf.fenster !== null, onEdit, onCreateVersion };

  return (
    <div className={`recipe-detail-container${kochmodus ? ' cooking-mode-container' : ''}`}>
      {kochmodus && !quer && <Kochmoduslasche userId={currentUser?.id} onBeenden={stand.schalteKochmodus} />}
      {!kochmodus && format === 'breit' && <Kopfleiste {...knoepfe} onSchliessen={stand.zurueck} />}

      {/* Derselbe Knoten mit und ohne Kochmodus: Seine Scrollposition setzt useRezeptStand zurück */}
      <div className={`recipe-detail-content ${kochmodus ? kochklassen(layout, chipsAllein) : ''}`} ref={stand.inhaltRef}>
        {kochmodus ? (
          <Kochmodus
            stand={stand}
            text={text}
            portionen={portionen}
            layout={layout}
            sitzung={sitzung}
            timerChips={timerChips}
            chipsAllein={chipsAllein}
            allRecipes={allRecipes}
            isSharedView={isSharedView}
            ausAblauf={ausAblauf}
            onRezeptDazu={() => setDialog('rezeptDazu')}
            onHeuteGekocht={currentUser ? () => setDialog('heuteGekocht') : undefined}
          />
        ) : (
          <>
            <Rezeptbilder
              key={recipe.id}
              bilder={bilder}
              titel={titel}
              onKochmodus={layout.hatKochmodus ? stand.schalteKochmodus : undefined}
              onSchliessen={format === 'breit' ? undefined : stand.zurueck}
            />
            <Aktionszeile
              recipe={recipe}
              autor={autor}
              currentUser={currentUser}
              rechte={rechte}
              befehle={befehle}
              teilen={teilen}
              mitFavorit={Boolean(onToggleFavorite)}
              onEinkaufsliste={einkauf.oeffne}
              onKochdatum={() => setDialog('kochdatum')}
              onDrucken={drucke}
              onBewertung={() => setDialog('bewertung')}
            />
            <Rezeptkopf
              recipe={recipe}
              text={text}
              autor={autor}
              allRecipes={allRecipes}
              currentUser={currentUser}
              istFavorit={befehle.istFavorit}
              kulinarikSymbole={stammdaten.kulinarikSymbole}
              onVersion={stand.zeigeVersion}
            />
            <Angaben
              recipe={recipe}
              index={index}
              naehrwerte={isSharedView ? null : naehrwerte}
              onIndex={() => setDialog('index')}
              onEntwurf={befehle.schalteEntwurf}
            />
            <WeinDazu recipe={recipe} currentUser={currentUser} isSharedView={isSharedView} icons={weinIcons} />
            <AblaufPruefen recipe={recipe} currentUser={currentUser} isSharedView={isSharedView} />
            <section className="recipe-section recipe-section--ingredients">
              <Zutaten
                recipe={recipe}
                zutaten={text.zutaten}
                portionen={portionen}
                allRecipes={allRecipes}
                isSharedView={isSharedView}
                onVerweis={stand.oeffneVerweis}
              />
            </section>
            <Schritte recipe={recipe} schritte={text.schritte} currentUser={currentUser} />
          </>
        )}
      </div>

      {dialog === 'index' && index && <IndexDialog index={index} gekochtAm={gekochtAm} onSchliessen={schliesse} />}
      <NaehrwertDialoge
        naehrwerte={naehrwerte}
        recipe={recipe}
        allRecipes={allRecipes}
        currentUser={currentUser}
        einheiten={einheiten}
        onVerweis={stand.oeffneVerweis}
      />
      {befehle.rueckfrage}
      <EinkaufsDialoge
        einkauf={einkauf}
        recipe={recipe}
        titel={titel}
        portionen={portionen}
        umrechnung={stammdaten.umrechnung}
        allRecipes={allRecipes}
        person={person}
        onGibFrei={rechte.freigeben ? teilen.gibFrei : undefined}
      />
      {dialog === 'bewertung' && (
        <RatingModal
          recipeId={recipe.id}
          currentUser={currentUser}
          canDeleteRatings={currentUser?.deleteRating === true}
          onClose={schliesse}
        />
      )}
      {(dialog === 'kochdatum' || dialog === 'heuteGekocht') && currentUser && (
        <CookDateModal
          recipeId={recipe.id}
          currentUser={currentUser}
          allUsers={allUsers}
          recipeAuthorId={recipe.authorId}
          recipeCreatedAt={recipe.createdAt}
          recipeImage={rezeptHauptbildUrl(recipe, kategorieBilder)}
          timelineBubbleIcon={icon('timelineBubbleIcon') || null}
          timelineCookEventBubbleIcon={icon('timelineCookEventBubbleIcon') || null}
          followButtonIcon={icon('followButton')}
          canDeleteCookDates={currentUser.deleteRating === true}
          prefillToday={dialog === 'heuteGekocht'}
          onClose={schliesse}
        />
      )}
      {dialog === 'rezeptDazu' && (
        <CookingAddRecipeSheet
          currentRecipe={recipe}
          allRecipes={allRecipes}
          menu={menu}
          linkedRecipes={einkauf.verlinkte}
          excludedIds={sitzung.sessionRecipeIds}
          userId={currentUser?.id}
          isFull={!sitzung.canAddRecipe(recipe.id)}
          uebung={uebt}
          onSelect={nimmDazu}
          onClose={schliesse}
        />
      )}
      {!sitzung.isShared && <CookingAlarmModal alarm={sitzung.alarm} onStop={sitzung.stopAlarm} />}
      {!kochmodus && format !== 'breit' && (
        <RundeKnoepfe
          {...knoepfe}
          onVersionDescribeContinue={onVersionDescribeContinue}
          versionDescribeHasText={versionDescribeHasText}
        />
      )}
    </div>
  );
}
