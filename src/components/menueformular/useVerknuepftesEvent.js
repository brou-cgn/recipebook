import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTexte } from '../../contexts/SpracheContext';
import useStabilerCallback from '../../hooks/useStabilerCallback';
import festtafelTexte from '../../i18n/texte/festtafel';
import { getEvent, saveCustomDrink, subscribeToEvent } from '../../utils/eventsFirestore';
import { resolveGuestLinkChoice, sameIds, updateLinkedEvent } from '../../utils/guestLinkSync';
import { zeigeHinweis } from '../../utils/hinweis';
import { updateMenu } from '../../utils/menuFirestore';
import { applyItemOrder, istGetraenkeAbschnitt } from '../../utils/menuSections';
import { computeRecipeDrinkEinheitsgroesse } from '../../utils/ingredientUtils';
import { decodeRecipeLink, encodeRecipeLink } from '../../utils/recipeLinks';
import { mit, mitGetraenk, mitGetraenkeAbschnitt, verknuepfung } from './menueWerte';

const MINERALWASSER = 'predefined_mineralwasser';

/** Das verknüpfte Event, wie es gerade ist. Gehört es jemand anderem, lehnen die Regeln das Lesen ab: Dann fehlt es */
function useLaufendesEvent({ id, ownerId } = {}) {
  const quelle = id && ownerId ? `${ownerId}/${id}` : null;
  const [stand, setStand] = useState({ quelle: null, event: null });
  useEffect(() => {
    if (!quelle) return undefined;
    const melde = (event) => setStand({ quelle, event });
    return subscribeToEvent(ownerId, id, melde, { onPermissionDenied: () => melde(null) });
  }, [quelle, ownerId, id]);
  const da = stand.quelle === quelle;
  return { event: da ? stand.event : null, laedt: Boolean(quelle) && !da };
}

/**
 * Die Mengenkalkulation eines Menüs: Sie steht in einem Event, und Gäste und Getränke sind dort dieselben wie im Menü.
 *
 * Ist das Menü schon gespeichert, gelten Verknüpfung und Gäste sofort an beiden Stellen, auch wenn jemand das Formular danach abbricht. Über die
 * gespeicherte Verknüpfung findet das Event die Menüs, denen es seinerseits Gäste weitergibt. Getränke kommen mit `gleicheAb` ins Event.
 *
 * @param {object} props
 * @param {object} [props.menu]
 * @param {object} props.werte - aus menueWerte.js
 * @param {function(string, *): void} props.setze
 * @param {function(string, *): void} props.merkeGespeichert - was davon sofort am Menü steht
 * @param {string} props.userId
 * @param {Array<object>} props.guests
 * @param {Array<object>} props.recipes
 * @param {Array<object>} props.customDrinks - Getränke aller Mitglieder
 * @param {function(string, function(): void): void} props.meldeEntfernt - Name und was „Rückgängig“ tut
 */
export default function useVerknuepftesEvent({ menu, werte, setze, merkeGespeichert, userId, guests, recipes, customDrinks, meldeEntfernt }) {
  const t = useTexte(festtafelTexte);
  const { verknuepft, sections, descriptionGuestIds: gaeste } = werte;
  const { event, laedt } = useLaufendesEvent(verknuepft ?? undefined);
  const eigenes = Boolean(event) && verknuepft.ownerId === userId;

  /** Getränke des Events in ihrer Reihenfolge, ohne die hier entfernten */
  const getraenke = useMemo(() => {
    const ids = (event?.customDrinkIds ?? []).filter((id) => !verknuepft.entfernt.includes(id));
    return applyItemOrder(verknuepft?.reihenfolge, ids, (id) => id)
      .map((id) => ({ id, recipeId: decodeRecipeLink(customDrinks.find((getraenk) => getraenk.id === id)?.name)?.recipeId }));
  }, [event, verknuepft, customDrinks]);

  /** @param {object} [felder] - wie es am Menü heißt, wenn nicht wie im Formular */
  const merkeAmMenue = (feld, wert, felder = { [feld]: wert }) => {
    if (!menu?.id) return;
    updateMenu(menu.id, felder)?.catch((err) => console.error('[MenuForm] Menü nicht aktualisiert:', err));
    merkeGespeichert(feld, wert);
  };
  const melde = (err) => {
    console.error('[MenuForm] Event nicht aktualisiert:', err);
    zeigeHinweis(t('fehlerKalkulation'), { art: 'fehler' });
  };

  // Nacheinander, jede Änderung auf dem Stand, den die vorige im Event hinterließ: Sonst überholt eine die andere
  const schlange = useRef(Promise.resolve());
  const laufendes = useRef(null);
  useLayoutEffect(() => { laufendes.current = event; });
  const uebertrage = (guestIds, ziel, fahrer = []) => {
    schlange.current = schlange.current.then(() => {
      const jetzt = laufendes.current?.id === ziel.id ? laufendes.current : ziel;
      const driverGuestIds = [...new Set([...(jetzt.driverGuestIds ?? []), ...fahrer])];
      return updateLinkedEvent({ event: { ...jetzt, driverGuestIds }, ownerId: userId, guestIds, guests, customDrinks });
    }).catch(melde);
  };

  const setzeGaeste = (guestIds, fahrer) => {
    setze('descriptionGuestIds', guestIds);
    if (!menu?.id || !eigenes) return;
    merkeAmMenue('descriptionGuestIds', guestIds);
    uebertrage(guestIds, event, fahrer);
  };
  const nimmGastAuf = useStabilerCallback((id, index, fahrer) => setzeGaeste(mit(gaeste, id, index), fahrer));

  /** Getränk zu einem Rezept; gibt es noch keines, entsteht es: Longdrink, ein Glas so groß wie die Zutaten einer Portion */
  const getraenkZu = async (recipeId) => {
    const rezept = recipes.find(({ id }) => id === recipeId);
    const vorhanden = customDrinks.find(({ name }) => decodeRecipeLink(name)?.recipeId === recipeId);
    if (!rezept || vorhanden) return vorhanden;
    const neues = {
      name: encodeRecipeLink(rezept.id, rezept.title),
      kategorie: 'longdrinks',
      einheiten: [{ einheitsgroesse: computeRecipeDrinkEinheitsgroesse(rezept.ingredients, rezept.portionen), einheit: 'Drink' }],
    };
    return { ...neues, id: await saveCustomDrink(userId, neues) };
  };
  /** `zuRezepten` nennt auch Getränke, die eben erst entstanden sind und in `customDrinks` noch fehlen */
  const getraenkeDesMenues = async () => {
    const abschnitte = sections.filter(istGetraenkeAbschnitt);
    const zuRezepten = (await Promise.all(abschnitte.flatMap(({ recipeIds }) => recipeIds).map(getraenkZu))).filter(Boolean);
    return { ids: [...new Set([...abschnitte.flatMap(({ drinkIds = [] }) => drinkIds), ...zuRezepten.map(({ id }) => id)])], zuRezepten };
  };

  const setzeVerknuepfung = (eventId) => {
    const neue = eventId ? verknuepfung(eventId, userId) : null;
    setze('verknuepft', neue);
    if (eventId) setze('sections', mitGetraenkeAbschnitt);
    merkeAmMenue('verknuepft', neue, { eventId, eventOwnerId: eventId ? userId : null });
  };

  return {
    event,
    laedt,
    getraenke,
    nimmGastAuf,
    entferneGast: (id, name) => {
      const index = gaeste.indexOf(id);
      const fahrer = event?.driverGuestIds?.filter((anderer) => anderer === id);
      setzeGaeste(gaeste.filter((anderer) => anderer !== id));
      meldeEntfernt(name, () => nimmGastAuf(id, index, fahrer));
    },

    /** Verknüpft ein vorhandenes Event. `wahl` sagt, wessen Gäste gelten: 'event', 'menu' oder 'all' */
    verknuepfe: (neues, wahl) => {
      const { menuGuestIds, eventGuestIds } = resolveGuestLinkChoice(wahl, neues.selectedGuestIds, gaeste);
      setzeVerknuepfung(neues.id);
      setze('descriptionGuestIds', menuGuestIds);
      if (!sameIds(menuGuestIds, gaeste)) merkeAmMenue('descriptionGuestIds', menuGuestIds);
      if (wahl !== 'event') uebertrage(eventGuestIds, neues);
    },
    loese: () => setzeVerknuepfung(null),

    /** Getränke für ein neues Event; Mineralwasser gehört immer dazu */
    bereiteVor: async () => [...new Set([...(await getraenkeDesMenues()).ids, MINERALWASSER])],
    /** Verknüpft das eben angelegte Event. Was dort im Formular dazukam oder wegfiel, gilt auch fürs Menü */
    uebernimm: async (eventId) => {
      setzeVerknuepfung(eventId);
      try {
        const { selectedGuestIds = gaeste, customDrinkIds = [] } = await getEvent(userId, eventId) ?? {};
        setze('descriptionGuestIds', selectedGuestIds);
        merkeAmMenue('descriptionGuestIds', selectedGuestIds);
        if (customDrinkIds.includes(MINERALWASSER)) {
          setze('sections', (jetzt) => mitGetraenk(jetzt, jetzt.find(istGetraenkeAbschnitt)?.id, MINERALWASSER));
        }
      } catch (err) {
        console.error('[MenuForm] Neues Event nicht gelesen:', err);
      }
    },

    /**
     * Bringt die Getränke des Menüs ins Event, dazu Gäste, die dort noch fehlen. Getränke, die nur im Event stehen, bleiben. Scheitert es, ist
     * das Menü trotzdem zu speichern. Fremde Events ändert die App nicht.
     */
    gleicheAb: async () => {
      if (!eigenes) return;
      await schlange.current;
      try {
        const jetzt = laufendes.current;
        const { ids, zuRezepten } = await getraenkeDesMenues();
        const drinkIds = [...new Set([...getraenke.map(({ id }) => id), ...ids])];
        const gleich = drinkIds.join() === (jetzt.customDrinkIds ?? []).join();
        if (gleich && sameIds(gaeste, jetzt.selectedGuestIds)) return;
        await updateLinkedEvent({
          event: jetzt, ownerId: userId, guestIds: gaeste, drinkIds: gleich ? undefined : drinkIds, guests, customDrinks: [...customDrinks, ...zuRezepten],
        });
      } catch (err) {
        melde(err);
      }
    },
  };
}
