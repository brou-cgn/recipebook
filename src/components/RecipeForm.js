import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNutritionReference } from '../contexts/NutritionReferenceContext';
import { useRezeptTitel, useTexte } from '../contexts/SpracheContext';
import useEingabenVonVorhin from '../hooks/useEingabenVonVorhin';
import useFormularWerte from '../hooks/useFormularWerte';
import usePflichtfelder from '../hooks/usePflichtfelder';
import useUndoableDelete from '../hooks/useUndoableDelete';
import rezeptformularTexte from '../i18n/texte/rezeptformular';
import { getCustomLists } from '../utils/customLists';
import { containsHashForTypeahead } from '../utils/recipeLinks';
import { hatEigenesBild, ladeKategorieBilder } from '../utils/rezeptBilder';
import { schrittNummern } from '../utils/schrittNummern';
import Button from './Button';
import ConfirmDialog from './ConfirmDialog';
import { AbbrechenKnopf } from './FormularKnoepfe';
import FormularKopf from './FormularKopf';
import RecipeTypeahead from './RecipeTypeahead';
import SavingOverlay from './SavingOverlay';
import UndoLeisten from './UndoLeisten';
import { useMelde } from './einfuehrung/gemeldet';
import { Autor, Entwurf, Notizen, PortionenUndDauer, Schwierigkeit } from './rezeptformular/Angaben';
import Beispielzeile from './rezeptformular/Beispielzeile';
import Hinweise from './rezeptformular/Hinweise';
import ImportFenster from './rezeptformular/ImportFenster';
import Kategorien from './rezeptformular/Kategorien';
import KiBearbeitung from './rezeptformular/KiBearbeitung';
import TitelUndBilder from './rezeptformular/TitelUndBilder';
import Werkzeugleiste from './rezeptformular/Werkzeugleiste';
import ZeilenListe from './rezeptformular/ZeilenListe';
import {
  darfEigenstaendig, hatText, kategorienDerListe, rezeptAus, stand, verlinkteZutat, vorausgewaehlteListe, werteAus,
} from './rezeptformular/formularWerte';
import useFotos from './rezeptformular/useFotos';
import useKiBearbeitung from './rezeptformular/useKiBearbeitung';
import useUmformulieren from './rezeptformular/useUmformulieren';
import zeilenAktionen from './rezeptformular/zeilenAktionen';
import './RecipeForm.css';

/**
 * Rezept anlegen, bearbeiten, als eigene Version speichern oder einen Import prüfen. Hier läuft nur zusammen, was unter rezeptformular/
 * steht: Alles, was im Formular steht, ist ein Objekt (formularWerte.js), und geändert wird es nur über `setze`.
 *
 * Ein anderes Rezept braucht ein neues Formular (`key`): Nachgeladen wird nichts, auch nicht, wenn sich das eigene Profil ändert.
 *
 * @param {object} props
 * @param {object} [props.recipe] - fehlt bei einem neuen Rezept
 * @param {function(object): Promise<void>} props.onSave
 * @param {function(Array<object>): void} props.onBulkImport
 * @param {function(): void} props.onCancel
 * @param {object} [props.currentUser]
 * @param {Array<object>} [props.allUsers]
 * @param {boolean} [props.isCreatingVersion] - eine eigene Version von `recipe`
 * @param {string} [props.versionChangeSummary] - was die KI dafür schon geändert hat
 * @param {Array<object>} [props.allRecipes] - zum Verlinken in den Zutaten
 * @param {string|null} [props.activeGroupId] - Liste, aus der heraus das Rezept angelegt wird
 * @param {Array<object>} [props.groups]
 * @param {string} [props.publicGroupId]
 * @param {Array<object>} [props.privateLists]
 * @param {string} [props.initialWebImportUrl] - öffnet gleich den Webimport
 * @param {string} [props.initialWebImportAuthorId]
 * @param {function(object): void} [props.onSelectTempRecipe] - prüft einen wartenden Import
 * @param {object} [props.eingaben] - Anschluss aus src/app/useUngespeicherteEingaben.js
 */
export default function RecipeForm({
  recipe, onSave, onBulkImport, onCancel, currentUser, allUsers = [], isCreatingVersion = false, versionChangeSummary = '', allRecipes = [],
  activeGroupId = null, groups = [], publicGroupId, privateLists = [], initialWebImportUrl = '', initialWebImportAuthorId = '', onSelectTempRecipe,
  eingaben,
}) {
  const t = useTexte(rezeptformularTexte);
  const zeigeTitel = useRezeptTitel();
  const { rows: referenzen } = useNutritionReference();
  const userId = currentUser?.id;

  const vorhin = useEingabenVonVorhin(eingaben);
  const [original] = useState(() => werteAus(recipe, { neueVersion: isCreatingVersion, userId }));
  const [werte, setze] = useFormularWerte({ ...original, ...vorhin?.werte });

  const [listen, setListen] = useState({ cuisineTypes: [], mealCategories: [], portionUnits: [] });
  useEffect(() => {
    const lade = async () => {
      const geladen = await getCustomLists();
      setListen((leer) => ({ ...leer, ...geladen }));
    };
    lade();
  }, []);
  // Ein Import kann eine Kategorie nennen, die nicht in der Liste steht. Zu sehen wäre sie nicht, und die Pflichtprüfung hielte sie für eine
  // Auswahl (Tech-Check P67)
  useEffect(() => {
    if (recipe?.isTemp) setze('speisekategorie', (bisher) => kategorienDerListe(bisher, listen.mealCategories));
  }, [recipe?.isTemp, listen.mealCategories, setze]);
  const anfang = useMemo(() => stand(recipe?.isTemp
    ? { ...original, speisekategorie: kategorienDerListe(original.speisekategorie, listen.mealCategories) }
    : original), [original, recipe?.isTemp, listen.mealCategories]);
  const unveraendert = stand(werte) === anfang;
  // Nur ein Rezept mit gespeichertem Bild kann ein Kategoriebild enthalten
  useEffect(() => {
    if (recipe && hatEigenesBild(recipe)) ladeKategorieBilder();
  }, [recipe]);

  const undo = useUndoableDelete();
  const aendereZutaten = (fn) => setze('ingredients', fn);
  const aendereSchritte = (fn) => setze('steps', fn);
  const fotos = useFotos({ bilder: werte.images, gespeichert: original.images, aendere: (fn) => setze('images', fn), undo });
  const zutaten = zeilenAktionen({
    art: 'ingredient', zeilen: werte.ingredients, aendere: aendereZutaten, undo, geloescht: t('zutatGeloescht'),
  });
  const schritte = zeilenAktionen({ art: 'step', zeilen: werte.steps, aendere: aendereSchritte, undo, geloescht: t('schrittGeloescht') });
  const umformulieren = useUmformulieren(werte.steps, aendereSchritte);

  const kiErlaubt = Boolean(recipe?.id && !isCreatingVersion && !recipe.isTemp && currentUser?.versionDictation);
  const ki = useKiBearbeitung({ moeglich: kiErlaubt && unveraendert, werte, setze });

  const [auswahl, setAuswahl] = useState(vorhin?.auswahl ?? null);
  const vorausgewaehlt = vorausgewaehlteListe({ recipe, webimportUrl: initialWebImportUrl, activeGroupId, privateLists, currentUser });
  const listeId = auswahl ?? vorausgewaehlt;
  // Auch „Keine (öffentlich)“ ist eine Wahl. Steht es nur da, weil es keine andere gibt, entscheidet der Ort, an dem das Rezept entsteht
  const gewaehlteListe = auswahl ?? (vorausgewaehlt || undefined);
  const [fenster, setFenster] = useState(!recipe && initialWebImportUrl && !vorhin ? { art: 'web' } : null);

  // Ein „#“ in einer Zutat sucht nach dem Rezept, das sie verlinken soll. Was davor steht, ist die Menge
  const [verlinkt, setVerlinkt] = useState(null);
  const schreibeZutat = (index, text) => {
    zutaten.schreibe(index, text);
    setVerlinkt(werte.ingredients[index].type === 'ingredient' && containsHashForTypeahead(text) ? index : null);
  };
  const verlinke = (rezept) => {
    zutaten.schreibe(verlinkt, verlinkteZutat(werte.ingredients[verlinkt].text, rezept));
    setVerlinkt(null);
  };

  const pflicht = usePflichtfelder({
    title: !werte.title.trim(),
    speisekategorie: werte.speisekategorie.length === 0,
    ingredients: !werte.ingredients.some(hatText),
    steps: !werte.steps.some(hatText),
  });
  const formular = useRef(null);
  const reicheEin = () => formular.current?.requestSubmit();
  const [speichert, setSpeichert] = useState(false);
  const [wartet, setWartet] = useState(false); // auf Fotos, die noch hochladen
  // Am eigenen Rezept: als Version speichern oder als Rezept für sich? Gefragt wird erst, wenn sonst nichts mehr fehlt
  const mitWahl = isCreatingVersion && darfEigenstaendig(recipe, currentUser);
  const [wahl, setWahl] = useState(null);
  const speichere = async ({ ohneFotos = false, art } = {}) => {
    if (speichert || !pflicht.pruefe()) return;
    if (fotos.laden && !ohneFotos) {
      setWartet(true);
      return;
    }
    if (mitWahl && !art) {
      setWahl({ ohneFotos });
      return;
    }
    setWahl(null);
    setSpeichert(true);
    try {
      const rezept = rezeptAus(werte, {
        recipe, neueVersion: isCreatingVersion, eigenstaendig: art === 'rezept', currentUser, referenzen, listeId: gewaehlteListe,
      });
      undo.commitAll();
      // Auch wenn das Speichern erst später ankommt (offline), bleiben die Fotos
      fotos.uebergib();
      await onSave(rezept);
    } finally {
      setSpeichert(false);
    }
  };
  // Sind alle Fotos da, geht das Speichern weiter. Scheiterte eines, bleibt das Formular offen, die Meldung dazu steht schon da
  useEffect(() => {
    if (!wartet || fotos.laden) return;
    setWartet(false);
    if (!fotos.gescheitert) formular.current?.requestSubmit();
  }, [wartet, fotos.laden, fotos.gescheitert]);

  // Auch was die KI an einer eigenen Version schon geändert hat, ginge beim Schließen verloren. Was gerade gespeichert wird, nicht mehr
  const ungespeichert = !speichert && (!unveraendert || listeId !== vorausgewaehlt || Boolean(versionChangeSummary));
  useEffect(() => {
    eingaben?.melde(ungespeichert ? { werte, auswahl, raeumeAuf: fotos.raeumeAuf } : null);
  }, [eingaben, ungespeichert, werte, auswahl, fotos.raeumeAuf]);

  // Die Einführung des Formulars beginnt nur an einem neuen Rezept, in dem noch nichts steht. Ein geteilter Link gehört dem Webimport,
  // der mit ihm aufgeht: Dann wartet sie auf das nächste
  useMelde('rezeptformular', !recipe && !vorhin && !initialWebImportUrl && !ungespeichert && !fenster && !speichert);

  let titel = recipe ? t('rezeptBearbeiten') : t('neuesRezept');
  if (recipe?.isTemp) titel = t('importPruefen');
  if (isCreatingVersion) titel = t('eigeneVersion');
  const speichern = recipe ? t('rezeptAktualisieren') : t('rezeptSpeichern');
  const felder = { werte, setze };

  return (
    <div className="recipe-form-container">
      <FormularKopf
        titel={titel}
        abbrechen={t('bearbeitungAbbrechen')}
        speichern={speichern}
        kurz={recipe ? t('aktualisieren') : undefined}
        speichert={speichert}
        onSpeichern={reicheEin}
        onAbbrechen={onCancel}
      />
      <Hinweise
        recipe={recipe}
        neueVersion={isCreatingVersion}
        eingearbeitet={isCreatingVersion ? versionChangeSummary : ki.zusammenfassung}
        onSelectTempRecipe={onSelectTempRecipe}
      />

      <form
        ref={formular}
        className="recipe-form"
        onSubmit={(e) => {
          e.preventDefault();
          speichere();
        }}
      >
        {(!recipe || recipe.isTemp) && (
          <Werkzeugleiste
            importe={!recipe}
            currentUser={currentUser}
            privateLists={privateLists}
            listeId={listeId}
            onListe={setAuswahl}
            onImport={setFenster}
          />
        )}
        <TitelUndBilder {...felder} fotos={fotos} pflicht={pflicht} />
        {currentUser?.role === 'admin' && <Autor {...felder} allUsers={allUsers} />}
        <PortionenUndDauer {...felder} portionUnits={listen.portionUnits} />
        <Kategorien
          {...felder}
          listen={listen}
          zeigeTyp={(name) => setListen((jetzt) => ({ ...jetzt, cuisineTypes: [...jetzt.cuisineTypes, name] }))}
          vorschlaege={recipe?.kulinarikVorschlag}
          userId={userId}
          pflicht={pflicht}
        />
        <Schwierigkeit {...felder} />
        <Beispielzeile rezepte={allRecipes}>
          <ZeilenListe
            art="ingredient"
            zeilen={werte.ingredients}
            aktionen={zutaten}
            onSchreibe={schreibeZutat}
            fehler={pflicht.feldFehler('ingredients', t('zutatFehlt'))}
          />
        </Beispielzeile>
        <ZeilenListe
          art="step"
          zeilen={werte.steps}
          nummern={schrittNummern(werte.steps)}
          aktionen={schritte}
          fehler={pflicht.feldFehler('steps', t('schrittFehlt'))}
        >
          {umformulieren.moeglich && (
            <Button onClick={umformulieren.formuliereUm} loading={umformulieren.laeuft} title={t('umformulierenTitel')}>
              {umformulieren.laeuft ? t('formuliereUm') : t('umformulieren')}
            </Button>
          )}
        </ZeilenListe>
        <Notizen {...felder} />
        <Entwurf {...felder} />
      </form>

      <UndoLeisten banners={undo.banners} onUndo={undo.undoDelete} />
      <AbbrechenKnopf beschriftung={t('bearbeitungAbbrechen')} onClick={onCancel} />
      <ImportFenster
        fenster={fenster}
        onSchliessen={() => setFenster(null)}
        onVerlassen={onCancel}
        onBulkImport={onBulkImport}
        kategorien={listen.mealCategories}
        ziel={{ selectedGroupId: gewaehlteListe, activeGroupId, groups, publicGroupId }}
        userId={userId}
        webimportUrl={initialWebImportUrl}
        webimportAutorId={initialWebImportAuthorId}
      />
      {verlinkt !== null && (
        <RecipeTypeahead
          recipes={allRecipes.filter(({ id }) => id !== recipe?.id)}
          onSelect={verlinke}
          onCancel={() => setVerlinkt(null)}
          inputValue={werte.ingredients[verlinkt].text}
        />
      )}
      {speichert && <SavingOverlay label={t('rezeptWirdGespeichert')} />}
      {wartet && fotos.laden && (
        <ConfirmDialog
          title={t('fotosLadenTitel', { anzahl: fotos.laden.gesamt })}
          message={t('fotosLadenText', { anzahl: fotos.laden.gesamt })}
          confirmLabel={t('ohneFotosSpeichern', { anzahl: fotos.laden.gesamt })}
          confirmVariant="primary"
          onConfirm={() => {
            setWartet(false);
            speichere({ ohneFotos: true });
          }}
          onCancel={() => setWartet(false)}
        />
      )}
      {wahl && (
        <ConfirmDialog
          title={t('versionOderRezeptTitel')}
          message={t('versionOderRezeptText', { titel: zeigeTitel(recipe) })}
          confirmLabel={t('alsVersion')}
          confirmVariant="primary"
          alternativeLabel={t('alsRezept')}
          onConfirm={() => speichere({ ...wahl, art: 'version' })}
          onAlternative={() => speichere({ ...wahl, art: 'rezept' })}
          onCancel={() => setWahl(null)}
        />
      )}
      <KiBearbeitung erlaubt={kiErlaubt} ki={ki} speichern={speichern} onSpeichern={reicheEin} gesperrt={speichert} />
    </div>
  );
}
