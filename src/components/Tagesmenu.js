import React, { useMemo, useRef, useState } from 'react';
import './Tagesmenu.css';
import Scrollbalken from './Scrollbalken';
import TagesmenuFilterOverlay from './TagesmenuFilterOverlay';
import { useMelde } from './einfuehrung/gemeldet';
import { useNachbau } from './einfuehrung/nachbau';
import AtelierKnopf from './kochatelier/AtelierKnopf';
import EigeneGruppen from './kochatelier/EigeneGruppen';
import Kachelgruppe from './kochatelier/Kachelgruppe';
import Seitenkopf from './kochatelier/Seitenkopf';
import Stapel from './kochatelier/Stapel';
import { menuePunkte, speichereWahl } from './kochatelier/kachelMenue';
import { dauerhaftArchiviert } from './kochatelier/stapelReihenfolge';
import useAlleListen from './kochatelier/useAlleListen';
import useAnsicht from './kochatelier/useAnsicht';
import useAtelierVorgaben from './kochatelier/useAtelierVorgaben';
import useSeiteFesthalten from './kochatelier/useSeiteFesthalten';
import useStapel from './kochatelier/useStapel';
import useSwipes from './kochatelier/useSwipes';
import { useTexte } from '../contexts/SpracheContext';
import useButtonIcons from '../hooks/useButtonIcons';
import { KEINE_KOCHDATEN } from '../hooks/useEigeneKochdaten';
import useKategorieBilder from '../hooks/useKategorieBilder';
import { KEINE_SAISONEINTRAEGE } from '../hooks/useSaisonmatrix';
import allgemeinTexte from '../i18n/texte/allgemein';
import bereicheTexte from '../i18n/texte/bereiche';
import tagesmenuTexte from '../i18n/texte/tagesmenu';
import { describeActors, useFuerDichAttribution } from '../utils/fuerDichAttribution';
import { hideExpiredCarriedRecipes, isFuerDichEntdecktList } from '../utils/fuerDichEntdeckt';
import { zeigeHinweis } from '../utils/hinweis';
import { gemeinsameKandidaten, rezepteDerListe } from '../utils/listenRezepte';
import { canEditRecipes } from '../utils/userManagement';

const NICHTS = [];

/**
 * Das Kochatelier: Rezepte einer interaktiven Liste als Stapel, über die man mit einem Wisch abstimmt, und was dabei herauskommt.
 * Die Bausteine liegen in kochatelier/.
 *
 * Ist der Stapel zu Ende, stehen die Ergebnisse da: in Listen mit mehreren die gemeinsamen Kandidaten, allein die eigene Auswahl.
 *
 * Das Tagesmenü einer gemeinsamen Liste hat eine eigene Einführung (einfuehrung/tagesmenue.js): Die Seite meldet, wann es mit
 * mindestens einer Kachel dasteht.
 *
 * @param {object} props
 * @param {Array<object>} props.interactiveLists
 * @param {Array<object>} [props.groups] - alle Listen, für die Zielliste einer Kachel
 * @param {Array<object>} props.recipes
 * @param {Array<object>} [props.allUsers] - für die Namen der Autoren
 * @param {function(object, { listId: string, view: string }): void} props.onSelectRecipe - die Herkunft kommt als `restoreState` zurück
 * @param {object} [props.currentUser]
 * @param {string[]} [props.selectedCategories] - Speisekategorien, nach denen der Stapel gefiltert ist
 * @param {function(string[]): void} [props.onSelectedCategoriesChange]
 * @param {object} [props.restoreState] - siehe useAnsicht
 * @param {function(): void} [props.onRestoreStateConsumed]
 * @param {Map<string, number>} [props.cookDatesMap] - aus useEigeneKochdaten
 * @param {Array<object>} [props.seasonMatrixEntries] - aus useSaisonmatrix
 */
export default function Tagesmenu({
  interactiveLists,
  groups = NICHTS,
  recipes,
  allUsers = NICHTS,
  onSelectRecipe,
  currentUser,
  selectedCategories = NICHTS,
  onSelectedCategoriesChange,
  restoreState,
  onRestoreStateConsumed,
  cookDatesMap = KEINE_KOCHDATEN,
  seasonMatrixEntries = KEINE_SAISONEINTRAEGE,
}) {
  const t = useTexte(tagesmenuTexte);
  const tB = useTexte(bereicheTexte);
  const tAllgemein = useTexte(allgemeinTexte);
  const { icon } = useButtonIcons();
  const kategorieBilder = useKategorieBilder(recipes);
  const rahmenRef = useRef(null);
  const [filterOffen, setFilterOffen] = useState(false);
  useSeiteFesthalten();

  const userId = currentUser?.id;
  const ansicht = useAnsicht(interactiveLists, recipes, restoreState, onRestoreStateConsumed);
  const { liste } = ansicht;
  const istFuerDich = isFuerDichEntdecktList(liste);
  const vorgaben = useAtelierVorgaben();
  const swipes = useSwipes(liste, currentUser);
  const { geladen, mitglieder, eigene, eintraege } = swipes;
  const gefolgte = useFuerDichAttribution(istFuerDich ? userId : null, istFuerDich ? liste : null);

  const rezepte = useMemo(() => {
    const alle = rezepteDerListe(liste, recipes);
    return istFuerDich && geladen ? hideExpiredCarriedRecipes(liste, alle, eigene) : alle;
  }, [liste, recipes, istFuerDich, geladen, eigene]);
  const stapel = useStapel({ rezepte, kategorien: selectedCategories, swipes, vorgaben, userId, cookDatesMap, seasonMatrixEntries });
  const gemeinsame = useMemo(
    () => (vorgaben ? gemeinsameKandidaten(rezepte, mitglieder, eintraege, userId).slice(0, vorgaben.grenze) : NICHTS),
    [vorgaben, rezepte, mitglieder, eintraege, userId]
  );
  const alleOffen = ansicht.darueber === 'alle';
  const alleListen = useAlleListen({ aktiv: alleOffen, listen: interactiveLists, recipes, userId, grenze: vorgaben?.grenze ?? 0 });

  const bereit = geladen && vorgaben !== null;
  const mehrere = mitglieder.length > 1;
  const mitAuswahl = currentUser?.tagesmenuTestmode !== false;
  const stapelZuEnde = rezepte.length > 0 && stapel.zuEnde;
  const ergebnisseDran = stapelZuEnde || (ansicht.ergebnisse && (!ansicht.mitgenommen || gemeinsame.length > 0));
  const zeigt = (alleOffen && 'alle')
    || (rezepte.length === 0 && 'leer')
    || (!bereit && 'laedt')
    || ansicht.darueber
    || (ergebnisseDran ? 'ergebnisse' : 'stapel');
  const mitKacheln = ['alle', 'auswahl', 'ergebnisse'].includes(zeigt) || (zeigt === 'laedt' && ansicht.mitgenommen);
  // „Zum Tagesmenü“ gibt es erst mit einem gemeinsamen Kandidaten. Die Einführung des Ateliers zeigt den Knopf für ihren Schritt
  // trotzdem, über dem Stapel, wo er später steht; er öffnet dann nichts (einfuehrung/nachbau.js, regeln.md R14)
  const nachbau = useNachbau('atelier-tagesmenue') && zeigt === 'stapel';
  // Nur in einer Liste mit mehreren: Allein und in „Für dich entdeckt“ stehen die eigenen Kandidaten da, und die Einführung
  // spricht von den gemeinsamen. Auch unter dem offenen Filter: Mit ihm endet die Einführung, und begänne dann die des Ateliers,
  // läge sie über ihm
  useMelde('tagesmenue', zeigt === 'ergebnisse' && mehrere && gemeinsame.length > 0);

  const autorName = (authorId) => (authorId && allUsers.find(({ id }) => id === authorId)?.vorname) || '';
  const gefolgteHinter = (recipeId) => (describeActors(gefolgte[recipeId], autorName) ? gefolgte[recipeId] : null);
  const melde = (geklappt) => { if (!geklappt) zeigeHinweis(tAllgemein('fehlerAllgemein'), { art: 'fehler' }); };

  const stimmeAb = async (recipe, flag) => {
    ansicht.zeigeStapel(); // sonst spränge der erste gemeinsame Kandidat nach einem Listenwechsel in die Ergebnisse
    melde(await swipes.stimmeAb(recipe, flag, { schwellen: vorgaben.schwellen, amZiel: stapel.amZiel }));
  };

  /** „Erzähl, wie war es?“: Die Kachel verschwindet gleich, die Ergebnisse bleiben offen, auch wenn der Grenzwert jetzt wieder frei ist */
  const waehle = async (punkt, recipe, seineListe) => {
    const inOffener = seineListe.id === liste.id;
    if (ergebnisseDran) ansicht.halteErgebnisse();
    if (punkt.stimme && inOffener) swipes.zeigeFuerAlle(recipe.id, punkt.stimme);
    melde(await speichereWahl(punkt, recipe, seineListe, userId));
    await Promise.all([inOffener && swipes.liesNach(recipe.id), alleOffen && alleListen.liesNach(seineListe, recipe.id)]);
  };

  /** Was Karten und Kacheln brauchen, um ein Rezept zu zeigen, zu öffnen und zu verschieben */
  const anzeige = {
    icon,
    kategorieBilder,
    autorName,
    gefolgteHinter,
    oeffne: (recipe, listId = liste.id) => onSelectRecipe(recipe, {
      listId,
      view: { stapel: 'stack', auswahl: 'auswahl' }[zeigt] ?? 'results',
    }),
    /** Über dunklen Bildern in der Alt-Fassung */
    menueSymbol: (bild) => (bild?.imageBrightness?.isBright === false && icon('tagesmenuKachelMenuAlt')) || icon('tagesmenuKachelMenu'),
    menuePunkte: (recipe, seineListe) => menuePunkte(recipe, seineListe, [...groups, ...interactiveLists], canEditRecipes(currentUser)),
    waehle,
  };

  // „Für dich entdeckt“ gehört einem allein: Dort stehen statt der gemeinsamen die eigenen Kandidaten
  const kandidaten = istFuerDich
    ? rezepte.filter(({ id }) => eigene[id]?.flag === 'kandidat').map((recipe) => ({ recipe, liste, gefolgte: gefolgteHinter(recipe.id) }))
    : gemeinsame.map((recipe) => ({ recipe, liste }));

  return (
    <div ref={rahmenRef} className={`tagesmenu-container${mitKacheln ? ' tagesmenu-container--results' : ''}`}>
      {/* Die Kacheln scrollen im Rahmen, nicht in der Seite: eigener Balken über der Pille (Scrollbalken.js) */}
      {mitKacheln && <Scrollbalken bereichRef={rahmenRef} />}

      {zeigt === 'leer' && (
        <div className="tagesmenu-empty">
          <span className="tagesmenu-empty-icon"></span>
          <p>{t('listeLeer')}</p>
        </div>
      )}
      {zeigt === 'stapel' && (
        <Stapel key={liste.id} karten={stapel.karten} nurNochEine={stapel.nurNochEine} onStimme={stimmeAb} recipes={recipes} anzeige={anzeige} />
      )}
      {zeigt === 'auswahl' && (
        <div className="tagesmenu-meine-auswahl" data-einfuehrung="atelier-auswahl-offen">
          <Seitenkopf titel={t('meineAuswahl')} />
          <EigeneGruppen
            liste={liste}
            rezepte={rezepte}
            eigene={eigene}
            dauerhaft={dauerhaftArchiviert(rezepte, { ...swipes, schwellen: vorgaben.schwellen }, userId)}
            anzeige={anzeige}
          />
        </div>
      )}
      {mitKacheln && zeigt !== 'auswahl' && (
        <div className="tagesmenu-results">
          <Seitenkopf titel={tB('kochatelier')} />
          {zeigt === 'ergebnisse' && <Kachelgruppe kacheln={kandidaten} anzeige={anzeige} />}
          {zeigt === 'ergebnisse' && !mehrere && mitAuswahl && (
            <EigeneGruppen liste={liste} rezepte={rezepte} eigene={eigene} ohne={istFuerDich ? 'kandidat' : undefined} anzeige={anzeige} />
          )}
          {zeigt === 'alle' && <Kachelgruppe kacheln={alleListen.kandidaten} anzeige={anzeige} />}
          {zeigt === 'alle' && alleListen.geladen && vorgaben && alleListen.kandidaten.length === 0 && (
            <div className="tagesmenu-empty">
              <p>{t('keineGemeinsamenKandidaten')}</p>
            </div>
          )}
        </div>
      )}

      {(interactiveLists.length > 1 || stapel.waehlbareKategorien.length > 0) && (
        <AtelierKnopf className="tagesmenu-filter-btn" icon={icon('filterButton')} text={t('filterOeffnen')} onClick={() => setFilterOffen(true)} stelle="atelier-filter" />
      )}
      {bereit && !alleOffen && rezepte.length > 0 && mitAuswahl && (
        <AtelierKnopf className="tagesmenu-meine-auswahl-btn" icon={icon('tagesmenuMeineAuswahl')} text={t('meineAuswahl')} onClick={ansicht.wechsleAuswahl} stelle="atelier-auswahl" />
      )}
      {bereit && !alleOffen && !ergebnisseDran && (gemeinsame.length > 0 || nachbau) && (
        <AtelierKnopf
          className="tagesmenu-zum-tagesMenu-btn"
          icon={icon('tagesmenuZumTagesMenu')}
          text={t('zumTagesmenue')}
          onClick={gemeinsame.length > 0 ? ansicht.zeigeErgebnisse : undefined}
          stelle="atelier-tagesmenue"
        />
      )}
      {zeigt === 'ergebnisse' && !stapelZuEnde && (
        <AtelierKnopf
          className="tagesmenu-zurueck-zum-stapel-btn"
          icon={icon('tagesmenuZurueckZumStapel')}
          text={t('zurueckZumStapel')}
          onClick={ansicht.zeigeStapel}
          stelle="atelier-zurueck"
        />
      )}

      <TagesmenuFilterOverlay
        isOpen={filterOffen}
        onClose={() => setFilterOffen(false)}
        interactiveLists={interactiveLists}
        selectedListId={alleOffen ? null : liste?.id}
        onSelectList={(id) => ansicht.waehleListe(id, mitKacheln)}
        onClearListFilter={zeigt === 'ergebnisse' && mehrere ? ansicht.zeigeAlleListen : undefined}
        categoryOptions={stapel.waehlbareKategorien}
        selectedCategories={selectedCategories}
        onSelectCategory={onSelectedCategoriesChange}
      />
    </div>
  );
}
