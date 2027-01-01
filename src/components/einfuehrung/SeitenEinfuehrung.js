import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import './SeitenEinfuehrung.css';
import Button from '../Button';
import useDialog from '../../hooks/useDialog';
import { useSprache, useTexte } from '../../contexts/SpracheContext';
import { formatiereZahl } from '../../i18n/format';
import { fuelleText } from '../../i18n/texte';
import einfuehrungTexte from '../../i18n/texte/einfuehrung';
import sperreSeite, { NUR_GEHALTEN, STUMM } from './sperre';

// Abstand des Rahmens zur hervorgehobenen Stelle
const RAND = 8;
// So lange bleibt eine erledigte Stelle stehen, bevor es weitergeht: Man sieht noch, was der eigene Handgriff bewirkt hat
const NACHKLANG_MS = 450;
// So lange wartet ein Schritt auf seine Stelle (ein Fenster geht erst auf, eine Liste lädt noch), dann lässt die Einführung ihn aus
const GEDULD_MS = 2500;
// So lange blendet eine erledigte Stelle aus, bevor es weitergeht: die letzten Augenblicke des Nachklangs. Die Einführung dauert
// dadurch nicht länger. Wie die nächste Stelle einblendet, steht in SeitenEinfuehrung.css (regeln.md R10)
const AUSBLENDEN_MS = 200;
// So oft sieht die Einführung nach, ob ein Fenster offen ist, das nicht zu ihr gehört
const FENSTER_ALLE_MS = 150;
const KARTE_ABSTAND = 16;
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

/** Wo eine feste Leiste der App endet (`kante` 'bottom' der oberen, 'top' der unteren); steht sie nicht da, gilt `sonst` */
function kanteDerLeiste(leiste, kante, sonst, ziel) {
  const el = document.querySelector(leiste);
  return el && !el.contains(ziel) && el.getClientRects().length ? el.getBoundingClientRect()[kante] : sonst;
}

/**
 * Das Rechteck um eine Stelle (mit `bis` auch um alles bis zu einem zweiten Element), mit Rand und nie über den Bildschirm hinaus.
 * Steht die Stelle in einer Liste, die über der Seite liegt (`innerhalb`, das aufgeklappte Menü), endet es an deren Kanten: Neben
 * ihr stünde sonst ein Streifen der Seite darunter scharf im Rahmen.
 */
function rechteckUm(ziel, rand, bis, innerhalb) {
  const a = ziel.getBoundingClientRect();
  let b = a;
  if (bis?.isConnected) {
    const r = bis.getBoundingClientRect();
    // Das zweite Element zieht den Rahmen nicht hinter die untere Leiste: Sie stünde sonst scharf mitten im Rahmen
    const unten = Math.max(a.bottom, Math.min(r.bottom, kanteDerLeiste(LEISTEN.unten, 'top', window.innerHeight, ziel) - rand));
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
 * Liegt die Stelle nicht ganz im Bild, holt die Seite sie dorthin. Was in einer festen Leiste steht, bewegt die Seite nicht.
 * Steht die Stelle in einer Liste, die selbst scrollt (`innerhalb`), scrollt nur die: bis die Stelle samt dem Rand des Rahmens
 * ganz in ihr zu sehen ist. Ein langes Menü schneidet seinen Eintrag sonst an oder zeigt ihn gar nicht.
 */
function holeInsBild(ziel, innerhalb, rand) {
  if (innerhalb) {
    const r = ziel.getBoundingClientRect();
    const liste = innerhalb.getBoundingClientRect();
    const zuHoch = r.top - rand - liste.top;
    const zuTief = r.bottom + rand - liste.bottom;
    const weg = zuHoch < 0 ? zuHoch : Math.max(0, zuTief);
    if (weg) innerhalb.scrollBy?.({ top: weg, behavior: wenigerBewegung() ? 'auto' : 'smooth' });
    return;
  }
  if (window.getComputedStyle(ziel).position === 'fixed') return;
  const r = ziel.getBoundingClientRect();
  const senkrechtDrin = r.top >= kanteDerLeiste(LEISTEN.oben, 'bottom', 0, ziel)
    && r.bottom <= kanteDerLeiste(LEISTEN.unten, 'top', window.innerHeight, ziel);
  const waagerechtDrin = r.left >= 0 && r.right <= window.innerWidth;
  if (senkrechtDrin && waagerechtDrin) return;
  ziel.scrollIntoView?.({
    block: senkrechtDrin ? 'nearest' : 'center',
    inline: waagerechtDrin ? 'nearest' : 'center',
    behavior: wenigerBewegung() ? 'auto' : 'smooth',
  });
}

/** Ist etwas offen, das vorgeht: das Startbild oder ein Fenster, das nicht zum Schritt gehört (eine Rückfrage, die Vorschau eines Rezepts)? */
function gehtEtwasVor(schritt, ziel) {
  if (document.querySelector('.splash-screen')) return true;
  return [...document.querySelectorAll('[aria-modal="true"]')]
    .some((fenster) => !(schritt.fenster && fenster.matches(schritt.fenster)) && !(ziel && fenster.contains(ziel)));
}

const randVon = (schritt) => schritt.rand ?? (schritt.bild ? RAND_IM_BILD : RAND);

/** Wie lange eine erledigte Stelle noch steht: Wo der Handgriff auf der Seite nichts bewirkt hat, nur so lange, wie sie ausblendet */
const nachklangVon = (schritt) => (schritt.bild || schritt.ohneWirkung ? AUSBLENDEN_MS : NACHKLANG_MS);

/** Wo die Stelle im Foto liegt, in Prozent seiner Maße */
function lageImBild({ breite, hoehe, stelle }) {
  const anteil = (wert, von) => `${(wert / von) * 100}%`;
  return { left: anteil(stelle.x, breite), top: anteil(stelle.y, hoehe), width: anteil(stelle.w, breite), height: anteil(stelle.h, hoehe) };
}

/**
 * Führt durch eine Seite der App (Vorhaben Onboarding, docs/vorhaben/onboarding-videos.md): Schritt für Schritt ist eine Stelle der echten
 * Seite hervorgehoben, der Rest ist abgedunkelt und unscharf, und ein Satz sagt, was dort zu tun ist. Weiter geht es erst, wenn der Anwender
 * es selbst getan hat. Bedienen lässt sich nur die hervorgehobene Stelle und „Überspringen“ (und die Meldungsleiste der App, falls
 * gerade eine Meldung steht).
 *
 * Die Handgriffe sind echt: Die Seite sortiert, filtert und speichert wie sonst auch. Die Einführung sieht ihr nur zu und erkennt an der
 * Seite selbst, dass ein Schritt erledigt ist. Deshalb braucht sie keine eigenen Knöpfe und kein eigenes Wissen über die Daten.
 *
 * Von einem Schritt zum nächsten blendet sie über (`data-blende`): Die erledigte Stelle schließt sich, Rahmen und Karte blenden aus,
 * und an der nächsten Stelle blendet alles wieder ein. Der abgedunkelte Grund bleibt dabei stehen. Wer am Gerät weniger Bewegung
 * eingestellt hat, bekommt den Wechsel ohne Blende.
 *
 * Ein Schritt (`schritte`, je Seite in einer eigenen Datei, z. B. kochbuch.js):
 * - `text`: Schlüssel in i18n/texte/einfuehrung.js; `{name}` ist die Beschriftung der Stelle (oder `name(ziel)`). Steht für den
 *   Schritt in den Einstellungen ein eigener Satz in der Sprache des Anwenders, gilt der (`eigeneTexte`).
 * - `ziel()`: das Element, das hervorgehoben wird, oder null, solange es fehlt. Fehlt es länger als `geduld` (Standard 2,5 s), entfällt
 *   der Schritt.
 * - `erledigt(ziel)`: an der Seite abgelesen, in jedem Bild geprüft. Oder `ereignis`: der Name eines Ereignisses an der Stelle
 *   (`change` einer Auswahl, `click` auf einen Knopf); `trifft(element)` grenzt ein, wo in der Stelle es zählt (ein Reiter der Leiste,
 *   nicht der Rand dazwischen). Ein Ereignis zählt auch, wenn es die Stelle selbst wegnimmt (das Kreuz eines Fensters, das sofort
 *   schließt); der Rahmen blendet dann gleich aus.
 * - `verlaesst`: Der Handgriff führt von der Seite weg oder öffnet ein Fenster über ihr (nur mit `ereignis`). Mit ihm ist die
 *   Einführung zu Ende, sofort: Die Seite, auf der sie weiterginge, steht danach nicht mehr da. Nur als letzter Schritt sinnvoll.
 * - `geste`: 'tippen' (Standard), 'wischen' oder 'halten' (langes Drücken). Bei beiden zeigt ein Punkt, was der Finger tut, und ein
 *   kurzer Tipp löst nichts aus.
 *   `richtung` des Punkts: 'rechts' (Standard), 'links' oder 'hoch'.
 * - `bedienbar(ziel)`: das Element, das die Berührung bekommt, wenn es nicht das hervorgehobene ist (ein Symbol unter einer Auswahl).
 * - `bis(ziel)`: ein zweites Element, bis zu dem der Rahmen reicht, oder null. Es zeigt, was der Handgriff davor geöffnet hat (die
 *   Zeitleiste unter ihrer Kachel); bedienen lässt sich weiter nur die Stelle selbst.
 * - `fenster`: Selektor eines Dialogs der App, in dem die Stelle liegt. Jedes andere offene Fenster geht vor: Solange es offen ist,
 *   tritt die Einführung zurück.
 * - `rand`, `rund`: Abstand des Rahmens und ob er ein Kreis ist.
 * - `innerhalb(ziel)`: die Liste, in der die Stelle steht, wenn die Liste über der Seite liegt und selbst scrollt (das aufgeklappte
 *   Menü). Die Einführung holt die Stelle in ihr ganz ins Bild, und der Rahmen reicht nicht über ihre Kanten hinaus.
 * - `ohneWirkung`: Der Tipp auf die Stelle zählt, kommt bei der Seite aber nicht an (nur mit `ereignis: 'click'`), auch nicht als
 *   Berührung oder gehaltener Knopf. So beginnt eine Vorschau an dem Knopf, um den es geht, ohne dass er schon auslöst, und so
 *   zeigt die Einführung einen Knopf, dessen echter Tipp veröffentlichte, aus der App herausführte oder mitten in ihr wegführte
 *   (regeln.md R12).
 * - `bild`: Statt einer Stelle der Seite zeigt der Schritt ein Bildschirmfoto dessen, was außerhalb der App folgt (regeln.md R11):
 *   `{ src, breite, hoehe, alt, stelle: { x, y, w, h } }`, die Maße in Pixeln des Fotos, `alt` ein Schlüssel der Texte. Das Foto
 *   steht scharf über der abgedunkelten Seite, der Rahmen liegt um `stelle`, und ein Tipp darauf führt weiter. Kein `ziel` nötig.
 *   Die Fotos einer Folge lädt Einfuehrung.js, bevor sie beginnt.
 *
 * Nach einem Tipp ohne Wirkung und in einem Foto blendet die Stelle sofort aus: Dort gibt es nichts, was man noch ansehen müsste.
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
  // Was der Takt unten wissen muss, ohne dass React neu zeichnet. `kam`: Ein Tipp ohne Wirkung ist gefallen (die Sperre merkt ihn sich)
  const lauf = useRef({
    index: 0, name: '', ziel: null, innerhalb: null, bedienbar: null, markiert: false, geste: 'tippen', ohneWirkung: false, kam: false,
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
    let offen = wurzel.dataset.blende !== 'zu';
    let ereignisKam = false;
    let lauscht = null;
    let gezeigt = false;
    // Der Handgriff hat die Stelle selbst weggenommen: Es gibt nichts mehr, woran man seine Wirkung ansehen könnte
    let stelleWeg = false;

    const loese = () => {
      if (l.bedienbar && l.markiert) l.bedienbar.removeAttribute('data-zum-dialog');
      l.bedienbar = null;
      l.markiert = false;
    };

    const hoereAuf = () => {
      if (lauscht) window.removeEventListener(lauscht.art, lauscht.merke, true);
      lauscht = null;
    };

    // Zu: Die Stelle ist geschlossen, Rahmen und Karte sind ausgeblendet. Den Übergang zeichnet SeitenEinfuehrung.css
    const blende = (auf) => {
      offen = auf;
      wurzel.dataset.blende = auf ? 'auf' : 'zu';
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
      seit = jetzt;
      fertigAm = 0;
      ereignisKam = false;
      stelleWeg = false;
      setIndex(zu);
    };

    const nimm = (ziel, schritt) => {
      l.ziel = ziel;
      l.geste = schritt.geste || 'tippen';
      l.ohneWirkung = Boolean(schritt.ohneWirkung);
      l.bedienbar = schritt.bedienbar ? schritt.bedienbar(ziel) : ziel;
      // Tab erreicht neben „Überspringen“ auch die Stelle selbst (hooks/useDialog.js)
      l.markiert = !l.bedienbar.hasAttribute('data-zum-dialog');
      if (l.markiert) l.bedienbar.setAttribute('data-zum-dialog', '');
      // In einem Foto führt der Tipp auf die Stelle weiter. Einen Tipp ohne Wirkung sieht nur die Sperre, sie hält ihn an
      const ereignis = schritt.ereignis || (schritt.bild && 'click');
      if (ereignis && !schritt.ohneWirkung) {
        const merke = (ereignis) => {
          if (!l.bedienbar?.contains(ereignis.target) || (schritt.trifft && !schritt.trifft(ereignis.target))) return;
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
      l.innerhalb = schritt.innerhalb?.(ziel) || null;
      // Das Foto steht schon ganz im Bild; die Seite darunter bleibt, wo sie ist
      if (!schritt.bild) holeInsBild(ziel, l.innerhalb, randVon(schritt));
      l.name = schritt.name ? schritt.name(ziel) : ziel.textContent.trim();
      setName(l.name);
      gezeigt = true;
      setSichtbar(true);
    };

    const verfolge = (schritt) => {
      const stelle = rechteckUm(l.ziel, randVon(schritt), schritt.bis?.(l.ziel), l.innerhalb);
      wurzel.style.setProperty('--x', `${stelle.x}px`);
      wurzel.style.setProperty('--y', `${stelle.y}px`);
      wurzel.style.setProperty('--w', `${stelle.w}px`);
      wurzel.style.setProperty('--h', `${stelle.h}px`);
      wurzel.style.setProperty('--r', `${Math.min(rundung, stelle.w / 2, stelle.h / 2)}px`);
      wurzel.dataset.stelle = 'ja';
      // Die Karte steht dort, wo Platz ist; die Bildschirmtastatur zählt nicht zum Platz
      const sicht = window.visualViewport;
      const obenFrei = stelle.y - (sicht?.offsetTop || 0);
      const untenFrei = (sicht ? sicht.offsetTop + sicht.height : window.innerHeight) - (stelle.y + stelle.h);
      const karteHoehe = karteRef.current?.offsetHeight || 0;
      const hoehe = karteHoehe + 2 * KARTE_ABSTAND;
      // Füllt die Stelle den Bildschirm (die Karte im Kochatelier), ist weder über noch unter ihr Platz. Dann steht die Karte der
      // Einführung unten in der Stelle, der Rahmen bleibt um sie herum ganz: Dort verdeckt sie den Text eines Rezepts und nicht
      // sein Bild.
      const fuellt = obenFrei < hoehe && untenFrei < hoehe && stelle.h >= 2 * hoehe;
      wurzel.dataset.lage = (fuellt && 'innen') || (untenFrei >= hoehe || untenFrei >= obenFrei ? 'unten' : 'oben');
      wurzel.style.setProperty('--karte-h', `${karteHoehe}px`);
    };

    // Die Stelle steht da. War sie ausgeblendet, blendet sie ein, sobald die Karte den Satz des Schritts zeigt
    const zeige = (schritt) => {
      verfolge(schritt);
      if (!offen && gezeichnet.current.index === l.index && gezeichnet.current.name === l.name) blende(true);
    };

    const zeichne = (jetzt) => {
      const schritt = schritte[l.index];
      if (seit === null) seit = jetzt;

      if (fertigAm) {
        const nachklang = stelleWeg ? AUSBLENDEN_MS : nachklangVon(schritt);
        if (jetzt - fertigAm >= nachklang) {
          gehe(l.index + 1, jetzt);
          return;
        }
        if (l.ziel?.isConnected) verfolge(schritt);
        // Die letzten Augenblicke blendet die Stelle aus. Nach dem letzten Schritt folgt nichts, wohin es überblendet
        if (offen && jetzt - fertigAm >= nachklang - AUSBLENDEN_MS && l.index + 1 < schritte.length && !wenigerBewegung()) {
          blende(false);
        }
        return;
      }

      if (l.kam) {
        l.kam = false;
        ereignisKam = true;
      }

      // Zuerst, ob der Schritt getan ist: Öffnet der Handgriff selbst ein Fenster (der Such-Knopf die Suche), zählt er, bevor das
      // Fenster unten als fremd gilt. Sonst träte die Einführung zurück und wartete verdeckt hinter der offenen Suche.
      // Ein Ereignis zählt auch, wenn die Stelle mit ihm verschwunden ist: Sonst wartete der Schritt auf ein Kreuz, das es nicht mehr gibt
      if (!tritt && (ereignisKam || (l.ziel?.isConnected && schritt.erledigt?.(l.ziel)))) {
        stelleWeg = !l.ziel?.isConnected;
        if (!stelleWeg) zeige(schritt);
        fertigAm = jetzt;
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
          // Die Wartezeit auf die Stelle beginnt neu, sobald die Einführung wieder dran ist
          if (!vor) seit = jetzt;
        }
      }
      if (tritt) return;

      if (!l.ziel?.isConnected) {
        if (l.ziel) seit = jetzt;
        loese();
        hoereAuf();
        l.ziel = null;
        const ziel = schritt.bild ? wurzel.querySelector(`[data-bildstelle="${l.index}"]`) : schritt.ziel();
        if (!ziel) {
          wurzel.dataset.stelle = 'nein';
          // Verschwindet eine Stelle mitten im Schritt, blendet sie beim Wiederkommen ein wie die eines neuen Schritts
          if (offen && gezeigt && !wenigerBewegung()) blende(false);
          if (jetzt - seit >= (schritt.geduld ?? GEDULD_MS)) gehe(l.index + 1, jetzt);
          return;
        }
        nimm(ziel, schritt);
      }

      zeige(schritt);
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
    };
  }, [schritte, karteRef]);

  useEffect(() => {
    if (!zeigt) return undefined;
    return sperreSeite((ereignis) => {
      if (karteRef.current?.contains(ereignis.target)) return true;
      // Die Meldungsleiste der App gehört zu jedem Dialog (hooks/useDialog.js): „Rückgängig“ und „OK“ bleiben erreichbar, sonst
      // stünde eine Meldung, die bleibt, bis zum Ende über der Einführung
      if (ereignis.target.closest?.('.undo-snackbar')) return true;
      const { bedienbar, geste, ohneWirkung } = lauf.current;
      if (!bedienbar?.contains(ereignis.target)) return false;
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
        <p className="seiten-einfuehrung__fortschritt">{t('fortschritt', { schritt: zahl(index + 1), gesamt: zahl(schritte.length) })}</p>
        <p className="seiten-einfuehrung__text" aria-live="polite">
          {eigenerSatz ? fuelleText(eigenerSatz, fuerSatz) : t(schritt.text, fuerSatz)}
        </p>
        <Button variant="ghost" className="seiten-einfuehrung__ueberspringen" onClick={() => beende('uebersprungen')}>
          {t('ueberspringen')}
        </Button>
      </div>
    </div>,
    document.body
  );
}
