/**
 * Was hilft, wenn das Menü nicht aufgeht? Probiert kleine Änderungen durch und nennt nur die, mit denen der Planer
 * wirklich einen Plan findet. Eigener Aufruf nach `planeAblauf`: So steht die Absage sofort da, die Auswege folgen.
 */
import { baueModell, brauchtRezepte } from './modell';
import { planeAblauf } from './planer';
import { kommtMitAufVortag, regelnMit } from './regeln';
import { sucheInAnlaeufen } from './suche';

// Ein Versuch soll schnell Ja sagen; was nach so vielen kurzen Anläufen offen bleibt, wird nicht angeboten. Der
// Planer selbst macht mindestens dieselben, findet also jeden Plan wieder.
const ANLAEUFE_JE_VERSUCH = 3;
// Für alle Versuche zusammen, damit es auch bei einem schwierigen Menü nicht lange dauert; der Aufbau zählt mit.
const KNOTEN_GESAMT = 5000;
const KNOTEN_AUFBAU = 20;
const SPAETER_SCHRITT = 5;

const istGericht = (a, b) => a.gang === b.gang && a.gericht === b.gericht;

/** Setzt einen Schritt in die Eingabe des Planers um. */
function wende(eingabe, schritt) {
  const jeGericht = (aendere) => ({
    ...eingabe,
    gaenge: eingabe.gaenge.map((gang) => ({
      ...gang,
      gerichte: (gang.gerichte || []).flatMap((gericht) => aendere(gericht, { gang: gang.id, gericht: gericht.id })),
    })),
    ...(eingabe.verlinkt ? { verlinkt: eingabe.verlinkt.flatMap((rezept) => aendere(rezept, { gang: null, gericht: rezept.id })) } : {}),
  });
  const setze = (neu) => jeGericht((gericht, wer) => (schritt.gerichte.some((x) => istGericht(x, wer)) ? { ...gericht, ...neu } : gericht));
  switch (schritt.art) {
    case 'vorher':
      return setze({ vorher: true });
    case 'am_selben_tag':
      return setze({ vortag: false });
    case 'tauschen':
      return jeGericht((gericht, wer) => (istGericht(schritt, wer) ? [] : gericht));
    case 'gang_spaeter': {
      // Was danach kommt, rückt mit, sonst fehlt die Zeit dort.
      const ab = eingabe.gaenge.find((gang) => gang.id === schritt.gang).beginn;
      return { ...eingabe, gaenge: eingabe.gaenge.map((gang) => (gang.beginn >= ab ? { ...gang, beginn: gang.beginn + schritt.minuten } : gang)) };
    }
    case 'zu_zweit':
      return { ...eingabe, regeln: { ...eingabe.regeln, personen: schritt.personen } };
    case 'frueher_anfangen':
      return { ...eingabe, fruehestens: undefined };
    default:
      return eingabe;
  }
}

const istLeer = ({ gaenge }) => gaenge.every((gang) => !gang.gerichte?.length);

/** Schneller Blick mit allen Ausnahmen, ohne Puffer und ohne Prüfer; die kommen erst, bevor etwas angeboten wird. */
function gehtAuf(eingabe, vorrat) {
  if (istLeer(eingabe)) return true;
  if (vorrat.knoten <= 0) return false;
  const regeln = { ...regelnMit(eingabe.regeln), pufferAnteil: 0 };
  const modell = baueModell(eingabe, regeln);
  if (modell.fehler) return false;
  const folie = new Set(modell.abschnitte.filter((s) => s.folieMoeglich).map((s) => s.id));
  const locker = new Set(modell.abschnitte.map((s) => s.id));
  const { zeiten, knoten } = sucheInAnlaeufen(modell, regeln, { folie, locker, anlaeufe: ANLAEUFE_JE_VERSUCH });
  vorrat.knoten -= knoten + KNOTEN_AUFBAU;
  return Boolean(zeiten);
}

/** Die kleinste Verschiebung eines Gangs, mit der es aufgeht; null, wenn keine reicht. */
function kleinsteVerschiebung(eingabe, gang, hoechstens, vorrat) {
  const geht = (minuten) => gehtAuf(wende(eingabe, { art: 'gang_spaeter', gang, minuten }), vorrat);
  const stufen = Math.floor(hoechstens / SPAETER_SCHRITT);
  if (stufen < 1) return null;
  // Meist gilt: Geht es mit einer Verschiebung, dann auch mit einer größeren. Halbieren spart Versuche.
  let bis = [Math.ceil(stufen / 4), Math.ceil(stufen / 2), stufen].find((stufe) => geht(stufe * SPAETER_SCHRITT));
  if (!bis) return null;
  for (let von = 0; bis - von > 1;) {
    const mitte = Math.floor((von + bis) / 2);
    if (geht(mitte * SPAETER_SCHRITT)) bis = mitte;
    else von = mitte;
  }
  return bis * SPAETER_SCHRITT;
}

/**
 * @param {object} eingabe - dieselbe wie bei planeAblauf
 * @param {{konflikte?: Array<object>}} [absage] - Antwort von planeAblauf; ohne Gründe kommt jedes Gericht infrage
 * @returns {Array<{schritte: Array<object>, eingabe: object}>} nachgerechnete Auswege, der kleinste Eingriff zuerst.
 *   Schritte: `am_selben_tag` {gerichte} (nimmt „am Vortag kochen“ zurück), `vorher` {gerichte}, `frueher_anfangen` {ab}, `gang_spaeter` {gang, minuten, beginn}, `zu_zweit`
 *   {personen}, `tauschen` {gang, gericht}. Ein verlinktes Rezept steht in `gerichte` mit `gang` null. Zwei Schritte stehen nur zusammen, wenn keiner allein reicht.
 *   `eingabe` geht so in planeAblauf. Bei `tauschen` heißt das: Der Rest geht ohne dieses Gericht auf; was
 *   stattdessen kommt, muss neu gerechnet werden.
 */
export function findeAuswege(eingabe, absage = {}) {
  const regeln = regelnMit(eingabe.regeln);
  if (baueModell(eingabe, regeln).fehler) return [];
  const konflikte = absage.konflikte || [];
  const vorrat = { knoten: KNOTEN_GESAMT };
  const alle = eingabe.gaenge.flatMap((gang) => (gang.gerichte || []).map((gericht) => ({ gang: gang.id, gericht: gericht.id, daten: gericht })));
  const beteiligt = konflikte.length > 0 ? alle.filter((x) => konflikte.some((k) => k.gerichte.some((y) => istGericht(x, y)))) : alle;
  const nurWer = ({ gang, gericht }) => ({ gang, gericht });

  // Jeder Grund muss verschwinden. Scheitert schon das kleine Teilmenü eines Grundes, braucht es das ganze nicht.
  const nurGrund = ({ gaenge, ...rest }, konflikt) => ({
    ...rest,
    gaenge: gaenge.map((gang) => ({ ...gang, gerichte: (gang.gerichte || []).filter((x) => konflikt.gerichte.some((y) => istGericht(y, { gang: gang.id, gericht: x.id }))) })),
  });
  const reicht = (schritte) => {
    const neu = schritte.reduce(wende, eingabe);
    return konflikte.every((konflikt) => gehtAuf(nurGrund(neu, konflikt), vorrat)) && gehtAuf(neu, vorrat);
  };
  const spaeter = (davor) => {
    const start = davor.reduce(wende, eingabe);
    const moeglich = eingabe.gaenge
      .map((gang) => ({ gang, minuten: kleinsteVerschiebung(start, gang.id, regeln.spaeterHoechstensMinuten, vorrat) }))
      .filter(({ minuten }) => minuten !== null)
      // Gleich viel später: lieber der spätere Gang, dann verschiebt sich weniger.
      .sort((a, b) => a.minuten - b.minuten || b.gang.beginn - a.gang.beginn);
    return moeglich.slice(0, 1).map(({ gang, minuten }) => ({ art: 'gang_spaeter', gang: gang.id, minuten, beginn: gang.beginn + minuten }));
  };

  const verlinkt = (eingabe.verlinkt || [])
    .filter(({ id }) => beteiligt.some(({ daten }) => brauchtRezepte(daten, eingabe.verlinkt).has(id)))
    .map((daten) => ({ gang: null, gericht: daten.id, daten }));
  /** Erst jedes für sich, dann alle zusammen */
  const einzelnUndAlle = (art, liste) => [
    ...liste.map((x) => ({ art, gerichte: [nurWer(x)] })),
    ...(liste.length > 1 ? [{ art, gerichte: liste.map(nurWer) }] : []),
  ];
  const amVortag = [...beteiligt, ...verlinkt].filter(({ daten }) => daten.vortag);
  const vorbereitbar = [...beteiligt, ...verlinkt].filter(({ daten }) => !daten.vorher && !daten.vortag && daten.abschnitte.some(kommtMitAufVortag));
  const helfer = { art: 'zu_zweit', personen: regeln.personen + 1 };
  const tausch = beteiligt.map((x) => ({ art: 'tauschen', ...nurWer(x) }));

  const auswege = [];
  /** Bietet an, was der Planer samt Prüfer bestätigt. */
  const nimm = (schritte) => {
    const neu = schritte.reduce(wende, eingabe);
    // Puffer und Wünsche gibt es nur, wo Platz ist: Ob es aufgeht, hängt nicht daran.
    if (!istLeer(neu) && !planeAblauf({ ...neu, regeln: { ...neu.regeln, pufferAnteil: 0, vorarbeitFertigMinuten: 0, entspannt: false } }).ok) return false;
    auswege.push({ schritte, eingabe: neu });
    return true;
  };
  const ersterVon = (liste) => liste.some((schritte) => reicht(schritte) && nimm(schritte));

  ersterVon(einzelnUndAlle('am_selben_tag', amVortag).map((schritt) => [schritt]));
  ersterVon(einzelnUndAlle('vorher', vorbereitbar).map((schritt) => [schritt]));
  if (Number.isFinite(eingabe.fruehestens) && reicht([{ art: 'frueher_anfangen' }])) {
    const plan = planeAblauf(wende(eingabe, { art: 'frueher_anfangen' }));
    if (plan.ok) nimm([{ art: 'frueher_anfangen', ab: plan.zeilen[0].von }]);
  }
  spaeter([]).forEach((schritt) => nimm([schritt]));
  if (reicht([helfer])) nimm([helfer]);
  for (const schritt of tausch) if (reicht([schritt])) nimm([schritt]);
  if (auswege.length > 0) return auswege;

  // Keiner allein: zwei zusammen, von jeder Art höchstens ein Vorschlag.
  spaeter([helfer]).forEach((schritt) => nimm([helfer, schritt]));
  ersterVon(tausch.map((schritt) => [helfer, schritt]));
  ersterVon(tausch.flatMap((a, i) => tausch.slice(i + 1).map((b) => [a, b])));
  return auswege;
}
