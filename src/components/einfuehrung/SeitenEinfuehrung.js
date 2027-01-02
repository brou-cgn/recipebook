import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import './SeitenEinfuehrung.css';
import Button from '../Button';
import useDialog from '../../hooks/useDialog';
import { useSprache, useTexte } from '../../contexts/SpracheContext';
import { formatiereZahl } from '../../i18n/format';
import { fuelleText } from '../../i18n/texte';
import einfuehrungTexte from '../../i18n/texte/einfuehrung';
import { verbergeNachbau, zeigeNachbau } from './nachbau';
import sperreSeite, { NUR_GEHALTEN, STUMM } from './sperre';
import { beendeUebung, beginneUebung } from './uebung';
import { beendeUebungslauf, beginneUebungslauf } from './uebungslauf';

// Abstand des Rahmens zur hervorgehobenen Stelle
const RAND = 8;
// So lange bleibt eine erledigte Stelle stehen, bevor es weitergeht: Man sieht noch, was der eigene Handgriff bewirkt hat
const NACHKLANG_MS = 450;
// So lange wartet ein Schritt auf seine Stelle (ein Fenster geht erst auf, eine Liste lädt noch), dann lässt die Einführung ihn aus
const GEDULD_MS = 2500;
// So lange schließt sich eine erledigte Stelle, bevor es weitergeht: die letzten Augenblicke des Nachklangs. Die Einführung dauert
// dadurch nicht länger. Rahmen und Karte gehen schon mit dem Handgriff; wie schnell, und wie die nächste Stelle einblendet, steht in
// SeitenEinfuehrung.css (regeln.md R10)
const AUSBLENDEN_MS = 200;
// So oft sieht die Einführung nach, ob ein Fenster offen ist, das nicht zu ihr gehört
const FENSTER_ALLE_MS = 150;
const KARTE_ABSTAND = 16;
// So dicht darf die Karte an den Rahmen rücken, wenn neben der Stelle wenig Platz ist; sie steht dann am Rand des Bildschirms
const KARTE_KNAPP = 6;
// Abstand des Rings um den Teil der Stelle, der sich bedienen lässt (das Kreuz eines Fensters)
const RING_RAND = 4;
// Mittig genug steht eine Stelle im Feld zwischen den Leisten der App ohne je diesen Anteil oben und unten (regeln.md R13)
const RANDZONE = 0.2;
// Rollt die Seite eine Stelle in die Mitte, erscheint der Schritt erst, wenn sie so lange ruht. Hat sich bis zum Anlauf nichts
// bewegt, rollt nichts; und länger als das Höchstmaß wartet die Einführung auf keine Seite
const RUHE_MS = 120;
const ANLAUF_MS = 200;
const ROLLEN_HOECHSTENS_MS = 1500;
// So weit über einem runden Knopf, der fest über der Seite steht, endet das Feld, in dem eine Stelle zu sehen ist
const KNOPF_ABSTAND = 8;
// Ein Fenster der App macht der Karte nur Platz, wenn darüber mindestens so viel Höhe bleibt (ein Handy im Querformat hat sie nicht)
const FENSTER_MINDESTENS = 256;
// Abstand des Rahmens zur Stelle in einem Bildschirmfoto: Dort ist alles kleiner als auf der Seite
const RAND_IM_BILD = 6;
// Was nur ein Tipp auslöst: Bei einem Schritt zum Wischen oder Halten kommt es nicht an, sonst öffnete ein Tipp auf die Kachel das
// Rezept. Auch das Menü nicht, das manche Browser beim Halten aufklappen
const NUR_TIPP = new Set(['click', 'dblclick', 'auxclick', 'contextmenu', 'keydown']);
// Was einem Klick vorausgeht. Bei einem Tipp, der nur zählt, sieht die Seite auch davon nichts: Ein Knopf, der auf langes Drücken
// hört (components/RunderKnopf.js), löste sonst trotzdem aus. Der Browser behält die Ereignisse und macht den Klick daraus
const VOR_DEM_KLICK = new Set(['touchstart', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'keydown']);
const LEISTEN = { oben: '[data-scrollbalken-leiste="oben"]', unten: '[data-scrollbalken-leiste="unten"]' };

const wenigerBewegung = () => Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);

/**
 * Wo die festen Leisten der App enden (`kante` 'bottom' der oberen, 'top' der unteren); steht keine da, gilt `sonst`. Es kann mehrere
 * geben (die Kopfzeile der App und die einer Ansicht darüber): Dann zählt die, die am weitesten ins Bild reicht. Auch eine, die noch
 * ausgeblendet ist (der klebende Titel eines Rezepts): Sie erscheint, sobald die Seite rollt.
 */
function kanteDerLeiste(leiste, kante, sonst, ziel) {
  const kanten = [...document.querySelectorAll(leiste)]
    .filter((el) => !el.contains(ziel) && el.getClientRects().length)
    .map((el) => el.getBoundingClientRect()[kante]);
  if (!kanten.length) return sonst;
  return kante === 'bottom' ? Math.max(...kanten) : Math.min(...kanten);
}

/**
 * Wo der freie Teil des Bildschirms unten endet: an der unteren Leiste, und über den runden Knöpfen (`knoepfe`, aus `festeKnoepfe`),
 * die zwischen `links` und `rechts` im Weg stehen.
 */
function untereKante(ziel, knoepfe, links, rechts) {
  const imWeg = knoepfe.filter((knopf) => knopf.left < rechts && knopf.right > links).map((knopf) => knopf.top - KNOPF_ABSTAND);
  return Math.min(kanteDerLeiste(LEISTEN.unten, 'top', window.innerHeight, ziel), ...imWeg);
}

/**
 * Das Rechteck um eine Stelle (mit `bis` auch um alles bis zu einem zweiten Element), mit Rand und nie über den Bildschirm hinaus.
 * `knoepfe`: die runden Knöpfe, die fest über der Seite stehen (aus `festeKnoepfe`).
 * Steht die Stelle in einer Liste, die über der Seite liegt (`innerhalb`, das aufgeklappte Menü), endet es an deren Kanten: Neben
 * ihr stünde sonst ein Streifen der Seite darunter scharf im Rahmen.
 */
function rechteckUm(ziel, rand, bis, innerhalb, knoepfe = []) {
  const a = ziel.getBoundingClientRect();
  let b = a;
  if (bis?.isConnected) {
    const r = bis.getBoundingClientRect();
    // Das zweite Element zieht den Rahmen nicht hinter die untere Leiste und nicht hinter einen runden Knopf: Sie stünden sonst
    // scharf mitten im Rahmen
    const frei = untereKante(ziel, knoepfe, Math.min(a.left, r.left) - rand, Math.max(a.right, r.right) + rand);
    const unten = Math.max(a.bottom, Math.min(r.bottom, frei - rand));
    b = { left: r.left, top: r.top, right: r.right, bottom: unten };
  }
  const liste = innerhalb?.isConnected ? innerhalb.getBoundingClientRect() : null;
  const links = Math.max(0, liste ? liste.left : 0);
  const oben = Math.max(0, liste ? liste.top : 0);
  const rechts = Math.min(window.innerWidth, liste ? liste.right : Infinity);
  const unten = Math.min(window.innerHeight, liste ? liste.bottom : Infinity);
  const x = Math.max(links, Math.min(a.left, b.left) - rand);
  const y = Math.max(oben, Math.min(a.top, b.top) - rand);
  return {
    x,
    y,
    w: Math.max(0, Math.min(rechts, Math.max(a.right, b.right) + rand) - x),
    h: Math.max(0, Math.min(unten, Math.max(a.bottom, b.bottom) + rand) - y),
  };
}

/** Der Rahmen nimmt die Rundung der Stelle auf: eine Pille bleibt eine Pille, eine Kachel ein Rechteck mit runden Ecken */
function rundungVon(ziel, rund, rand) {
  if (rund) return 9999;
  const roh = window.getComputedStyle(ziel).borderTopLeftRadius || '';
  const r = ziel.getBoundingClientRect();
  const eigene = roh.endsWith('%') ? (parseFloat(roh) / 100) * Math.min(r.width, r.height) : parseFloat(roh) || 0;
  return eigene + rand;
}

/**
 * Worin rollt die Stelle: im nächsten Element über ihr, das selbst scrollt, sonst mit der Seite (`null`). `false`: Sie steht fest,
 * selbst oder mit dem, worin sie liegt (eine Leiste, ein runder Knopf, ein Fenster).
 */
function rolltIn(ziel) {
  for (let el = ziel; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
    const stil = window.getComputedStyle(el);
    if (el !== ziel && /auto|scroll|overlay/.test(stil.overflowY) && el.scrollHeight > el.clientHeight + 1) return el;
    if (stil.position === 'fixed' || stil.position === 'sticky') return false;
  }
  return null;
}

/** Kann es dorthin noch rollen? `weg` > 0: Die Stelle liegt zu tief, der Inhalt muss nach oben */
function kannRollen(rollt, weg) {
  const el = rollt || document.scrollingElement || document.documentElement;
  const stand = rollt ? el.scrollTop : window.scrollY;
  const hoehe = rollt ? el.clientHeight : window.innerHeight;
  return weg > 0 ? stand + hoehe < el.scrollHeight - 1 : stand > 0;
}

/**
 * Die runden Knöpfe, die in der unteren Hälfte des Bildschirms fest über der Seite stehen (Bearbeiten und Löschen am Rezept): Hinter
 * ihnen stünde ein Rahmen verdeckt. Einmal je Schritt gelesen, sie bewegen sich nicht. Für eine Stelle, die selbst fest steht, zählt
 * keiner.
 */
function festeKnoepfe(ziel) {
  if (rolltIn(ziel) === false) return [];
  return [...document.querySelectorAll('button')]
    .filter((knopf) => !knopf.contains(ziel) && !ziel.contains(knopf) && window.getComputedStyle(knopf).position === 'fixed')
    .map((knopf) => knopf.getBoundingClientRect())
    .filter((r) => r.width > 0 && r.top >= window.innerHeight / 2);
}

/**
 * Holt die Stelle ins Bild und sagt, ob dafür etwas rollt: Dann erscheint der Schritt erst, wenn es wieder ruht.
 *
 * Was mit der Seite rollt, steht danach mittig (regeln.md R13): Liegt der Rahmen der Stelle (samt dem, was `bis` dazunimmt) nicht im
 * mittleren Feld zwischen den Leisten der App, rollt die Seite ihn in die Mitte, so weit sie kann. Das Feld endet über den runden
 * Knöpfen (`knoepfe`), die dem Rahmen im Weg stehen. Ein Rahmen, der für das mittlere Feld zu hoch ist, muss nur ganz zu sehen sein. Was fest steht (eine Leiste, ein runder Knopf, ein Fenster) oder höher ist als der
 * Bildschirm (die Karte im Kochatelier), holt die Seite nur, wenn es nicht im Bild ist.
 *
 * Steht die Stelle in einer Liste, die über der Seite liegt und selbst scrollt (`innerhalb`), scrollt nur die: bis die Stelle samt
 * dem Rand des Rahmens ganz in ihr zu sehen ist. Ein langes Menü schneidet seinen Eintrag sonst an oder zeigt ihn gar nicht.
 */
function holeInsBild(ziel, innerhalb, rand, bis, knoepfe) {
  const behavior = wenigerBewegung() ? 'auto' : 'smooth';
  const a = ziel.getBoundingClientRect();
  if (innerhalb) {
    const liste = innerhalb.getBoundingClientRect();
    const zuHoch = a.top - rand - liste.top;
    const zuTief = a.bottom + rand - liste.bottom;
    const weg = zuHoch < 0 ? zuHoch : Math.max(0, zuTief);
    // Am Anfang und am Ende der Liste geht es nicht weiter: Dann wartet der Schritt nicht auf eine Bewegung, die nicht kommt
    if (Math.abs(weg) < 1 || !kannRollen(innerhalb, weg)) return false;
    innerhalb.scrollBy?.({ top: weg, behavior });
    return true;
  }
  const rollt = rolltIn(ziel);
  const b = bis?.isConnected ? bis.getBoundingClientRect() : a;
  const obenImBild = kanteDerLeiste(LEISTEN.oben, 'bottom', 0, ziel);
  const untenImBild = untereKante(ziel, knoepfe, Math.min(a.left, b.left) - rand, Math.max(a.right, b.right) + rand);
  const imBild = a.top >= obenImBild && a.bottom <= untenImBild;
  const waagerechtDrin = a.left >= 0 && a.right <= window.innerWidth;
  // Das Feld, in dem die Stelle zu sehen ist: zwischen den Leisten, und in einer Liste, die selbst scrollt, nur deren Ausschnitt
  const kasten = rollt ? rollt.getBoundingClientRect() : null;
  const oben = kasten ? Math.max(obenImBild, kasten.top) : obenImBild;
  const unten = kasten ? Math.min(untenImBild, kasten.bottom) : untenImBild;
  const rahmenOben = Math.min(a.top, b.top) - rand;
  const rahmenUnten = Math.max(a.bottom, b.bottom) + rand;
  const hoehe = rahmenUnten - rahmenOben;
  if (rollt === false || (rollt && !imBild) || hoehe > unten - oben) {
    if (window.getComputedStyle(ziel).position === 'fixed' || (imBild && waagerechtDrin)) return false;
    ziel.scrollIntoView?.({ block: imBild ? 'nearest' : 'center', inline: waagerechtDrin ? 'nearest' : 'center', behavior });
    return true;
  }
  const zone = hoehe <= (unten - oben) * (1 - 2 * RANDZONE) ? (unten - oben) * RANDZONE : 0;
  const mittig = rahmenOben >= oben + zone && rahmenUnten <= unten - zone;
  const weg = mittig ? 0 : (rahmenOben + rahmenUnten) / 2 - (oben + unten) / 2;
  // Am Anfang und am Ende der Seite geht es nicht weiter: Dann bleibt die Stelle, wo sie ist
  const senkrecht = Math.abs(weg) >= 1 && kannRollen(rollt, weg);
  if (!senkrecht && waagerechtDrin) return false;
  if (!waagerechtDrin) ziel.scrollIntoView?.({ block: 'nearest', inline: 'center', behavior });
  if (senkrecht) (rollt || window).scrollBy?.({ top: weg, behavior });
  return true;
}

/** Ist etwas offen, das vorgeht: das Startbild oder ein Fenster, das nicht zum Schritt gehört (eine Rückfrage, die Vorschau eines Rezepts)? */
function gehtEtwasVor(schritt, ziel) {
  if (document.querySelector('.splash-screen')) return true;
  return [...document.querySelectorAll('[aria-modal="true"]')]
    .some((fenster) => !(schritt.fenster && fenster.matches(schritt.fenster)) && !(ziel && fenster.contains(ziel)));
}

const randVon = (schritt) => schritt.rand ?? (schritt.bild ? RAND_IM_BILD : RAND);

/** Wie lange eine erledigte Stelle noch steht: Wo der Handgriff auf der Seite nichts bewirkt hat, nur so lange, wie sie ausblendet */
const nachklangVon = (schritt) => schritt.nachklang
  ?? (schritt.bild || schritt.ohneWirkung || schritt.ohneNachklang ? AUSBLENDEN_MS : NACHKLANG_MS);

/** Wo die Stelle im Foto liegt, in Prozent seiner Maße */
function lageImBild({ breite, hoehe, stelle }) {
  const anteil = (wert, von) => `${(wert / von) * 100}%`;
  return { left: anteil(stelle.x, breite), top: anteil(stelle.y, hoehe), width: anteil(stelle.w, breite), height: anteil(stelle.h, hoehe) };
}

/**
 * Führt durch eine Seite der App (Vorhaben Onboarding, docs/vorhaben/onboarding-videos.md): Schritt für Schritt ist eine Stelle der echten
 * Seite hervorgehoben, der Rest ist abgedunkelt und unscharf, und ein Satz sagt, wozu sie da ist. Weiter geht es erst, wenn der Anwender
 * es selbst getan hat. Bedienen lässt sich nur die hervorgehobene Stelle und „Überspringen“ (und die Meldungsleiste der App, falls
 * gerade eine Meldung steht).
 *
 * Die Handgriffe sind echt: Die Seite sortiert, filtert und speichert wie sonst auch. Die Einführung sieht ihr nur zu und erkennt an der
 * Seite selbst, dass ein Schritt erledigt ist. Deshalb braucht sie keine eigenen Knöpfe und kein eigenes Wissen über die Daten.
 * Drei Ausnahmen, alle am Schritt angegeben: ein Tipp, der nur zählt (`ohneWirkung`), eine Übung, bei der die Seite nichts
 * speichert (`uebung`), und eine Stelle, die die Seite nur für ihren Schritt zeigt, weil sie sie noch nicht hat (`nachbau`).
 *
 * Von einem Schritt zum nächsten blendet sie über (`data-blende`): Rahmen und Karte gehen mit dem Handgriff, damit sie nicht in dem
 * hängen, was danach kommt. Die Stelle bleibt noch einen Augenblick hell und schließt sich dann; legt sich ein Fenster darüber, sofort.
 * An der nächsten Stelle blendet alles wieder ein. Der abgedunkelte Grund bleibt dabei stehen. Wer am Gerät weniger Bewegung
 * eingestellt hat, bekommt den Wechsel ohne Blende.
 *
 * Ein Schritt (`schritte`, je Seite in einer eigenen Datei, z. B. kochbuch.js):
 * - `text`: Schlüssel in i18n/texte/einfuehrung.js; `{name}` ist die Beschriftung der Stelle (oder `name(ziel)`). Steht für den
 *   Schritt in den Einstellungen ein eigener Satz in der Sprache des Anwenders, gilt der (`eigeneTexte`).
 * - `ziel()`: das Element, das hervorgehoben wird, oder null, solange es fehlt. Fehlt es länger als `geduld` (Standard 2,5 s), entfällt
 *   der Schritt.
 * - `erledigt(ziel)`: an der Seite abgelesen, in jedem Bild geprüft. Oder `ereignis`: der Name eines Ereignisses an der Stelle
 *   (`change` einer Auswahl, `click` auf einen Knopf); `trifft(element, ereignis)` grenzt ein, wo in der Stelle es zählt (ein Reiter
 *   der Leiste, nicht der Rand dazwischen) oder welches (die Richtung eines Wischs). Ein Ereignis zählt auch, wenn es die Stelle
 *   selbst wegnimmt (das Kreuz eines Fensters, das sofort schließt); sie schließt sich dann gleich.
 * - `nimmtStelleWeg`: Der Handgriff nimmt die Stelle selbst weg (die Wahl im Fenster schließt das Fenster). `erledigt` gilt dann auch,
 *   wenn sie nicht mehr dasteht; sonst wartete der Schritt `geduld` ab, ehe es weitergeht.
 * - `danach(ziel)`: die Stelle, die nach dem Handgriff hell bleibt, wenn es eine andere ist (die nächste Schrittkarte im Kochmodus:
 *   Die gewischte steht dann nicht mehr im Bild). Auch, wenn der Handgriff die Stelle weggenommen hat: Die Wahl schließt die
 *   Rezeptsuche des Formulars, und das Rezept steht in der Zeile darunter.
 * - `nachklang`: so lange (in Millisekunden) bleibt die erledigte Stelle hell, wenn es danach mehr anzusehen gibt als sonst.
 * - `verlaesst`: Der Handgriff führt von der Seite weg oder öffnet ein Fenster über ihr (nur mit `ereignis`). Mit ihm ist die
 *   Einführung zu Ende, sofort: Die Seite, auf der sie weiterginge, steht danach nicht mehr da. Nur als letzter Schritt sinnvoll.
 * - `geste`: 'tippen' (Standard), 'wischen' oder 'halten' (langes Drücken). Bei beiden zeigt ein Punkt, was der Finger tut, und ein
 *   kurzer Tipp löst nichts aus.
 *   `richtung` des Punkts: 'rechts' (Standard), 'links' oder 'hoch'.
 * - `bedienbar(ziel)`: das Element, das die Berührung bekommt, wenn es nicht das hervorgehobene ist (ein Symbol unter einer Auswahl),
 *   oder null, solange es fehlt. Rollt die Stelle beim Wischen in einer Spur (die Schrittkarte im Kochmodus), ist es die Spur: Nur
 *   was zur Stelle gehört, lässt die Scroll-Sperre der Dialoge rollen (hooks/useModalScrollLock.js). Mit `ring` trägt es einen eigenen Ring: Dann zeigt der Rahmen, worum es geht (ein Fenster der App,
 *   hell und scharf), und der Ring, wo der Tipp hingehört (sein Kreuz). Ein Fenster mit `DialogHuelle` macht der Karte mit dem Satz
 *   Platz: Es rückt nach oben und wird, wenn nötig, niedriger, und die Karte steht darunter. Wo das nicht geht, steht sie neben
 *   der Stelle oder am Rand des Bildschirms, der dem Ring gegenüberliegt (regeln.md R12). Der Ring kann auch an einer Stelle in
 *   einer Liste des Fensters liegen (eine Zeile der Einkaufsliste): Die Einführung hält sie im Bild, wenn das Fenster niedriger wird.
 * - `bis(ziel)`: ein zweites Element, bis zu dem der Rahmen reicht, oder null. Es zeigt, was der Handgriff davor geöffnet hat (die
 *   Zeitleiste unter ihrer Kachel); bedienen lässt sich weiter nur die Stelle selbst.
 * - `fenster`: Selektor eines Dialogs der App, in dem die Stelle liegt. Jedes andere offene Fenster geht vor: Solange es offen ist,
 *   tritt die Einführung zurück.
 * - `rand`, `rund`: Abstand des Rahmens und ob er ein Kreis ist.
 * - `ohneNachklang`: Der Handgriff nimmt die Stelle weg (das Kreuz schließt das Fenster). Sie blendet gleich aus, statt noch zu stehen.
 * - `innerhalb(ziel)`: die Liste, in der die Stelle steht, wenn die Liste über der Seite liegt und selbst scrollt (das aufgeklappte
 *   Menü). Die Einführung holt die Stelle in ihr ganz ins Bild, und der Rahmen reicht nicht über ihre Kanten hinaus.
 * - `ohneWirkung`: Der Tipp auf die Stelle zählt, kommt bei der Seite aber nicht an (nur mit `ereignis: 'click'`), auch nicht als
 *   Berührung oder gehaltener Knopf. So beginnt eine Vorschau an dem Knopf, um den es geht, ohne dass er schon auslöst, und so
 *   zeigt die Einführung einen Knopf, dessen echter Tipp veröffentlichte, aus der App herausführte oder mitten in ihr wegführte
 *   (regeln.md R12).
 * - `uebung`: Der Handgriff ist eine Übung: Die Seite führt ihn aus wie immer, speichert aber nichts (regeln.md R12, die Wische im
 *   Kochatelier). Solange der Schritt seine Stelle zeigt, trägt das Element, das die Berührung bekommt, dafür ein Attribut; die
 *   Seite liest es und meldet, was geübt wurde (uebung.js). Der Schritt wartet auf diese Meldung: `ereignis: GEUEBT`.
 * - `uebungslauf`: Name einer Übung, die über mehrere Schritte läuft (im Kochmodus ein zweites Rezept dazunehmen und
 *   zurückwechseln). Solange einer dieser Schritte dran ist, weiß die Seite davon und speichert nichts; endet die Einführung, räumt
 *   sie auf (uebungslauf.js).
 * - `nachbau`: Name einer Stelle, die die Seite erst mit passenden Daten hat (der Knopf „Zum Tagesmenü“ im Kochatelier, regeln.md
 *   R14). Solange der Schritt dran ist, zeigt die Seite sie trotzdem, so wie sie später dasteht (nachbau.js); `ziel()` findet sie
 *   dann wie jede andere. Nur mit `ohneWirkung`: Ein Nachbau öffnet nichts.
 * - `bild`: Statt einer Stelle der Seite zeigt der Schritt ein Bildschirmfoto dessen, was außerhalb der App folgt (regeln.md R11):
 *   `{ src, breite, hoehe, alt, stelle: { x, y, w, h } }`, die Maße in Pixeln des Fotos, `alt` ein Schlüssel der Texte. Das Foto
 *   steht scharf über der abgedunkelten Seite, der Rahmen liegt um `stelle`, und ein Tipp darauf führt weiter. Kein `ziel` nötig.
 *   Die Fotos einer Folge lädt Einfuehrung.js, bevor sie beginnt.
 *
 * Nach einem Tipp ohne Wirkung und in einem Foto schließt sich die Stelle sofort: Dort gibt es nichts, was man noch ansehen müsste.
 *
 * Steht eine Stelle am Rand des Bildschirms, rollt die Seite sie zuerst in die Mitte (regeln.md R13, `holeInsBild`). Bis die Seite
 * ruht, bleibt die Stelle geschlossen und lässt sich nicht bedienen; erst dann blenden Rahmen und Satz ein.
 *
 * @param {object} props
 * @param {Array<object>} props.schritte
 * @param {Object<string, {de?: string, en?: string, fr?: string}>} [props.eigeneTexte] - Sätze aus den Einstellungen, je Schritt
 *   und Sprache (utils/onboardingSettings.js); was fehlt, kommt aus i18n/texte/einfuehrung.js
 * @param {function('fertig'|'uebersprungen'|'leer'): void} props.onEnde - 'leer': Keine Stelle war da, nichts wurde gezeigt
 */
export default function SeitenEinfuehrung({ schritte: anfangs, eigeneTexte, onEnde }) {
  // Welche Schritte es gibt, steht beim Öffnen fest
  const [schritte] = useState(anfangs);
  const t = useTexte(einfuehrungTexte);
  const { sprache } = useSprache();
  const [index, setIndex] = useState(0);
  const [sichtbar, setSichtbar] = useState(false);
  const [zurueckgetreten, setZurueckgetreten] = useState(false);
  const [name, setName] = useState('');
  // Der Schritt, dessen Foto geladen ist: Erst dann gibt es die Stelle darin
  const [bildDa, setBildDa] = useState(-1);
  const wurzelRef = useRef(null);
  // Was der Takt unten wissen muss, ohne dass React neu zeichnet. `kam`: Ein Tipp ohne Wirkung ist gefallen (die Sperre merkt ihn sich).
  // `rollt`: Die Seite holt die Stelle gerade in die Mitte, so lange lässt sie sich nicht bedienen. `knoepfe`: die runden Knöpfe, die
  // fest über der Seite stehen. `uebung`: Die Stelle trägt gerade das Zeichen, dass die Seite dort nichts speichert (uebung.js)
  const lauf = useRef({
    index: 0, name: '', ziel: null, innerhalb: null, bedienbar: null, markiert: false, geste: 'tippen', ohneWirkung: false, kam: false,
    rollt: false, knoepfe: [], uebung: false,
  });
  // Was die Karte gerade zeigt: Die nächste Stelle blendet erst ein, wenn ihr Satz dasteht
  const gezeichnet = useRef({ index: -1, name: '' });
  useLayoutEffect(() => {
    gezeichnet.current = { index, name };
  });
  const endeRef = useRef(null);
  const beendet = useRef(false);

  const beende = (grund) => {
    if (beendet.current) return;
    beendet.current = true;
    onEnde(grund);
  };
  useEffect(() => {
    endeRef.current = beende;
  });

  const zeigt = sichtbar && !zurueckgetreten;
  const karteRef = useDialog({ beiEscape: () => beende('uebersprungen'), aktiv: zeigt });

  // Eine Stelle, die die Seite noch nicht hat, zeigt sie, solange ihr Schritt dran ist, und danach nicht mehr: auch nicht nach
  // „Überspringen“ (nachbau.js, regeln.md R14)
  const nachbau = schritte[index]?.nachbau;
  useEffect(() => {
    if (!nachbau) return undefined;
    zeigeNachbau(nachbau);
    return () => verbergeNachbau(nachbau);
  }, [nachbau]);

  // Eine Übung über mehrere Schritte läuft, solange einer von ihnen dran ist, und endet mit der Einführung: auch nach
  // „Überspringen“ (uebungslauf.js). Nennt der nächste Schritt dieselbe, läuft sie ohne Pause weiter
  const uebungslauf = schritte[index]?.uebungslauf;
  useEffect(() => {
    if (!uebungslauf) return undefined;
    beginneUebungslauf(uebungslauf);
    return () => beendeUebungslauf(uebungslauf);
  }, [uebungslauf]);

  // Der Takt: In jedem Bild steht der Rahmen dort, wo die Stelle gerade ist (die Seite scrollt, eine Kachel rutscht, die Tastatur
  // schiebt die Suche hoch), und die Einführung liest an der Seite ab, ob der Schritt erledigt ist.
  useEffect(() => {
    const l = lauf.current;
    const wurzel = wurzelRef.current;
    let bild = 0;
    let aus = false;
    let seit = null; // seit wann der Schritt auf seine Stelle wartet
    let fertigAm = 0;
    let geprueftAm = -Infinity;
    let tritt = false;
    let rundung = 0;
    // 'auf': Die Stelle steht hell im Rahmen. 'getan': Der Handgriff ist getan, Rahmen und Karte sind weg, die Stelle ist noch hell.
    // 'zu': Auch sie ist geschlossen. Den Übergang zeichnet SeitenEinfuehrung.css
    let stand = wurzel.dataset.blende || 'auf';
    // Seit wann sich die erledigte Stelle schließt
    let zuSeit = 0;
    let ereignisKam = false;
    let lauscht = null;
    let gezeigt = false;
    // Der Handgriff hat die Stelle selbst weggenommen: Es gibt nichts mehr, woran man seine Wirkung ansehen könnte
    let stelleWeg = false;
    // Stand die Stelle dieses Schritts schon da?
    let standDa = false;
    // Die Seite rollt die Stelle in die Mitte: seit wann, wo die Stelle zuletzt stand und wann sie sich zuletzt bewegt hat
    let rollen = null;
    // Der Teil der Stelle, der den Ring trägt, und dessen Rundung
    let ring = null;
    let ringRundung = 0;
    // Der Grund eines Fensters der App (DialogHuelle.js), das der Karte gerade Platz macht, und wie viel
    let platz = null;

    const gibPlatzFrei = () => {
      if (!platz) return;
      platz.grund.removeAttribute('data-einfuehrung-platz');
      platz.grund.style.removeProperty('--einfuehrung-platz');
      platz = null;
    };

    // Ein Fenster der App als Stelle (`ring`) endet so weit über dem unteren Rand, dass die Karte mit dem Satz darunter steht
    // (regeln.md R12); wie, steht in SeitenEinfuehrung.css. Das Maß hängt am Satz der Karte. `satzSteht`: Sie zeigt ihn schon;
    // sonst gilt einmal die Höhe, die sie gerade hat, als Schätzung (unten `schaueVoraus`). Der Platz bleibt, solange das Fenster
    // dasteht: Der nächste Schritt beginnt erst, wenn es weg ist, und bis dahin spränge es sonst, während es ausblendet.
    const macheKartePlatz = (schritt, fenster, satzSteht) => {
      const grund = fenster?.closest('[data-dialog-grund]') || null;
      if (platz && platz.grund !== grund) gibPlatzFrei();
      const karteHoehe = karteRef.current?.offsetHeight;
      if (!grund || !karteHoehe || (platz && !satzSteht)) return;
      const bedarf = karteHoehe + 2 * KARTE_ABSTAND + randVon(schritt);
      // Bliebe dem Fenster zu wenig Höhe (ein Handy quer), macht es der Karte keinen Platz. Im Bild bleibt es trotzdem (`ohne`):
      // Ohne Einführung darf es über den Bildschirm hinauswachsen, hier muss sein Kreuz zu erreichen sein
      const mass = window.innerHeight - bedarf < FENSTER_MINDESTENS ? 0 : bedarf;
      if (platz?.mass === mass) return;
      grund.setAttribute('data-einfuehrung-platz', mass ? '' : 'ohne');
      grund.style.setProperty('--einfuehrung-platz', `${mass}px`);
      platz = { grund, mass };
      // Das Fenster ist jetzt niedriger. Steht die Stelle mit dem Ring in einer Liste darin, die rollt (eine Zeile der
      // Einkaufsliste), bleibt sie im Bild
      if (ring?.isConnected && rolltIn(ring)) ring.scrollIntoView?.({ block: 'nearest' });
    };

    // Hat der Handgriff das Fenster des nächsten Schritts geöffnet, macht es der Karte Platz, sobald es dasteht und noch ehe es
    // ganz eingeblendet ist: Es erscheint dann gleich dort, wo der nächste Schritt es zeigt, statt erst in der Mitte
    const schaueVoraus = () => {
      const naechster = schritte[l.index + 1];
      if (naechster?.ring && !naechster.bild) macheKartePlatz(naechster, naechster.ziel(), false);
    };

    // Eine Übung gilt nur, solange die Einführung ihre Stelle zeigt. Tritt sie zurück, ist die Seite frei, und was das Mitglied
    // dann tut, speichert sie wie immer
    const uebe = (an) => {
      if (!l.bedienbar || l.uebung === an) return;
      (an ? beginneUebung : beendeUebung)(l.bedienbar);
      l.uebung = an;
    };

    const loese = () => {
      uebe(false);
      if (l.bedienbar && l.markiert) l.bedienbar.removeAttribute('data-zum-dialog');
      l.bedienbar = null;
      l.markiert = false;
    };

    const hoereAuf = () => {
      if (lauscht) window.removeEventListener(lauscht.art, lauscht.merke, true);
      lauscht = null;
    };

    const blende = (neu) => {
      stand = neu;
      wurzel.dataset.blende = neu;
      if (neu === 'auf') delete wurzel.dataset.versetzt;
    };

    const gehe = (zu, jetzt) => {
      loese();
      hoereAuf();
      if (zu >= schritte.length) {
        aus = true;
        endeRef.current(gezeigt ? 'fertig' : 'leer');
        return;
      }
      l.index = zu;
      l.ziel = null;
      l.kam = false;
      l.rollt = false;
      rollen = null;
      ring = null;
      seit = jetzt;
      fertigAm = 0;
      zuSeit = 0;
      ereignisKam = false;
      stelleWeg = false;
      standDa = false;
      setIndex(zu);
    };

    const nimm = (ziel, bedienbar, schritt, jetzt) => {
      l.ziel = ziel;
      standDa = true;
      l.geste = schritt.geste || 'tippen';
      l.ohneWirkung = Boolean(schritt.ohneWirkung);
      l.bedienbar = bedienbar;
      // Tab erreicht neben „Überspringen“ auch die Stelle selbst (hooks/useDialog.js)
      l.markiert = !l.bedienbar.hasAttribute('data-zum-dialog');
      if (l.markiert) l.bedienbar.setAttribute('data-zum-dialog', '');
      uebe(Boolean(schritt.uebung));
      // In einem Foto führt der Tipp auf die Stelle weiter. Einen Tipp ohne Wirkung sieht nur die Sperre, sie hält ihn an
      const ereignis = schritt.ereignis || (schritt.bild && 'click');
      if (ereignis && !schritt.ohneWirkung) {
        const merke = (ereignis) => {
          // Rollt die Seite die Stelle erst in die Mitte, ist sie noch geschlossen: Ein Tipp dorthin zählt nicht
          const anDerStelle = !l.rollt && l.bedienbar?.contains(ereignis.target);
          if (!anDerStelle || (schritt.trifft && !schritt.trifft(ereignis.target, ereignis))) return;
          ereignisKam = true;
          // Führt der Handgriff von der Seite weg, gibt es kein nächstes Bild mehr, in dem sich das Ende melden ließe
          if (schritt.verlaesst) {
            aus = true;
            endeRef.current('fertig');
          }
        };
        lauscht = { art: ereignis, merke };
        window.addEventListener(ereignis, merke, true);
      }
      rundung = rundungVon(ziel, schritt.rund, randVon(schritt));
      ring = schritt.ring && bedienbar !== ziel ? bedienbar : null;
      if (ring) ringRundung = rundungVon(ring, false, RING_RAND);
      l.innerhalb = schritt.innerhalb?.(ziel) || null;
      // Nur was mit der Seite rollt, kann hinter einem runden Knopf stehen: kein Foto, kein Fenster, keine Liste über der Seite
      l.knoepfe = schritt.bild || schritt.fenster || l.innerhalb ? [] : festeKnoepfe(ziel);
      // Das Foto steht schon ganz im Bild; die Seite darunter bleibt, wo sie ist. Rollt die Seite die Stelle in die Mitte, bleibt
      // die Stelle zu, bis sie ruht (unten `ruht`). Wer weniger Bewegung eingestellt hat, bekommt den Sprung ohne Warten
      const geholt = !schritt.bild && holeInsBild(ziel, l.innerhalb, randVon(schritt), schritt.bis?.(ziel), l.knoepfe);
      rollen = geholt && !wenigerBewegung() ? { seit: jetzt, wo: '', bewegtAm: 0 } : null;
      l.rollt = Boolean(rollen);
      if (rollen && stand !== 'zu') blende('zu');
      l.name = schritt.name ? schritt.name(ziel) : ziel.textContent.trim();
      setName(l.name);
      gezeigt = true;
      setSichtbar(true);
    };

    // Ruht die Seite wieder, nachdem sie die Stelle geholt hat? Bewegt hat sich etwas, sobald die Stelle woanders steht als zuvor
    const ruht = (jetzt) => {
      if (!rollen) return true;
      const r = l.ziel.getBoundingClientRect();
      const wo = `${Math.round(r.left)}|${Math.round(r.top)}`;
      if (wo !== rollen.wo) {
        if (rollen.wo) rollen.bewegtAm = jetzt;
        rollen.wo = wo;
      }
      const still = rollen.bewegtAm ? jetzt - rollen.bewegtAm >= RUHE_MS : jetzt - rollen.seit >= ANLAUF_MS;
      if (!still && jetzt - rollen.seit < ROLLEN_HOECHSTENS_MS) return false;
      rollen = null;
      l.rollt = false;
      return true;
    };

    const verfolge = (schritt) => {
      const stelle = rechteckUm(l.ziel, randVon(schritt), schritt.bis?.(l.ziel), l.innerhalb, l.knoepfe);
      wurzel.style.setProperty('--x', `${stelle.x}px`);
      wurzel.style.setProperty('--y', `${stelle.y}px`);
      wurzel.style.setProperty('--w', `${stelle.w}px`);
      wurzel.style.setProperty('--h', `${stelle.h}px`);
      wurzel.style.setProperty('--r', `${Math.min(rundung, stelle.w / 2, stelle.h / 2)}px`);
      // Solange die Seite rollt, ist alles abgedunkelt: Eine geschlossene Stelle zöge als feiner Umriss mit über den Bildschirm
      wurzel.dataset.stelle = l.rollt ? 'nein' : 'ja';
      const mitRing = Boolean(ring?.isConnected);
      if (mitRing) {
        const um = rechteckUm(ring, RING_RAND);
        wurzel.style.setProperty('--ring-x', `${um.x}px`);
        wurzel.style.setProperty('--ring-y', `${um.y}px`);
        wurzel.style.setProperty('--ring-w', `${um.w}px`);
        wurzel.style.setProperty('--ring-h', `${um.h}px`);
        wurzel.style.setProperty('--ring-r', `${Math.min(ringRundung, um.w / 2, um.h / 2)}px`);
        wurzel.dataset.ring = 'ja';
      } else {
        delete wurzel.dataset.ring;
      }
      // Die Karte steht dort, wo Platz ist; die Bildschirmtastatur zählt nicht zum Platz
      const sicht = window.visualViewport;
      const obenFrei = stelle.y - (sicht?.offsetTop || 0);
      const untenFrei = (sicht ? sicht.offsetTop + sicht.height : window.innerHeight) - (stelle.y + stelle.h);
      const karteHoehe = karteRef.current?.offsetHeight || 0;
      const bequem = karteHoehe + 2 * KARTE_ABSTAND;
      // Knapp: Die Karte steht am Rand des Bildschirms und rückt dicht an den Rahmen, liegt aber noch nicht auf der Stelle
      const knapp = karteHoehe + KARTE_ABSTAND + KARTE_KNAPP;
      const mehrPlatz = untenFrei >= obenFrei ? 'unten' : 'oben';
      // Ein halber Bildpunkt Spiel: Ein Fenster, das der Karte Platz macht, lässt genau so viel frei, wie sie braucht
      let lage = (untenFrei + 0.5 >= bequem && 'unten') || (obenFrei + 0.5 >= bequem && 'oben')
        || (Math.max(untenFrei, obenFrei) >= knapp && mehrPlatz);
      if (!lage && mitRing) {
        // Ein Fenster, so hoch wie der Bildschirm: Die Karte steht am Rand, der dem Ring gegenüberliegt, und überdeckt vom
        // Fenster nur, was sein muss, nie den Ring
        const r = ring.getBoundingClientRect();
        lage = (r.top + r.bottom) / 2 <= stelle.y + stelle.h / 2 ? 'unten' : 'oben';
      }
      // Füllt die Stelle den Bildschirm (die Karte im Kochatelier), ist weder über noch unter ihr Platz. Dann steht die Karte der
      // Einführung unten in der Stelle, der Rahmen bleibt um sie herum ganz: Dort verdeckt sie den Text eines Rezepts und nicht
      // sein Bild.
      if (!lage) lage = stelle.h >= 2 * bequem ? 'innen' : mehrPlatz;
      wurzel.dataset.lage = lage;
      wurzel.style.setProperty('--karte-h', `${karteHoehe}px`);
    };

    // Die Stelle steht da. War sie ausgeblendet, blendet sie ein, sobald die Karte den Satz des Schritts zeigt
    const zeige = (schritt, jetzt) => {
      // Zuerst der Platz, dann das Maß: Das Fenster steht schon im selben Bild dort, wo der Rahmen es zeigt
      macheKartePlatz(schritt, ring ? l.ziel : null, gezeichnet.current.index === l.index && gezeichnet.current.name === l.name);
      const steht = ruht(jetzt);
      verfolge(schritt);
      if (stand !== 'auf' && steht && gezeichnet.current.index === l.index && gezeichnet.current.name === l.name) blende('auf');
    };

    // Nach dem Handgriff: Rahmen und Karte gehen sofort, sie gehören nicht in das, was er öffnet. Die Stelle selbst bleibt hell, bis
    // man gesehen hat, was er bewirkt hat. Gibt es sie nicht mehr oder liegt ein Fenster darüber, schließt auch sie sich gleich:
    // Sonst stünde ein Ausschnitt des Neuen scharf in der abgedunkelten Seite
    const klingeAus = (schritt, jetzt) => {
      const rest = (stelleWeg ? AUSBLENDEN_MS : nachklangVon(schritt)) - (jetzt - fertigAm);
      if (rest <= 0) {
        gehe(l.index + 1, jetzt);
        return;
      }
      schaueVoraus();
      // Ist sie ganz zu, nimmt die Einführung sie weg: Ihr Rand bliebe sonst als feiner Umriss stehen, bis es weitergeht
      if (zuSeit && jetzt - zuSeit >= AUSBLENDEN_MS) wurzel.dataset.stelle = 'nein';
      else if (l.ziel?.isConnected) verfolge(schritt);
      if (stand === 'auf') blende('getan');
      // Nach dem letzten Schritt folgt nichts, wohin es überblendet
      if (stand === 'zu' || l.index + 1 >= schritte.length) return;
      const verdeckt = !l.ziel?.isConnected || gehtEtwasVor(schritt, l.ziel);
      if (verdeckt || (rest <= AUSBLENDEN_MS && !wenigerBewegung())) {
        blende('zu');
        zuSeit = jetzt;
      }
    };

    const zeichne = (jetzt) => {
      const schritt = schritte[l.index];
      if (seit === null) seit = jetzt;

      if (fertigAm) {
        klingeAus(schritt, jetzt);
        return;
      }

      if (l.kam) {
        l.kam = false;
        ereignisKam = true;
      }

      // Zuerst, ob der Schritt getan ist: Öffnet der Handgriff selbst ein Fenster (der Such-Knopf die Suche), zählt er, bevor das
      // Fenster unten als fremd gilt. Sonst träte die Einführung zurück und wartete verdeckt hinter der offenen Suche.
      // Ein Ereignis zählt auch, wenn die Stelle mit ihm verschwunden ist: Sonst wartete der Schritt auf ein Kreuz, das es nicht mehr gibt
      const ablesbar = l.ziel?.isConnected || (schritt.nimmtStelleWeg && standDa);
      if (!tritt && (ereignisKam || (ablesbar && schritt.erledigt?.(l.ziel)))) {
        if (schritt.danach) {
          const neue = schritt.danach(l.ziel) || l.ziel;
          // Rahmen und Karte gehörten zur alten Stelle: An der neuen blendeten sie sonst noch einmal sichtbar aus
          if (neue !== l.ziel) wurzel.dataset.versetzt = '';
          l.ziel = neue;
        }
        stelleWeg = !l.ziel?.isConnected;
        if (!stelleWeg) zeige(schritt, jetzt);
        fertigAm = jetzt;
        klingeAus(schritt, jetzt);
        // Bis es weitergeht, lässt sich nichts bedienen, auch die erledigte Stelle nicht
        loese();
        hoereAuf();
        return;
      }

      if (jetzt - geprueftAm >= FENSTER_ALLE_MS) {
        geprueftAm = jetzt;
        const vor = gehtEtwasVor(schritt, l.ziel);
        if (vor !== tritt) {
          tritt = vor;
          setZurueckgetreten(vor);
          uebe(!vor && Boolean(schritt.uebung));
          // Die Wartezeit auf die Stelle beginnt neu, sobald die Einführung wieder dran ist
          if (!vor) seit = jetzt;
        }
      }
      if (tritt) return;

      // Auch wenn nur fehlt, was sich an ihr bedienen lässt (die Seite hat das Kreuz neu gezeichnet), sucht der Schritt seine Stelle neu
      if (!l.ziel?.isConnected || !l.bedienbar?.isConnected) {
        if (l.ziel) seit = jetzt;
        loese();
        hoereAuf();
        l.ziel = null;
        const ziel = schritt.bild ? wurzel.querySelector(`[data-bildstelle="${l.index}"]`) : schritt.ziel();
        // Ohne das, was sich an ihr bedienen lässt, ist die Stelle noch nicht da (das Fenster steht, sein Kreuz noch nicht)
        const bedienbar = ziel && schritt.bedienbar ? schritt.bedienbar(ziel) : ziel;
        if (!bedienbar) {
          wurzel.dataset.stelle = 'nein';
          // Verschwindet eine Stelle mitten im Schritt, blendet sie beim Wiederkommen ein wie die eines neuen Schritts
          if (stand !== 'zu' && gezeigt && !wenigerBewegung()) blende('zu');
          if (jetzt - seit >= (schritt.geduld ?? GEDULD_MS)) gehe(l.index + 1, jetzt);
          return;
        }
        nimm(ziel, bedienbar, schritt, jetzt);
      }

      zeige(schritt, jetzt);
    };

    const takt = (jetzt) => {
      if (aus) return;
      zeichne(jetzt);
      if (!aus) bild = window.requestAnimationFrame(takt);
    };
    bild = window.requestAnimationFrame(takt);

    return () => {
      aus = true;
      window.cancelAnimationFrame(bild);
      loese();
      hoereAuf();
      gibPlatzFrei();
    };
  }, [schritte, karteRef]);

  useEffect(() => {
    if (!zeigt) return undefined;
    return sperreSeite((ereignis) => {
      if (karteRef.current?.contains(ereignis.target)) return true;
      // Die Meldungsleiste der App gehört zu jedem Dialog (hooks/useDialog.js): „Rückgängig“ und „OK“ bleiben erreichbar, sonst
      // stünde eine Meldung, die bleibt, bis zum Ende über der Einführung
      if (ereignis.target.closest?.('.undo-snackbar')) return true;
      const { bedienbar, geste, ohneWirkung, rollt } = lauf.current;
      // Solange die Seite die Stelle erst in die Mitte rollt, ist sie geschlossen: Ein Tipp dorthin träfe blind
      if (rollt || !bedienbar?.contains(ereignis.target)) return false;
      // Ein Tipp ohne Wirkung: Die Seite bekommt weder den Klick noch, was ihm vorausgeht; die Einführung zählt den Klick
      if (ohneWirkung) {
        if (ereignis.type === 'click') lauf.current.kam = true;
        return VOR_DEM_KLICK.has(ereignis.type) ? STUMM : false;
      }
      if (geste === 'halten' && ereignis.type === 'touchstart') return NUR_GEHALTEN;
      return geste === 'tippen' || !NUR_TIPP.has(ereignis.type);
    });
  }, [zeigt, karteRef]);

  const schritt = schritte[index];
  const zahl = (wert) => formatiereZahl(wert, sprache);
  const eigenerSatz = eigeneTexte?.[schritt.text]?.[sprache];
  // `{name}` füllt sich nur dort, wo auch die Vorgabe es tut: Sonst stünde im eigenen Satz der ganze Text einer Kachel
  const fuerSatz = einfuehrungTexte.de[schritt.text]?.includes('{name}') ? { name } : {};

  // In body: Die Einführung liegt über allem, auch über Fenstern, die sich selbst dorthin hängen
  return createPortal(
    // data-einfuehrung-laeuft: Solange sie zu sehen ist, lädt die App nicht von selbst neu (utils/neueVersion.js)
    <div
      ref={wurzelRef}
      className="seiten-einfuehrung"
      data-einfuehrung-laeuft={zeigt ? '' : undefined}
      data-geste={schritt.geste || 'tippen'}
      data-richtung={schritt.richtung}
      data-bild={schritt.bild ? '' : undefined}
      style={{ '--ausblenden': `${AUSBLENDEN_MS}ms` }}
      hidden={!zeigt}
    >
      <div className="seiten-einfuehrung__unscharf seiten-einfuehrung__unscharf--oben" />
      <div className="seiten-einfuehrung__unscharf seiten-einfuehrung__unscharf--links" />
      <div className="seiten-einfuehrung__unscharf seiten-einfuehrung__unscharf--rechts" />
      <div className="seiten-einfuehrung__unscharf seiten-einfuehrung__unscharf--unten" />
      <div className="seiten-einfuehrung__stelle" data-testid="einfuehrung-stelle">
        <span className="seiten-einfuehrung__blende" />
        <span className="seiten-einfuehrung__rahmen">
          <span className="seiten-einfuehrung__finger" aria-hidden="true" />
        </span>
      </div>
      <span className="seiten-einfuehrung__ring" data-testid="einfuehrung-ring" aria-hidden="true" />
      {schritt.bild && (
        <div key={index} className="seiten-einfuehrung__bild" style={{ '--bild-b': schritt.bild.breite, '--bild-h': schritt.bild.hoehe }}>
          <div className="seiten-einfuehrung__foto">
            <img src={schritt.bild.src} alt={t(schritt.bild.alt)} onLoad={() => setBildDa(index)} />
            {bildDa === index && (
              <button
                type="button"
                className="seiten-einfuehrung__bildstelle"
                data-bildstelle={index}
                aria-label={t('weiter')}
                style={lageImBild(schritt.bild)}
              />
            )}
          </div>
        </div>
      )}
      <div ref={karteRef} className="seiten-einfuehrung__karte" role="dialog" aria-label={t('name')} tabIndex={-1}>
        <div className="seiten-einfuehrung__kopf">
          <p className="seiten-einfuehrung__fortschritt">{t('fortschritt', { schritt: zahl(index + 1), gesamt: zahl(schritte.length) })}</p>
          <Button variant="ghost" className="seiten-einfuehrung__ueberspringen" onClick={() => beende('uebersprungen')}>
            {t('ueberspringen')}
          </Button>
        </div>
        <p className="seiten-einfuehrung__text" aria-live="polite">
          {eigenerSatz ? fuelleText(eigenerSatz, fuerSatz) : t(schritt.text, fuerSatz)}
        </p>
      </div>
    </div>,
    document.body
  );
}
