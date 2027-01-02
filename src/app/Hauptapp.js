import React, { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import CookingSessionDock from '../components/CookingSessionDock';
import { useGemeldet } from '../components/einfuehrung/gemeldet';
import Header from '../components/Header';
import MobileSearchOverlay from '../components/MobileSearchOverlay';
import UndoLeisten from '../components/UndoLeisten';
import UndoSnackbar from '../components/UndoSnackbar';
import { CookingSessionProvider } from '../contexts/CookingSessionContext';
import { FollowProvider } from '../contexts/FollowContext';
import { useRecipeImportQueue } from '../contexts/RecipeImportQueueContext';
import { useTexte } from '../contexts/SpracheContext';
import useFollowRequestCount from '../hooks/useFollowRequestCount';
import { Seitenstelle } from '../hooks/useSeitenstelle';
import appMeldungenTexte from '../i18n/texte/appMeldungen';
import { isRecoveryNavigation } from '../utils/navigationType';
import { resolveImportGroupContext } from '../utils/recipeGroupContext';
import { readRecoverySnapshot } from '../utils/sessionRestore';
import Ansicht from './Ansicht';
import Fehlergrenze from './Fehlergrenze';
import KochbuchAnsicht from './KochbuchAnsicht';
import LadeHinweis from './LadeHinweis';
import UntereLeiste from './UntereLeiste';
import useAppDaten from './useAppDaten';
import useAtelier from './useAtelier';
import useGeteilteInhalte from './useGeteilteInhalte';
import useImportPruefung from './useImportPruefung';
import useKochbuchFilter from './useKochbuchFilter';
import useListenAktionen from './useListenAktionen';
import useMenueAktionen from './useMenueAktionen';
import useNavigation, { ohneRezept } from './useNavigation';
import useOnboardingTestmodus from './useOnboardingTestmodus';
import usePushAnmeldung from './usePushAnmeldung';
import useRezeptAktionen from './useRezeptAktionen';
import useRezeptformular from './useRezeptformular';
import useSeitenEinfuehrung from './useSeitenEinfuehrung';
import useTutorialFormular from './useTutorialFormular';
import useUngespeicherteEingaben from './useUngespeicherteEingaben';
import useWiederherstellung from './useWiederherstellung';

const Einfuehrung = lazy(() => import('../components/einfuehrung/Einfuehrung'));
const PasswordChangeModal = lazy(() => import('../components/PasswordChangeModal'));
const UniversalImportModal = lazy(() => import('../components/UniversalImportModal'));

/** Womit die App beginnt: der Bereich und nach einem ungewollten Neustart, wo jemand davor war (useWiederherstellung) */
function bestimmeStart({ currentUser, selbstAngemeldet }, links, weiterImKochbuch) {
  if (links.eventErinnerung || links.wichtelSeite) return { view: 'events', vorher: null };
  // Wer sich gerade erst angemeldet hat, war noch nirgends: Beim Abmelden lädt die Seite neu, das zählt sonst auch als Neustart
  if (!selbstAngemeldet && weiterImKochbuch) return { view: 'recipes', vorher: null };
  if (!selbstAngemeldet && isRecoveryNavigation()) {
    // Die Startseite ist zum Ankommen gedacht. Nach einem Neustart, den niemand wollte, geht es weiter, wo man war, sonst im Kochbuch.
    const vorher = readRecoverySnapshot();
    return { view: vorher?.view || 'recipes', vorher };
  }
  return { view: currentUser.startseite ? 'startseite' : 'recipes', vorher: null };
}

/**
 * Die App, sobald jemand angemeldet ist: Sie lädt die Daten, weiß, wo man gerade ist, und zeigt Kopfzeile, Ansicht und untere Leiste. Was
 * man tun kann, steht je Bereich in einem eigenen Hook. Meldet sich jemand anders an, beginnt alles von vorn (`key` in App.js).
 *
 * @param {object} props
 * @param {object} props.anmeldung - aus useAnmeldung, mit `currentUser`
 * @param {object} props.startlinks - aus useStartlinks
 * @param {boolean} props.weiterImKochbuch - aus useGeteilteSeite
 * @param {function(): void} props.onStartBereit - das Startbild kann weg
 */
export default function Hauptapp({ anmeldung, startlinks, weiterImKochbuch, onStartBereit }) {
  const { currentUser, aendereNutzer } = anmeldung;
  const { links } = startlinks;
  const t = useTexte(appMeldungenTexte);
  const [start] = useState(() => bestimmeStart(anmeldung, links, weiterImKochbuch));

  const daten = useAppDaten(currentUser);
  const nav = useNavigation(start.view);
  const { currentView, oeffne, wechsle } = nav;
  const filter = useKochbuchFilter(daten, nav);
  const { reviewRecipes } = useRecipeImportQueue();
  const { zurUebersicht, merkeGeprueft } = useImportPruefung(reviewRecipes, nav, startlinks);
  const eingaben = useUngespeicherteEingaben(currentUser, daten, reviewRecipes, nav, links);
  const rezepte = useRezeptAktionen(currentUser, daten, nav);
  const rezeptformular = useRezeptformular(currentUser, daten, nav, startlinks, { merkeGeprueft, vergissEingaben: eingaben.vergiss });
  const tutorialformular = useTutorialFormular(currentUser, nav);
  const menues = useMenueAktionen(currentUser, daten, nav);
  const listen = useListenAktionen(currentUser, aendereNutzer, daten, nav);
  const atelier = useAtelier(daten, nav);
  const { geteilt, verwirf: verwirfGeteiltes } = useGeteilteInhalte(links.geteilteInhalte);
  useWiederherstellung(start.vorher, daten, nav);
  usePushAnmeldung(currentUser);

  // Berechtigungen, die für Gäste nie gelten
  const folgt = Boolean(currentUser.follow) && !currentUser.isGuest;
  const kochtParallel = Boolean(currentUser.parallelKochen) && !currentUser.isGuest;
  const followRequestCount = useFollowRequestCount(currentUser.id, folgt);

  // „Mein Netzwerk“ gehört zum Chefkoch: Kueche.js öffnet die Seite und meldet den Link als erledigt
  const { netzwerk } = links;
  useEffect(() => {
    if (netzwerk) wechsle('kueche');
  }, [netzwerk, wechsle]);

  // Das Startbild wartet auf die Daten der Startseite. Beginnt die App woanders, gibt es nichts, worauf es warten müsste.
  const [karussellsGeladen, setKarussellsGeladen] = useState(false);
  const aufStartseite = currentUser.startseite && currentView === 'startseite' && nav.bereichSichtbar;
  const startBereit = !aufStartseite || (!daten.groupsLoading && daten.recipesLoaded && karussellsGeladen);
  useEffect(() => {
    if (startBereit) onStartBereit();
  }, [startBereit, onStartBereit]);

  // Welche Seite mit einer Einführung gerade offen dasteht (components/einfuehrung/seiten.js). Jede beginnt erst, wenn ihre Seite geladen
  // ist. Die des Kochbuchs gilt dem Kochbuch selbst, nicht einer Liste oder den saisonalen Rezepten in derselben Ansicht. Das Menü
  // oben rechts hat seine eigene: Solange es offen ist, steht die Seite darunter nicht frei da. Die Rezeptansicht steht nicht da,
  // solange sie den Kochmodus zeigt (dann fehlt die Kopfzeile der App) oder aus dem Ablauf eines Menüs geöffnet ist. Der Kochmodus hat
  // seine eigene; ob er hochkant dasteht, liest sie an der Seite ab. Die Menüansicht liegt unter einem daraus geöffneten Rezept; an
  // welchen Menüs ihre Einführung etwas zeigt, liest sie an der Seite ab. Die Einkaufsliste ist ein Fenster über Rezept oder Menü:
  // Es meldet selbst, wann es für seine Einführung dasteht, und geht dann allem darunter vor. Ebenso meldet das Kochatelier, wann
  // das Tagesmenü einer gemeinsamen Liste dasteht: Es hat seine eigene Einführung, die des Ateliers gilt dem Stapel. Und das Formular
  // meldet, wann ein neues Rezept noch leer dasteht.
  const [menueOffen, setMenueOffen] = useState(false);
  const [headerVisible, setHeaderVisible] = useState(true);
  const rezeptOffen = nav.selectedRecipe && !nav.isSettingsOpen && !nav.profil && !nav.formularOffen && !rezepte.ablaufWeg.weg;
  const einkaufslisteOffen = useGemeldet('einkaufsliste');
  const tagesmenueOffen = useGemeldet('tagesmenue');
  const formularLeer = useGemeldet('rezeptformular');
  const offeneSeite = [
    ['einkaufsliste', einkaufslisteOffen],
    ['menue', menueOffen],
    ['rezeptformular', formularLeer && daten.recipesLoaded],
    ['rezeptansicht', rezeptOffen && headerVisible],
    ['kochmodus', rezeptOffen && !headerVisible],
    ['menueansicht', nav.selectedMenu && !nav.selectedRecipe && !nav.isSettingsOpen && !nav.profil && !nav.formularOffen && daten.recipesLoaded],
    ['kueche', aufStartseite && startBereit],
    ['kochbuch', nav.kochbuchSichtbar && currentView === 'recipes' && !filter.activePrivateListId && daten.recipesLoaded],
    ['festtafel', nav.bereichSichtbar && currentView === 'menus' && daten.menusLoaded],
    ['tagesmenue', nav.bereichSichtbar && currentView === 'tagesmenu' && tagesmenueOffen],
    ['atelier', nav.bereichSichtbar && currentView === 'tagesmenu'],
    ['chefkoch', nav.bereichSichtbar && currentView === 'kueche' && !nav.isKuechePersonalDataOpen],
  ].find(([, offen]) => offen)?.[0] ?? null;
  const testmodus = useOnboardingTestmodus();
  const einfuehrung = useSeitenEinfuehrung({
    currentUser, aendereNutzer, testmodus, seite: offeneSeite, besuch: nav.selectedRecipe?.id || nav.selectedMenu?.id,
  });

  const headerRef = useRef(null);
  const [sucheOffen, setSucheOffen] = useState(false);
  const oeffneSuche = () => {
    // Auf dem Handy über den ganzen Bildschirm, am Rechner in der Kopfzeile
    if (window.innerWidth <= 768) setSucheOffen(true);
    else headerRef.current?.openSearch();
  };

  const oeffneBereich = (view) => (view === 'recipes' ? zurUebersicht() : wechsle(view));
  const oeffneProfil = useCallback(
    (userId, { fromNetwork = false } = {}) => oeffne({ profil: { userId, ausNetzwerk: fromNetwork } }),
    [oeffne]
  );

  const hatLeiste = Boolean(currentUser.startseite) && nav.hatLeiste;
  const leisteSichtbar = hatLeiste && nav.leisteSichtbar;
  const ansichtProps = { currentUser, daten, filter, rezepte, rezeptformular, tutorialformular, onOpenSearch: oeffneSuche };

  return (
    <FollowProvider userId={currentUser.id} enabled={folgt} onOpenProfile={oeffneProfil}>
      <CookingSessionProvider
        persistForUserId={kochtParallel ? currentUser.id : null}
        syncForUserId={kochtParallel ? currentUser.id : null}
        pushForUserId={currentUser.isGuest ? null : currentUser.id}
        recipes={daten.recipes}
        onOpenRecipe={rezepte.zeigeAusKochsitzung}
      >
        {links.importPruefung && (
          // Ein angetippter Import ist noch unterwegs, oder ein Formular mit eigenen Eingaben geht vor (useImportPruefung)
          <UndoSnackbar
            art={nav.eigeneEingaben ? 'hinweis' : 'laeuft'}
            message={t(nav.eigeneEingaben ? 'pruefRezeptNachFormular' : 'rezeptWirdGeoeffnet')}
          />
        )}
        <div
          className="App"
          style={{
            '--bottom-nav-offset': leisteSichtbar ? 'var(--bottom-nav-height)' : '0px',
            '--bottom-spacing': leisteSichtbar ? 'calc(var(--bottom-nav-height) + 16px)' : '0px',
          }}
        >
          <Header
            ref={headerRef}
            onSettingsClick={() => oeffne((offen) => ({ isSettingsOpen: true, ...ohneRezept(offen) }))}
            currentView={currentView}
            onViewChange={oeffneBereich}
            currentUser={currentUser}
            onLogout={anmeldung.abmelden}
            visible={headerVisible}
            onSearchChange={filter.setSearchTerm}
            interactiveLists={daten.interactiveLists}
            startseiteEnabled={Boolean(currentUser.startseite)}
            onChefkochClick={() => {
              wechsle('kueche');
              nav.setOeffnePersonalData(true);
            }}
            onProfileUpdated={aendereNutzer}
            onMenueOffen={setMenueOffen}
          />
          <Seitenstelle ort={nav.ort} anfang={nav.stand.bereich} />
          {/* Rezepte der Kochsitzung, die im Hintergrund weiterlaufen: nur auf der Startseite, nicht in den anderen Bereichen */}
          {leisteSichtbar && currentView === 'startseite' && kochtParallel && <CookingSessionDock placement="top" />}
          <Suspense fallback={<LadeHinweis />}>
            {nav.kochbuchSteht && (
              <div style={{ display: nav.kochbuchSichtbar ? 'contents' : 'none' }}>
                <Fehlergrenze ort={nav.ort}>
                  <KochbuchAnsicht {...ansichtProps} />
                </Fehlergrenze>
              </div>
            )}
            <Fehlergrenze ort={nav.ort} onKochbuch={() => oeffneBereich('recipes')}>
              <Ansicht
                {...ansichtProps}
                aendereNutzer={aendereNutzer}
                startlinks={startlinks}
                nav={nav}
                menues={menues}
                eingaben={eingaben}
                listen={listen}
                atelier={atelier}
                onHeaderVisibilityChange={setHeaderVisible}
                onCarouselsLoadedChange={setKarussellsGeladen}
                followRequestCount={followRequestCount}
              />
            </Fehlergrenze>
          </Suspense>
          <Suspense fallback={null}>
            {anmeldung.mussPasswortAendern && <PasswordChangeModal user={currentUser} onPasswordChanged={anmeldung.passwortGeaendert} />}
            {geteilt && (
              <UniversalImportModal
                initialImages={geteilt.images}
                initialTitle={geteilt.title}
                initialText={geteilt.text}
                initialUrl={geteilt.url}
                onCancel={verwirfGeteiltes}
                userId={currentUser.id}
                importContext={resolveImportGroupContext({ groups: daten.groups, publicGroupId: daten.publicGroupId })}
              />
            )}
          </Suspense>
          <MobileSearchOverlay
            {...filter.filterProps}
            isOpen={sucheOffen}
            onClose={() => setSucheOffen(false)}
            currentUser={currentUser}
            onSelectRecipe={(recipe) => {
              setSucheOffen(false);
              rezepte.zeige(recipe);
            }}
            onSearch={(suche) => {
              filter.setSearchTerm(suche);
              setSucheOffen(false);
            }}
            onClearSearch={() => filter.setSearchTerm('')}
            seasonMatrixEntries={daten.seasonMatrixEntries}
          />
          {hatLeiste && (
            <UntereLeiste
              currentView={currentView}
              sichtbar={leisteSichtbar}
              onWechsel={oeffneBereich}
              wartendeImporte={reviewRecipes.length}
              anfragen={followRequestCount}
            />
          )}
          {einfuehrung.seite && (
            <Suspense fallback={null}>
              <Einfuehrung
                key={einfuehrung.seite}
                folge={einfuehrung.folge}
                currentUser={currentUser}
                listen={daten.assignableLists}
                menues={daten.menus}
                rezepte={daten.recipes}
                onEnde={einfuehrung.beende}
              />
            </Suspense>
          )}
          {rezeptformular.rueckfrage}
          <UndoLeisten banners={eingaben.banners} onUndo={eingaben.undoDelete} />
        </div>
      </CookingSessionProvider>
    </FollowProvider>
  );
}
