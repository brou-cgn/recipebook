import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTexte } from '../contexts/SpracheContext';
import useEingabenVonVorhin from '../hooks/useEingabenVonVorhin';
import useFormularWerte from '../hooks/useFormularWerte';
import usePflichtfelder from '../hooks/usePflichtfelder';
import useUndoableDelete from '../hooks/useUndoableDelete';
import allgemeinTexte from '../i18n/texte/allgemein';
import festtafelTexte from '../i18n/texte/festtafel';
import { AbbrechenKnopf, SpeichernKnopf } from './FormularKnoepfe';
import FormularKopf from './FormularKopf';
import SavingOverlay from './SavingOverlay';
import UndoLeisten from './UndoLeisten';
import Abschnitte from './menueformular/Abschnitte';
import Beschreibung from './menueformular/Beschreibung';
import DatumUndFoto from './menueformular/DatumUndFoto';
import EventAuswahl from './menueformular/EventAuswahl';
import Kalkulation from './menueformular/Kalkulation';
import NeuesEvent from './menueformular/NeuesEvent';
import abschnittsAktionen from './menueformular/abschnittsAktionen';
import { menueAus, mitNeuenKennungen, stand, werteAus } from './menueformular/menueWerte';
import baueRasterbild from './menueformular/rasterbild';
import useAuswahl from './menueformular/useAuswahl';
import useMenuefoto from './menueformular/useMenuefoto';
import useVerknuepftesEvent from './menueformular/useVerknuepftesEvent';
import './MenuForm.css';

/**
 * Menü anlegen oder bearbeiten. Hier läuft nur zusammen, was unter menueformular/ steht: Alles, was im Formular steht, ist ein Objekt
 * (menueWerte.js), und geändert wird es nur über `setze`.
 *
 * Ein anderes Menü braucht ein neues Formular (`key`): Nachgeladen wird nichts.
 *
 * @param {object} props
 * @param {object|null} props.menu - fehlt bei einem neuen Menü
 * @param {Array<object>} props.recipes
 * @param {function(object): Promise<boolean>} props.onSave - false, wenn das Speichern scheiterte
 * @param {function(): void} props.onCancel
 * @param {object} [props.currentUser]
 * @param {Array<object>} [props.allUsers]
 * @param {Array<object>} [props.events] - eigene, zum Verknüpfen
 * @param {Array<object>} [props.guestProfiles] - eigene und die der eigenen Events
 * @param {Array<object>} [props.allGuestProfiles] - alle, nur für Admins
 * @param {boolean} [props.allGuestProfilesLoaded]
 * @param {Array<object>} [props.customDrinks] - Getränke aller Mitglieder
 * @param {boolean} [props.customDrinksLoaded]
 * @param {object} [props.eingaben] - Anschluss aus src/app/useUngespeicherteEingaben.js
 */
export default function MenuForm({
  menu, recipes, onSave, onCancel, currentUser, allUsers = [], events = [], guestProfiles = [], allGuestProfiles = [], allGuestProfilesLoaded = false,
  customDrinks = [], customDrinksLoaded, eingaben,
}) {
  const t = useTexte(festtafelTexte);
  const tAllgemein = useTexte(allgemeinTexte);
  const userId = currentUser?.id;
  const guests = allGuestProfilesLoaded && allGuestProfiles.length > 0 ? allGuestProfiles : guestProfiles;

  const vorhin = useEingabenVonVorhin(eingaben);
  const [original] = useState(() => werteAus(menu));
  const [werte, setze] = useFormularWerte(() => (vorhin ? mitNeuenKennungen({ ...original, ...vorhin.werte }) : original));
  // Was seitdem schon am Menü steht, ohne „Speichern“: Gäste und Verknüpfung (useVerknuepftesEvent.js)
  const [gespeichert, merkeGespeichert] = useFormularWerte(vorhin?.gespeichert ?? {});
  const { name, sections, verknuepft } = werte;
  const undo = useUndoableDelete();
  const meldeEntfernt = (key, onUndo) => undo.scheduleDelete({ key, message: tAllgemein('entfernt', { name: key }), onConfirm: () => {}, onUndo });

  const foto = useMenuefoto({ url: werte.foto, setze, meldeEntfernt });
  const auswahl = useAuswahl({ recipes, customDrinks, currentUser, allUsers });
  const event = useVerknuepftesEvent({ menu, werte, setze, merkeGespeichert, userId, guests, recipes, customDrinks, meldeEntfernt });
  const aktionen = abschnittsAktionen({ sections, setze, imEvent: event.getraenke, meldeEntfernt });
  // Statt des Formulars: die Auswahl eines Events, oder die Getränke für ein neues
  const [fenster, setFenster] = useState(null);

  const pflicht = usePflichtfelder({
    menuName: !name.trim(),
    sections: !sections.some(({ recipeIds, drinkIds = [] }) => recipeIds.length > 0 || drinkIds.length > 0),
  });
  const formular = useRef(null);
  const reicheEin = () => formular.current?.requestSubmit();
  const [speichert, setSpeichert] = useState(false);
  const speichere = async () => {
    if (speichert || foto.laedt || !pflicht.pruefe()) return;
    setSpeichert(true);
    try {
      undo.commitAll();
      const [rasterbild] = await Promise.all([baueRasterbild(menu, sections, recipes), event.gleicheAb()]);
      await onSave({ ...menueAus(werte, { menu, userId }), ...rasterbild });
    } finally {
      setSpeichert(false);
    }
  };

  const anfang = useMemo(() => stand({ ...original, ...gespeichert }), [original, gespeichert]);
  const ungespeichert = !speichert && stand(werte) !== anfang;
  useEffect(() => {
    eingaben?.melde(ungespeichert ? { werte, gespeichert } : null);
  }, [eingaben, ungespeichert, werte, gespeichert]);

  const schliesse = () => setFenster(null);
  if (fenster?.art === 'auswahl') {
    return (
      <EventAuswahl
        events={events}
        gaeste={werte.descriptionGuestIds}
        onWaehle={(neues, wahl) => {
          event.verknuepfe(neues, wahl);
          schliesse();
        }}
        onSchliessen={schliesse}
      />
    );
  }
  if (fenster?.art === 'neu') {
    return (
      <NeuesEvent
        anfang={{ eventName: name.trim(), date: werte.menuDate, customDrinkIds: fenster.getraenke, selectedGuestIds: werte.descriptionGuestIds }}
        currentUser={currentUser}
        recipes={recipes}
        guestProfiles={guestProfiles}
        customDrinks={customDrinks}
        customDrinksLoaded={customDrinksLoaded}
        onGespeichert={(eventId) => {
          event.uebernimm(eventId);
          schliesse();
        }}
        onAbbrechen={schliesse}
      />
    );
  }

  const speichern = t(menu ? 'menueAktualisieren' : 'menueSpeichern');
  return (
    <div className="menu-form-container">
      <FormularKopf
        titel={t(menu ? 'menueBearbeiten' : 'neuesMenue')}
        abbrechen={t('bearbeitungAbbrechen')}
        speichern={speichern}
        kurz={menu ? t('aktualisieren') : undefined}
        speichert={speichert}
        gesperrt={foto.laedt}
        onSpeichern={reicheEin}
        onAbbrechen={onCancel}
      />

      <form
        ref={formular}
        className="menu-form"
        onSubmit={(e) => {
          e.preventDefault();
          speichere();
        }}
      >
        <div className="form-group">
          <label htmlFor="menuName">{t('menueName')}</label>
          <input
            type="text"
            id="menuName"
            value={name}
            onChange={(e) => setze('name', e.target.value)}
            placeholder={t('menueNameBeispiel')}
            aria-required="true"
            {...pflicht.feldProps('menuName')}
          />
          {pflicht.feldFehler('menuName', t('nameFehlt'))}
        </div>
        <Beschreibung werte={werte} setze={setze} guests={guests} onNimmAuf={event.nimmGastAuf} onEntferne={event.entferneGast} />
        <DatumUndFoto datum={werte.menuDate} onDatum={(tag) => setze('menuDate', tag)} foto={foto} />
        <Kalkulation
          verknuepft={Boolean(verknuepft)}
          event={event}
          onWaehle={() => setFenster({ art: 'auswahl' })}
          onNeu={(getraenke) => setFenster({ art: 'neu', getraenke })}
        />
        <Abschnitte
          sections={sections}
          recipes={recipes}
          imEvent={event.getraenke}
          auswahl={auswahl}
          aktionen={aktionen}
          fehler={pflicht.feldFehler('sections', t('rezeptFehlt'))}
        />
      </form>

      <AbbrechenKnopf beschriftung={t('bearbeitungAbbrechen')} onClick={onCancel} disabled={speichert} />
      <SpeichernKnopf beschriftung={speichern} onClick={reicheEin} disabled={speichert || foto.laedt} />
      <UndoLeisten banners={undo.banners} onUndo={undo.undoDelete} />
      {speichert && <SavingOverlay label={t('menueWirdGespeichert')} />}
    </div>
  );
}
