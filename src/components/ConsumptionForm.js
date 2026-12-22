import React, { useState, useEffect, useRef } from 'react';
import './PortionSelector.css';
import './EventsPage.css';
import {
  submitConsumption,
  lockEinkaufMengen,
  unlockEinkaufMengen,
  lockVerbrauchMengen,
  unlockVerbrauchMengen,
  setEventStatus,
} from '../utils/eventsFirestore';
import { resolveDrinkDisplay } from '../utils/drinkDisplay';
import { calculateCascadingEinkauf } from '../utils/einkaufCascade';
import { formatQuantityFraction, parseFractionQuantity } from '../utils/fractionFormat';
import { useLongPress } from '../utils/useLongPress';
import { useGroupLock } from '../hooks/useGroupLock';
import { sammleZutaten, rechneZeilen, zeileOhneID } from '../utils/einkaufsliste';
import { getCustomLists, getButtonIcons, getEffectiveIcon, getDarkModePreference, addMissingConversionEntries, DEFAULT_BUTTON_ICONS } from '../utils/customLists';
import { defaultButtonIcon } from '../utils/defaultButtonIcons';
import { isBase64Image } from '../utils/imageUtils';
import ShoppingListModal from './ShoppingListModal';
import LockToggleButton from './LockToggleButton';
import LockIcon from './icons/LockIcon';
import UnlockIcon from './icons/UnlockIcon';
import WarningIcon from './icons/WarningIcon';
import ShoppingCartIcon from './icons/ShoppingCartIcon';
import CupIcon from './icons/CupIcon';
import ChevronRightIcon from './icons/ChevronRightIcon';
import useModalScrollLock from '../hooks/useModalScrollLock';
import useFadeOutClose from '../hooks/useFadeOutClose';
import useGemerktePortionen from '../hooks/useGemerktePortionen';
import Button from './Button';
import { useSprache, useTexte, useRezeptTitel } from '../contexts/SpracheContext';
import { formatiereZahl } from '../i18n/format';
import { STANDARD_SPRACHE } from '../i18n/sprachen';
import { getraenkKategorieAnzeige } from '../utils/drinkCategories';
import getraenkeTexte from '../i18n/texte/getraenke';
import rezeptansichtTexte from '../i18n/texte/rezeptansicht';
import allgemeinTexte from '../i18n/texte/allgemein';
import { useEventName } from '../hooks/useMenueEventText';

// Groesse einer Einheit, unter 1 l in ml, sonst in l mit einer Nachkommastelle nach der Sprache.
function getEinheitSizeLabel(einheitsgroesse, sprache = STANDARD_SPRACHE) {
  const liters = Number(einheitsgroesse);
  if (liters < 1) {
    return `${Math.round(liters * 1000)} ml`;
  }
  return `${formatiereZahl(liters, sprache, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} l`;
}

// t: Texte aus getraenke.js fuer Kategorien und vordefinierte Getraenke in der geltenden Sprache
function getRowDrinkName(row, recipes, t) {
  if ((row.isCustomDrink || row.isPredefinedDrink) && row.drinkLabel) return resolveDrinkDisplay(row.drinkLabel, recipes, t).displayName;
  return getraenkKategorieAnzeige(row.kategorie, t);
}

// Gebindeeinheit wenn vorhanden, sonst die Einheit -- fuer die Einkaufsliste.
function getRowPurchaseUnit(row) {
  if (row.isCustomDrink && Array.isArray(row.einheiten) && row.einheitIdx !== undefined) {
    const einheit = row.einheiten[row.einheitIdx];
    if (einheit) return einheit.gebindeinheit || einheit.einheit || '';
  }
  return row.gebinde || '';
}

// Loest die Pluralform einer (als Singular gespeicherten) Gebinde-/Getraenkeeinheit auf,
// indem die Einheit anhand ihres Singulars in den Gebinde-/Getraenkeeinheiten-Listen
// gesucht wird. Ohne Treffer (z.B. Freitext-Einheit) wird die Einheit unveraendert
// zurueckgegeben.
function getPluralUnit(unitSingular, packageUnits, drinkUnits) {
  if (!unitSingular) return unitSingular;
  const match = [...packageUnits, ...drinkUnits].find((u) => u.singular === unitSingular);
  return match ? match.plural : unitSingular;
}

// Waehlt Singular oder Plural einer Einheit passend zur Menge: nur bei Menge = 1
// wird der Singular verwendet, bei allen anderen Mengen (0,5, 1/4, 1 1/4, 2, ...) der Plural.
function getUnitForQuantity(unitSingular, quantity, packageUnits, drinkUnits) {
  if (!unitSingular) return unitSingular;
  const EPSILON = 1e-9;
  if (Number.isFinite(quantity) && Math.abs(quantity - 1) < EPSILON) return unitSingular;
  return getPluralUnit(unitSingular, packageUnits, drinkUnits);
}

// Einzel-Einheit (z.B. Flasche) fuer den Verbrauch -- im Unterschied zur
// Gebindeeinheit (z.B. Kasten) beim Einkauf.
function getRowConsumptionUnit(row) {
  if (row.isCustomDrink && Array.isArray(row.einheiten) && row.einheitIdx !== undefined) {
    const einheit = row.einheiten[row.einheitIdx];
    if (einheit) return einheit.einheit || einheit.gebindeinheit || '';
  }
  return row.gebinde || '';
}

function getRowUnitSubtitle(row, sprache, unitLabelOverride) {
  if (row.isCustomDrink && Array.isArray(row.einheiten) && row.einheitIdx !== undefined) {
    const einheit = row.einheiten[row.einheitIdx];
    if (einheit) {
      const sizeLabel = getEinheitSizeLabel(einheit.einheitsgroesse, sprache);
      const unitLabel = unitLabelOverride !== undefined ? unitLabelOverride : (einheit.gebindeinheit || einheit.einheit);
      return unitLabel ? `${sizeLabel} · ${unitLabel}` : sizeLabel;
    }
  }
  if (row.gebindeGroesseLiter) {
    const sizeLabel = getEinheitSizeLabel(row.gebindeGroesseLiter, sprache);
    return row.gebinde ? `${sizeLabel} · ${row.gebinde}` : sizeLabel;
  }
  return null;
}

function groupKategorienByDrink(kategorien, recipes, t) {
  const groups = [];
  const groupsByKey = new Map();
  kategorien.forEach((row) => {
    const key = row.drinkId || row.kategorie;
    let group = groupsByKey.get(key);
    if (!group) {
      group = { key, drinkName: getRowDrinkName(row, recipes, t), rows: [] };
      groupsByKey.set(key, group);
      groups.push(group);
    }
    group.rows.push(row);
  });
  return groups;
}

// Baut die Kaskaden-Einheiten (eigene Groesse + optionale Gebindegroesse) fuer eine Getraenke-Gruppe.
function getGroupCascadeUnits(group) {
  return group.rows.map((row) => {
    if (row.isCustomDrink && Array.isArray(row.einheiten) && row.einheitIdx !== undefined) {
      const einheit = row.einheiten[row.einheitIdx] || {};
      const einheitsgroesseLiter = Number(einheit.einheitsgroesse);
      const stueckProGebinde = Number(einheit.einheitenProGebinde);
      const gebindeGroesseLiter =
        Number.isFinite(einheitsgroesseLiter) && Number.isFinite(stueckProGebinde) && stueckProGebinde > 0
          ? einheitsgroesseLiter * stueckProGebinde
          : null;
      return { key: row.kategorie, einheitsgroesseLiter, gebindeGroesseLiter };
    }
    return { key: row.kategorie, einheitsgroesseLiter: Number(row.gebindeGroesseLiter), gebindeGroesseLiter: null };
  });
}

// Baut eine Lookup-Map (kategorie -> Kaskaden-Einheit) ueber alle Getraenke-Gruppen,
// damit Einheitsgroesse/Gebindegroesse pro Zeile ohne wiederholte Gruppen-Iteration
// nachgeschlagen werden koennen.
function buildCascadeUnitsByKey(drinkGroups) {
  const map = {};
  drinkGroups.forEach((group) => {
    getGroupCascadeUnits(group).forEach((unit) => {
      map[unit.key] = unit;
    });
  });
  return map;
}

// Gesamtzahl der eingekauften Einzel-Einheiten (z.B. Flaschen) einer Zeile --
// Grundlage fuer die Umrechnung zwischen "Übrig" und "Getrunken". Bei Gebinden
// (z.B. Kasten) wird die in Gebinden eingegebene "Eingekauft"-Menge auf
// Einzel-Einheiten hochgerechnet, ohne Gebinde ist "Eingekauft" bereits die
// Einzel-Einheit selbst.
function getRowTotalEinheiten(unit, eingekauftValue) {
  const eingekauft = parseFractionQuantity(eingekauftValue);
  if (!Number.isFinite(eingekauft)) return null;
  const hatGebinde = Number.isFinite(unit?.einheitsgroesseLiter) && unit.einheitsgroesseLiter > 0
    && Number.isFinite(unit?.gebindeGroesseLiter) && unit.gebindeGroesseLiter > 0;
  return hatGebinde ? eingekauft * (unit.gebindeGroesseLiter / unit.einheitsgroesseLiter) : eingekauft;
}

// Ab einer Einheitsgroesse von 2l (z.B. 2l-/5l-Kanister) sind "Übrig"/"Getrunken"
// auch als Dezimalzahl mit einer Nachkommastelle erfassbar, darunter (Flaschen,
// Dosen, ...) nur als ganze Einheiten.
function isDecimalConsumptionAllowed(unit) {
  return Number.isFinite(unit?.einheitsgroesseLiter) && unit.einheitsgroesseLiter >= 2;
}

function roundConsumptionValue(value, unit) {
  const rounded = isDecimalConsumptionAllowed(unit) ? Math.round(value * 10) / 10 : Math.round(value);
  return Math.max(0, rounded);
}

// Ermittelt den kalkulierten Liter-Bedarf einer Getraenke-Gruppe (identisch fuer alle Zeilen der Gruppe).
function getGroupBedarfLiter(group) {
  const row = group.rows[0];
  const liter = Number(row?.literMitPuffer ?? row?.literOhnePuffer);
  return Number.isFinite(liter) ? liter : 0;
}

// Berechnet die kaskadierende Vorbefuellung fuer alle Getraenke-Gruppen.
// t: Texte aus getraenke.js in der geltenden Sprache.
function getCascadePrefill(drinkGroups, t) {
  const prefillMap = {};
  const warnings = [];
  drinkGroups.forEach((group) => {
    const units = getGroupCascadeUnits(group);
    const bedarfLiter = getGroupBedarfLiter(group);
    const { values: cascadeValues } = calculateCascadingEinkauf(units, bedarfLiter);
    Object.assign(prefillMap, cascadeValues);
    // Einheiten ohne gueltige Groesse bleiben leer (null, siehe calculateCascadingEinkauf). Der Hinweis
    // entsteht hier statt aus dessen deutschen warnings, damit er in der geltenden Sprache erscheint
    // und die Einheit statt des internen Schluessels nennt.
    group.rows.forEach((row, idx) => {
      if (cascadeValues[row.kategorie] !== null) return;
      const einheit = getRowConsumptionUnit(row) || t('einheitNummer', { nummer: idx + 1 });
      warnings.push(t('warnungOhneGroesse', { getraenk: group.drinkName, einheit }));
    });
  });
  return { prefillMap, warnings };
}

// Rechnet die "Eingekauft"-Mengen einer Getraenke-Gruppe ueber alle Einheiten
// (Fass, Kasten, Flasche, ...) in Liter um und summiert sie, damit eine
// Unterdeckung nicht pro Einheit isoliert, sondern fuer das ganze Getraenk
// geprueft werden kann (Fass ok + Flasche ok kann in Summe trotzdem zu wenig sein).
function getGroupEingekauftLiter(group, values) {
  const units = getGroupCascadeUnits(group);
  let totalLiter = 0;
  let anyFilled = false;
  units.forEach((unit) => {
    const qty = parseFractionQuantity(values[unit.key]?.eingekauft);
    if (!Number.isFinite(qty) || qty <= 0) return;
    anyFilled = true;
    const perUnitLiter = Number.isFinite(unit.gebindeGroesseLiter) && unit.gebindeGroesseLiter > 0
      ? unit.gebindeGroesseLiter
      : unit.einheitsgroesseLiter;
    if (Number.isFinite(perUnitLiter) && perUnitLiter > 0) {
      totalLiter += qty * perUnitLiter;
    }
  });
  return { totalLiter, anyFilled };
}

// Zeilen-Status einer Getraenke-Gruppe (nur visuell, wird nirgends gespeichert):
// 'offen' (nichts befuellt), 'unentschieden' (befuellt, aber ungesperrt),
// 'unterdeckung'/'ausreichend' (gesperrt, Vergleich Summe vs. Kalkuliert) oder
// 'neutral' (gesperrt, aber kein kalkulierter Bedarf vorhanden -- kein Vergleich moeglich).
function getGroupRowStatus(group, values, einkaufLocked) {
  const { totalLiter, anyFilled } = getGroupEingekauftLiter(group, values);
  if (!anyFilled) return 'offen';
  if (!einkaufLocked) return 'unentschieden';
  const bedarfLiter = getGroupBedarfLiter(group);
  if (!(bedarfLiter > 0)) return 'neutral';
  return totalLiter < bedarfLiter ? 'unterdeckung' : 'ausreichend';
}

// Liegt das Eventdatum in der Vergangenheit (fuer den "Verbrauch fehlt"-Hinweis)?
function isEventPast(dateStr) {
  if (!dateStr) return false;
  const todayStr = new Date().toISOString().slice(0, 10);
  return dateStr < todayStr;
}

function formatLiterShort(value, sprache = STANDARD_SPRACHE) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '';
  return formatiereZahl(num, sprache, { minimumFractionDigits: 1, maximumFractionDigits: 2 });
}

// Kompakte Zusammenfassung der eingetragenen "Eingekauft"-Mengen fuer den Einkauf-Button, z.B. "1× Fass, 1× Flasche".
function getGroupEinkaufSummary(group, values) {
  const parts = [];
  group.rows.forEach((row) => {
    const qty = (values[row.kategorie]?.eingekauft || '').trim();
    if (!qty || !parseFractionQuantity(qty)) return;
    const unit = getRowPurchaseUnit(row);
    parts.push(unit ? `${qty}× ${unit}` : qty);
  });
  return parts.join(', ');
}

// Berechnet den tatsaechlichen Verbrauch einer Getraenke-Gruppe in Litern als
// Einkauf minus Uebrig -- analog zur Backend-Berechnung in submitConsumption
// (gebindeZuLiter), damit die Anzeige immer der spaeter gespeicherten Menge entspricht.
function getGroupVerbrauchLiter(group, values) {
  const units = getGroupCascadeUnits(group);
  let totalLiter = 0;
  units.forEach((unit) => {
    const eingekauft = parseFractionQuantity(values[unit.key]?.eingekauft) || 0;
    const uebrigEinheiten = Number(values[unit.key]?.uebrig) || 0;
    const hatGebinde = Number.isFinite(unit.einheitsgroesseLiter) && unit.einheitsgroesseLiter > 0
      && Number.isFinite(unit.gebindeGroesseLiter) && unit.gebindeGroesseLiter > 0;
    const uebrigGebinde = hatGebinde
      ? (uebrigEinheiten * unit.einheitsgroesseLiter) / unit.gebindeGroesseLiter
      : uebrigEinheiten;
    const verbrauchtGebinde = Math.max(eingekauft - uebrigGebinde, 0);
    const perUnitLiter = Number.isFinite(unit.gebindeGroesseLiter) && unit.gebindeGroesseLiter > 0
      ? unit.gebindeGroesseLiter
      : unit.einheitsgroesseLiter;
    if (Number.isFinite(perUnitLiter) && perUnitLiter > 0) {
      totalLiter += verbrauchtGebinde * perUnitLiter;
    }
  });
  return totalLiter;
}

// Zusammenfassung fuer den Verbrauch-Button: zeigt immer den berechneten
// Verbrauch (Einkauf minus Uebrig) der Gruppe in Litern.
function getGroupVerbrauchSummary(group, values, sprache) {
  const verbrauchLiter = getGroupVerbrauchLiter(group, values);
  return verbrauchLiter > 0 ? `${formatLiterShort(verbrauchLiter, sprache)} l` : '–';
}

// Ermittelt den Sperr-Zustand einer Getraenke-Gruppe aus den getrennten
// Einkauf-/Verbrauch-Flags fuer das Lock-Icon neben der Produktueberschrift.
// "Verbrauch gesperrt" ohne "Einkauf gesperrt" ist im normalen Ablauf nicht vorgesehen
// und wird wie "voll gesperrt" behandelt.
function getLockIconState(einkaufGesperrt, verbrauchGesperrt) {
  if (verbrauchGesperrt) return 'fullyLocked';
  if (einkaufGesperrt) return 'purchaseLocked';
  return 'open';
}

// titel: Schluessel in getraenke.js
const LOCK_ICON_CONFIG = {
  open: { titel: 'statusOffen', color: '#999', filled: false, Icon: UnlockIcon },
  purchaseLocked: { titel: 'statusEinkaufGesperrt', color: '#c9a227', filled: false, Icon: LockIcon },
  fullyLocked: { titel: 'statusAllesGesperrt', color: '#2F5D50', filled: true, Icon: LockIcon },
};

// Zeigt den Sperr-Zustand einer Getraenke-Gruppe rein ueber das Lock-Icon an
// (keine Toggle-Funktion, nur Anzeige -- die eigentlichen Sperren-Buttons sitzen
// im aufgeklappten Detailbereich). Der Zustand wird ausschliesslich ueber
// outline/filled vermittelt, kein Text-Badge.
function LockStateIcon({ state }) {
  const t = useTexte(getraenkeTexte);
  const { titel, color, filled, Icon } = LOCK_ICON_CONFIG[state];
  const title = t(titel);
  return (
    <span className={`events-lock-state-icon events-lock-state-${state}`} title={title} aria-label={title}>
      <Icon size={16} color={color} filled={filled} />
    </span>
  );
}

function ConsumptionForm({ event, recipes, onDone, onCancel, currentUser, ownerId }) {
  const eventName = useEventName();
  const effectiveOwnerId = ownerId || currentUser?.id;
  // Texte von Einkauf und Verbrauch (Mehrsprachigkeit PR 6k); Getraenke- und Gebindeeinheiten
  // bleiben deutsch gespeichert und angezeigt (Phase B)
  const t = useTexte(getraenkeTexte);
  const tRezept = useTexte(rezeptansichtTexte);
  const tAllgemein = useTexte(allgemeinTexte);
  const { sprache } = useSprache();
  const zeigeTitel = useRezeptTitel();
  const kategorien = (event.berechnung?.ergebnis || []).filter((row) => (row.isCustomDrink || row.isPredefinedDrink) && row.gebindeGroesseLiter);
  const drinkGroups = groupKategorienByDrink(kategorien, recipes, t);
  const { prefillMap, warnings: prefillWarnings } = getCascadePrefill(drinkGroups, t);
  const [values, setValues] = useState(() => {
    const cascadeUnitsByKey = buildCascadeUnitsByKey(drinkGroups);
    const initial = {};
    kategorien.forEach((row) => {
      const lockedEinkauf = event.einkaufGesperrt?.[row.kategorie];
      const lockedVerbrauch = event.verbrauchGesperrt?.[row.kategorie];
      let eingekauft;
      if (lockedEinkauf !== undefined) {
        eingekauft = lockedEinkauf;
      } else {
        const prefillValue = prefillMap[row.kategorie];
        eingekauft = prefillValue !== undefined && prefillValue !== null ? formatQuantityFraction(prefillValue) : '';
      }
      const uebrig = lockedVerbrauch !== undefined ? lockedVerbrauch : '';
      const unit = cascadeUnitsByKey[row.kategorie];
      const totalEinheiten = getRowTotalEinheiten(unit, eingekauft);
      const uebrigNum = Number(uebrig);
      const getrunken = uebrig !== '' && Number.isFinite(totalEinheiten) && Number.isFinite(uebrigNum)
        ? String(roundConsumptionValue(totalEinheiten - uebrigNum, unit))
        : '';
      initial[row.kategorie] = { eingekauft, uebrig, getrunken };
    });
    return initial;
  });
  const einkaufLock = useGroupLock({
    initialLocked: event.einkaufGesperrt,
    currentUser,
    ownerId: effectiveOwnerId,
    eventId: event.id,
    lockFn: lockEinkaufMengen,
    unlockFn: unlockEinkaufMengen,
  });
  const verbrauchLock = useGroupLock({
    initialLocked: event.verbrauchGesperrt,
    currentUser,
    ownerId: effectiveOwnerId,
    eventId: event.id,
    lockFn: lockVerbrauchMengen,
    unlockFn: unlockVerbrauchMengen,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [conversionTable, setConversionTable] = useState([]);
  const [packageUnits, setPackageUnits] = useState([]);
  const [drinkUnits, setDrinkUnits] = useState([]);
  const [bringButtonIcon, setBringButtonIcon] = useState(() => defaultButtonIcon('bringButton', getDarkModePreference()));
  const [shoppingListIcon, setShoppingListIcon] = useState(() => defaultButtonIcon('shoppingList', getDarkModePreference()));
  const [buttonIcons, setButtonIcons] = useState(DEFAULT_BUTTON_ICONS);
  const [isDarkMode, setIsDarkMode] = useState(getDarkModePreference());
  const [fabPressed, setFabPressed] = useState(false);
  const [cancelPressed, setCancelPressed] = useState(false);
  const [showShoppingListModal, setShowShoppingListModal] = useState(false);
  const [showPortionSelector, setShowPortionSelector] = useState(false);
  // Wie die Einkaufsliste: Seite dahinter gesperrt, Overlay blendet ein und aus
  useModalScrollLock(showPortionSelector);
  const [portionSelectorClosing, closePortionSelector] = useFadeOutClose(() => setShowPortionSelector(false));
  const [linkedPortionCounts, setLinkedPortionCounts] = useState({});
  const [expandedSection, setExpandedSection] = useState({});
  const missingSavedRef = useRef(false);
  const autoSubmitTriggeredRef = useRef(false);
  const formRef = useRef(null);
  const {
    activeId: portionMinusLongPressActiveId,
    triggeredRef: portionMinusLongPressTriggeredRef,
    start: handlePortionMinusPressStart,
    end: handlePortionMinusPressEnd,
  } = useLongPress();

  useEffect(() => {
    const loadShoppingListSettings = async () => {
      const [icons, lists] = await Promise.all([getButtonIcons(), getCustomLists()]);
      setConversionTable(lists.conversionTable || []);
      setPackageUnits(lists.packageUnits || []);
      setDrinkUnits(lists.drinkUnits || []);
      setBringButtonIcon(getEffectiveIcon(icons, 'bringButton', getDarkModePreference()) || defaultButtonIcon('bringButton', getDarkModePreference()));
      setShoppingListIcon(getEffectiveIcon(icons, 'shoppingList', getDarkModePreference()) || defaultButtonIcon('shoppingList', getDarkModePreference()));
      setButtonIcons(icons);
      setIsDarkMode(getDarkModePreference());
    };
    loadShoppingListSettings();
  }, []);

  // Getraenke-Gruppen aufteilen: mit Rezeptlink (linkedRecipes) vs. ohne (nonRecipeGroups).
  const linkedRecipes = [];
  const linkedRecipeEingekauft = {};
  const nonRecipeGroups = [];
  {
    const seenIds = new Set();
    drinkGroups.forEach((group) => {
      const display = resolveDrinkDisplay(group.rows[0]?.drinkLabel, recipes);
      if (display.isRecipe && display.recipe) {
        if (!seenIds.has(display.recipe.id)) {
          seenIds.add(display.recipe.id);
          linkedRecipes.push(display.recipe);
          const eingekauft = parseFractionQuantity(values[group.rows[0]?.kategorie]?.eingekauft);
          if (Number.isFinite(eingekauft) && eingekauft > 0) {
            linkedRecipeEingekauft[display.recipe.id] = Math.round(eingekauft);
          }
        }
      } else {
        nonRecipeGroups.push(group);
      }
    });
  }

  // Getraenke ohne Rezeptlink: in Gebindeeinheit (falls vorhanden, sonst Einheit) uebernehmen.
  // Bring! trennt einen uebergebenen Zutaten-Text am ersten Komma: alles davor wird
  // zum Kachel-Titel, alles danach zum Feld Menge/Beschreibung. Damit der Getraenke-Name
  // immer vollstaendig im Titel landet und Menge+Einheit immer im Beschreibungsfeld,
  // wird hier explizit "Name, Menge Einheit" gebaut. Ein Komma im Namen selbst (z.B.
  // Alkoholgehalt "0,0%") wuerde diesen Split verfaelschen und wird deshalb ersetzt.
  const getOtherDrinkItems = () => {
    const items = [];
    nonRecipeGroups.forEach((group) => {
      const safeDrinkName = group.drinkName.replace(/,/g, '.');
      group.rows.forEach((row) => {
        const quantityText = (values[row.kategorie]?.eingekauft || '').trim();
        const parsedQuantity = parseFractionQuantity(quantityText);
        if (!quantityText || !parsedQuantity) return;
        const unitSingular = getRowPurchaseUnit(row);
        const unit = getUnitForQuantity(unitSingular, parsedQuantity, packageUnits, drinkUnits);
        const quantity = unit ? `${quantityText} ${unit}` : quantityText;
        items.push(`${safeDrinkName}, ${quantity}`);
      });
    });
    return items;
  };

  const getShoppingListIngredients = () => {
    const zutaten = linkedRecipes.flatMap((linkedRecipe) => {
      const portionen = linkedRecipe.portionen || 4;
      const targetPortions = linkedPortionCounts[linkedRecipe.id] ?? portionen;
      if (targetPortions === 0) return [];
      return sammleZutaten(linkedRecipe, {
        faktor: targetPortions / portionen,
        nurEingerechnete: true, // nur auf der Getränk-bearbeiten-Karte aktivierte Zutaten
      });
    });
    const { zeilen, missing } = rechneZeilen(zutaten, conversionTable);
    if (missing.length > 0 && !missingSavedRef.current) {
      missingSavedRef.current = true;
      addMissingConversionEntries(missing, conversionTable).catch(console.error);
    }
    return [...zeilen, ...getOtherDrinkItems().map(zeileOhneID)];
  };

  const einkaufPerson = currentUser?.isGuest ? null : currentUser?.id;
  const einkaufListeId = `event_${event.id}`;
  const holeGemerktePortionen = useGemerktePortionen({ uid: einkaufPerson, listeId: einkaufListeId });
  const allePortionen = (counts) => Object.fromEntries(
    linkedRecipes.map((linkedRecipe) => [linkedRecipe.id, counts[linkedRecipe.id] ?? (linkedRecipe.portionen || 4)])
  );

  const handleShoppingListClick = () => {
    if (linkedRecipes.length > 0) {
      holeGemerktePortionen(allePortionen(linkedRecipeEingekauft), null, (gemerkt) => {
        setLinkedPortionCounts(gemerkt || { ...linkedRecipeEingekauft });
        setShowPortionSelector(true);
      });
    } else {
      missingSavedRef.current = false;
      setShowShoppingListModal(true);
    }
  };

  const toggleSection = (groupKey, section) => {
    setExpandedSection((prev) => ({
      ...prev,
      [groupKey]: prev[groupKey] === section ? null : section,
    }));
  };

  const updateValue = (kategorie, field, value) => {
    setValues((prev) => ({
      ...prev,
      [kategorie]: { ...prev[kategorie], [field]: value },
    }));
  };

  // "Übrig" und "Getrunken" sind zwei Eingabewege fuer denselben Sachverhalt --
  // wird eines der beiden Felder bearbeitet, wird das jeweils andere anhand der
  // eingekauften Gesamtmenge (in Einzel-Einheiten) automatisch nachgefuehrt.
  // Ist die eingekaufte Menge nicht bekannt, bleibt das jeweils andere Feld
  // unveraendert.
  const updateUebrig = (kategorie, unit, rawValue) => {
    setValues((prev) => {
      if (rawValue === '') {
        return { ...prev, [kategorie]: { ...prev[kategorie], uebrig: '', getrunken: '' } };
      }
      const totalEinheiten = getRowTotalEinheiten(unit, prev[kategorie]?.eingekauft);
      const parsed = Number(rawValue);
      const getrunken = Number.isFinite(totalEinheiten) && Number.isFinite(parsed)
        ? String(roundConsumptionValue(totalEinheiten - parsed, unit))
        : (prev[kategorie]?.getrunken ?? '');
      return { ...prev, [kategorie]: { ...prev[kategorie], uebrig: rawValue, getrunken } };
    });
  };

  const updateGetrunken = (kategorie, unit, rawValue) => {
    setValues((prev) => {
      if (rawValue === '') {
        return { ...prev, [kategorie]: { ...prev[kategorie], uebrig: '', getrunken: '' } };
      }
      const totalEinheiten = getRowTotalEinheiten(unit, prev[kategorie]?.eingekauft);
      const parsed = Number(rawValue);
      const uebrig = Number.isFinite(totalEinheiten) && Number.isFinite(parsed)
        ? String(roundConsumptionValue(totalEinheiten - parsed, unit))
        : (prev[kategorie]?.uebrig ?? '');
      return { ...prev, [kategorie]: { ...prev[kategorie], getrunken: rawValue, uebrig } };
    });
  };

  const allGroupsLockedIn = (lockedSet) =>
    drinkGroups.length > 0 && drinkGroups.every((group) => group.rows.every((row) => lockedSet.has(row.kategorie)));

  const handleToggleEinkaufLock = (group) => {
    const nextLocked = einkaufLock.toggleGroupLock(group, (keys) => {
      const werteByKategorie = {};
      keys.forEach((kategorie) => {
        werteByKategorie[kategorie] = values[kategorie]?.eingekauft || '';
      });
      return werteByKategorie;
    });
    if (!effectiveOwnerId) return;
    const allLocked = allGroupsLockedIn(nextLocked);
    if (allLocked && event.status === 'berechnet') {
      setEventStatus(effectiveOwnerId, event.id, 'eingekauft').catch((err) => {
        console.error('Error setting event status to eingekauft:', err);
      });
    } else if (!allLocked && event.status === 'eingekauft') {
      setEventStatus(effectiveOwnerId, event.id, 'berechnet').catch((err) => {
        console.error('Error resetting event status to berechnet:', err);
      });
    }
  };

  // "Übrig" wird vom Nutzer in Einheiten (z.B. Flaschen) erfasst, aber
  // gegenueber dem Backend weiterhin als Bruchteil der Gebindeeinheit
  // (z.B. Kasten) angegeben -- passend zu "Eingekauft" und zur bestehenden
  // Verbrauchsberechnung. Rueckumrechnung ueber dasselbe Groessenverhaeltnis
  // wie bei der Einkaufs-Kaskade.
  const buildGebindePayload = () => {
    const cascadeUnitsByKey = buildCascadeUnitsByKey(drinkGroups);
    const gebinde = {};
    Object.entries(values).forEach(([kategorie, { eingekauft, uebrig }]) => {
      const uebrigEinheiten = Number(uebrig) || 0;
      const unit = cascadeUnitsByKey[kategorie];
      const hatGebinde = unit
        && Number.isFinite(unit.einheitsgroesseLiter) && unit.einheitsgroesseLiter > 0
        && Number.isFinite(unit.gebindeGroesseLiter) && unit.gebindeGroesseLiter > 0;
      const uebrigGebinde = hatGebinde
        ? (uebrigEinheiten * unit.einheitsgroesseLiter) / unit.gebindeGroesseLiter
        : uebrigEinheiten;
      gebinde[kategorie] = {
        eingekauft: parseFractionQuantity(eingekauft) || 0,
        uebrig: uebrigGebinde,
      };
    });
    return gebinde;
  };

  const runSubmitConsumption = async (verbrauchGesperrtKategorien) => {
    setSaving(true);
    setError('');
    try {
      const gesperrt = verbrauchGesperrtKategorien || verbrauchLock.lockedKategorien;
      // Admin recording consumption for another user's event: pass their
      // ownerId through so the Cloud Function writes to the right event.
      if (effectiveOwnerId && effectiveOwnerId !== currentUser?.id) {
        await submitConsumption(event.id, buildGebindePayload(), Array.from(gesperrt), effectiveOwnerId);
      } else {
        await submitConsumption(event.id, buildGebindePayload(), Array.from(gesperrt));
      }
      onDone(event.id);
    } catch (err) {
      console.error('Error submitting consumption:', err);
      setError(t('fehlerVerbrauch'));
      autoSubmitTriggeredRef.current = false;
    } finally {
      setSaving(false);
    }
  };

  const handleToggleVerbrauchLock = (group) => {
    const wasVerbrauchLocked = verbrauchLock.isGroupLocked(group);
    const nextLocked = verbrauchLock.toggleGroupLock(group, (keys) => {
      const werteByKategorie = {};
      keys.forEach((kategorie) => {
        werteByKategorie[kategorie] = values[kategorie]?.uebrig ?? '';
      });
      return werteByKategorie;
    });
    // Wird "Übrig" gesperrt, soll automatisch auch die zugehoerige
    // "Eingekauft"-Menge mitgesperrt werden (nicht umgekehrt beim Entsperren).
    if (!wasVerbrauchLocked && !einkaufLock.isGroupLocked(group)) {
      handleToggleEinkaufLock(group);
    }
    const allLocked = allGroupsLockedIn(nextLocked);
    if (allLocked && event.status !== 'verbrauchErfasst' && !autoSubmitTriggeredRef.current) {
      autoSubmitTriggeredRef.current = true;
      runSubmitConsumption(nextLocked);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    runSubmitConsumption();
  };

  const cascadeUnitsByKey = buildCascadeUnitsByKey(drinkGroups);

  return (
    <div className="events-page-container">
      <div className="events-page-header">
        <h2>{t('einkaufVerbrauch')}</h2>
      </div>
      {prefillWarnings.length > 0 && (
        <div className="events-warnings">
          {prefillWarnings.map((warning, idx) => (
            <p key={idx} className="events-warning-text">{warning}</p>
          ))}
        </div>
      )}
      <form className="events-form" ref={formRef} onSubmit={handleSubmit}>
        {drinkGroups.map((group) => {
          const einkaufGroupLocked = einkaufLock.isGroupLocked(group);
          const verbrauchGroupLocked = verbrauchLock.isGroupLocked(group);
          const rowStatus = event.status === 'geplant'
            ? null
            : getGroupRowStatus(group, values, einkaufGroupLocked);
          const { totalLiter } = getGroupEingekauftLiter(group, values);
          const bedarfLiter = getGroupBedarfLiter(group);
          const verbrauchFehlt = isEventPast(event.date) && !verbrauchGroupLocked;
          const lockState = getLockIconState(einkaufGroupLocked, verbrauchGroupLocked);
          const einkaufSummary = getGroupEinkaufSummary(group, values);
          const verbrauchSummary = getGroupVerbrauchSummary(group, values, sprache);
          const activeSection = expandedSection[group.key] || null;
          return (
            <div className="events-consumption-group" key={group.key}>
              <div className="events-consumption-card-header">
                <div className="events-consumption-title-group">
                  <h3 className="events-consumption-drink-name">{group.drinkName}</h3>
                  <LockStateIcon state={lockState} />
                  {verbrauchFehlt && (
                    <span className="events-consumption-missing-usage" title={t('verbrauchFehlt')} aria-label={t('verbrauchFehlt')}>
                      <WarningIcon size={16} color="#c9a227" />
                    </span>
                  )}
                </div>
              </div>
              {rowStatus === 'unterdeckung' && !verbrauchGroupLocked && (
                <p className="events-warning-text events-consumption-underdeckung-warning">
                  {t('unterdeckung', { eingekauft: formatLiterShort(totalLiter, sprache), kalkuliert: formatLiterShort(bedarfLiter, sprache) })}
                </p>
              )}

              <div className="events-consumption-button-grid">
                <button
                  type="button"
                  className={`events-consumption-toggle-btn${einkaufGroupLocked ? ' is-locked' : ''}${activeSection === 'einkauf' ? ' is-expanded' : ''}`}
                  onClick={() => toggleSection(group.key, 'einkauf')}
                  aria-expanded={activeSection === 'einkauf'}
                  aria-label={t('einkaufBearbeiten')}
                  title={t('einkaufBearbeiten')}
                >
                  <ShoppingCartIcon size={16} />
                  <span className="events-consumption-toggle-text">
                    <span className="events-consumption-toggle-label">{t('einkauf')}</span>
                    <span className="events-consumption-toggle-value">{einkaufSummary || '–'}</span>
                  </span>
                  <ChevronRightIcon size={14} />
                </button>
                <button
                  type="button"
                  className={`events-consumption-toggle-btn${verbrauchGroupLocked ? ' is-locked' : ''}${activeSection === 'verbrauch' ? ' is-expanded' : ''}`}
                  onClick={() => toggleSection(group.key, 'verbrauch')}
                  aria-expanded={activeSection === 'verbrauch'}
                  aria-label={t('verbrauchBearbeiten')}
                  title={t('verbrauchBearbeiten')}
                >
                  <CupIcon size={16} />
                  <span className="events-consumption-toggle-text">
                    <span className="events-consumption-toggle-label">{t('verbrauch')}</span>
                    <span className="events-consumption-toggle-value">{verbrauchSummary}</span>
                  </span>
                  <ChevronRightIcon size={14} />
                </button>
              </div>

              {activeSection === 'einkauf' && (
                <div className="events-consumption-detail">
                  {group.rows.map((row, idx) => {
                    const inputId = `${row.kategorie}-eingekauft`;
                    return (
                      <div className="events-form-row" key={row.kategorie}>
                        {getRowUnitSubtitle(row, sprache) && (
                          <span className="events-consumption-unit-subtitle">{getRowUnitSubtitle(row, sprache)}</span>
                        )}
                        <div className="events-form-field">
                          <span className="events-form-field-label-row">
                            <label htmlFor={inputId}>{t('eingekauft')}</label>
                            {idx === 0 && (
                              <LockToggleButton
                                locked={einkaufGroupLocked}
                                onToggle={() => handleToggleEinkaufLock(group)}
                                lockedLabel={t('eingekauftEntsperren')}
                                unlockedLabel={t('eingekauftSperren')}
                                lockedTitle={t('eingekauftEntsperrenTitel')}
                                unlockedTitle={t('eingekauftSperrenTitel')}
                              />
                            )}
                          </span>
                          <input
                            id={inputId}
                            type="text"
                            inputMode="text"
                            placeholder={t('mengeBeispiel')}
                            title={t('mengeBruch')}
                            value={values[row.kategorie].eingekauft}
                            onChange={(e) => updateValue(row.kategorie, 'eingekauft', e.target.value)}
                            disabled={einkaufGroupLocked}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {activeSection === 'verbrauch' && (
                <div className="events-consumption-detail">
                  {group.rows.map((row, idx) => {
                    const inputId = `${row.kategorie}-uebrig`;
                    const getrunkenInputId = `${row.kategorie}-getrunken`;
                    const consumptionUnit = getRowConsumptionUnit(row);
                    const uebrigLabel = consumptionUnit ? t('uebrigEinheit', { einheit: consumptionUnit }) : t('uebrig');
                    const getrunkenLabel = consumptionUnit ? t('getrunkenEinheit', { einheit: consumptionUnit }) : t('getrunken');
                    const unit = cascadeUnitsByKey[row.kategorie];
                    const stepAttr = isDecimalConsumptionAllowed(unit) ? '0.1' : '1';
                    const totalEinheiten = getRowTotalEinheiten(unit, values[row.kategorie].eingekauft);
                    const getrunkenDisabled = verbrauchGroupLocked || !Number.isFinite(totalEinheiten);
                    return (
                      <div className="events-form-row" key={row.kategorie}>
                        {getRowUnitSubtitle(row, sprache, consumptionUnit) && (
                          <span className="events-consumption-unit-subtitle">{getRowUnitSubtitle(row, sprache, consumptionUnit)}</span>
                        )}
                        <div className="events-form-field">
                          <span className="events-form-field-label-row">
                            <label htmlFor={inputId}>{uebrigLabel}</label>
                            {idx === 0 && (
                              <LockToggleButton
                                locked={verbrauchGroupLocked}
                                onToggle={() => handleToggleVerbrauchLock(group)}
                                lockedLabel={t('verbrauchtEntsperren')}
                                unlockedLabel={t('verbrauchtSperren')}
                                lockedTitle={t('verbrauchtEntsperrenTitel')}
                                unlockedTitle={t('verbrauchtSperrenTitel')}
                                disabled={saving}
                              />
                            )}
                          </span>
                          <input
                            id={inputId}
                            type="number"
                            min="0"
                            step={stepAttr}
                            value={values[row.kategorie].uebrig}
                            onChange={(e) => updateUebrig(row.kategorie, unit, e.target.value)}
                            disabled={verbrauchGroupLocked}
                          />
                        </div>
                        <div className="events-form-field">
                          <span className="events-form-field-label-row">
                            <label htmlFor={getrunkenInputId}>{getrunkenLabel}</label>
                          </span>
                          <input
                            id={getrunkenInputId}
                            type="number"
                            min="0"
                            step={stepAttr}
                            value={values[row.kategorie].getrunken}
                            onChange={(e) => updateGetrunken(row.kategorie, unit, e.target.value)}
                            disabled={getrunkenDisabled}
                            title={!Number.isFinite(totalEinheiten) ? t('erfordertEingekauft') : undefined}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}

        {error && <p className="events-error-text">{error}</p>}

        <div className="events-form-actions">
          <Button
            className="events-shopping-list-btn"
            onClick={handleShoppingListClick}
            aria-label={tRezept('einkaufslisteErstellen')}
            title={tRezept('einkaufslisteErstellen')}
          >
            {isBase64Image(shoppingListIcon) ? (
              <img src={shoppingListIcon} alt="" className="button-icon-image" draggable="false" />
            ) : (
              <span className="events-shopping-list-btn-icon">{shoppingListIcon}</span>
            )}
          </Button>
        </div>

        <div className="events-form-actions">
          <Button className="events-desktop-only" onClick={onCancel} disabled={saving}>
            {tAllgemein('abbrechen')}
          </Button>
          <Button variant="primary" type="submit" className="events-desktop-only" loading={saving}>
            {saving ? t('speichert') : t('verbrauchSpeichern')}
          </Button>
        </div>
      </form>

      {/* FAB Save Button - mobile only */}
      <button
        type="button"
        className={`events-save-fab-button${fabPressed ? ' pressed' : ''}`}
        onClick={() => { if (formRef.current) formRef.current.requestSubmit(); }}
        onMouseDown={() => setFabPressed(true)}
        onMouseUp={() => setFabPressed(false)}
        onMouseLeave={() => setFabPressed(false)}
        onTouchStart={() => setFabPressed(true)}
        onTouchEnd={() => setFabPressed(false)}
        onTouchCancel={() => setFabPressed(false)}
        disabled={saving}
        aria-label={t('verbrauchSpeichern')}
        title={t('verbrauchSpeichern')}
      >
        {isBase64Image(getEffectiveIcon(buttonIcons, 'saveRecipe', isDarkMode)) ? (
          <img src={getEffectiveIcon(buttonIcons, 'saveRecipe', isDarkMode)} alt={tAllgemein('speichern')} className="button-icon-image" draggable="false" />
        ) : (
          getEffectiveIcon(buttonIcons, 'saveRecipe', isDarkMode)
        )}
      </button>

      {/* Cancel FAB button - mobile only, positioned at bottom-left */}
      <button
        type="button"
        className={`events-cancel-fab-button${cancelPressed ? ' pressed' : ''}`}
        onClick={onCancel}
        onTouchStart={() => setCancelPressed(true)}
        onTouchEnd={() => setCancelPressed(false)}
        onTouchCancel={() => setCancelPressed(false)}
        onMouseDown={() => setCancelPressed(true)}
        onMouseUp={() => setCancelPressed(false)}
        onMouseLeave={() => setCancelPressed(false)}
        title={tAllgemein('abbrechen')}
        aria-label={t('verbrauchAbbrechen')}
      >
        {isBase64Image(getEffectiveIcon(buttonIcons, 'closeButtonDefaultImg', isDarkMode)) ? (
          <img src={getEffectiveIcon(buttonIcons, 'closeButtonDefaultImg', isDarkMode)} alt={tAllgemein('abbrechen')} className="button-icon-image" draggable="false" />
        ) : (
          getEffectiveIcon(buttonIcons, 'closeButtonDefaultImg', isDarkMode)
        )}
      </button>

      {showShoppingListModal && (
        <ShoppingListModal
          items={getShoppingListIngredients()}
          title={eventName(event)}
          onClose={() => setShowShoppingListModal(false)}
          shareId={event.id}
          bringButtonIcon={bringButtonIcon}
          accentTheme="event"
          person={einkaufPerson}
          listeId={einkaufListeId}
          portionen={{ vorgabe: allePortionen(linkedRecipeEingekauft), gewaehlt: allePortionen(linkedPortionCounts) }}
          mitVorrat={false}
        />
      )}
      {showPortionSelector && linkedRecipes.length > 0 && (
        <div className={`portion-selector-overlay events-portion-selector-overlay${portionSelectorClosing ? ' portion-selector-overlay--closing' : ''}`} onClick={closePortionSelector}>
          <div
            className="portion-selector-modal"
            role="dialog"
            aria-modal="true"
            aria-label={tRezept('portionenAuswaehlen')}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="portion-selector-header">
              <h2 className="portion-selector-title">{tRezept('portionenFuerEinkaufsliste')}</h2>
              <button
                className="portion-selector-close"
                onClick={closePortionSelector}
                aria-label={tRezept('portionsauswahlSchliessen')}
              >
                ×
              </button>
            </div>
            <div className="portion-selector-body">
              <div className="portion-selector-section-label">{tRezept('verlinkteRezepte')}</div>
              {linkedRecipes.map(linkedRecipe => {
                const current = linkedPortionCounts[linkedRecipe.id] ?? (linkedRecipe.portionen || 4);
                return (
                  <div key={linkedRecipe.id} className="portion-selector-item">
                    <span className="portion-selector-recipe-name">{zeigeTitel(linkedRecipe)}</span>
                    <div className="portion-selector-controls">
                      <button
                        className={`portion-selector-btn${portionMinusLongPressActiveId === linkedRecipe.id ? ' longpress-active' : ''}`}
                        onClick={() => {
                          if (portionMinusLongPressTriggeredRef.current) {
                            portionMinusLongPressTriggeredRef.current = false;
                            return;
                          }
                          setLinkedPortionCounts(prev => ({
                            ...prev,
                            [linkedRecipe.id]: Math.max(0, current - 1)
                          }));
                        }}
                        onMouseDown={() => handlePortionMinusPressStart(linkedRecipe.id, () => setLinkedPortionCounts(prev => ({ ...prev, [linkedRecipe.id]: 0 })))}
                        onMouseUp={handlePortionMinusPressEnd}
                        onMouseLeave={handlePortionMinusPressEnd}
                        onTouchStart={() => handlePortionMinusPressStart(linkedRecipe.id, () => setLinkedPortionCounts(prev => ({ ...prev, [linkedRecipe.id]: 0 })))}
                        onTouchEnd={handlePortionMinusPressEnd}
                        onTouchCancel={handlePortionMinusPressEnd}
                        aria-label={tRezept('portionenVerringern')}
                        disabled={current === 0}
                      >
                        −
                      </button>
                      <span className="portion-selector-count">{current}</span>
                      <button
                        className="portion-selector-btn"
                        onClick={() => setLinkedPortionCounts(prev => ({
                          ...prev,
                          [linkedRecipe.id]: current + 1
                        }))}
                        aria-label={tRezept('portionenErhoehen')}
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="portion-selector-footer">
              <Button
                variant="primary"
                onClick={() => {
                  setShowPortionSelector(false);
                  missingSavedRef.current = false;
                  setShowShoppingListModal(true);
                }}
              >
                {tRezept('einkaufslisteErstellen')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default ConsumptionForm;
