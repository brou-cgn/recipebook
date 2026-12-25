/**
 * Schneiden am Stück (Abendplaner, Paket B, Tracker docs/vorhaben/abendplaner.md): welche Schneidearbeit zusammengehört,
 * in welcher Reihenfolge und wann sie als „am Stück“ gilt. Der Planer strebt es an (entspannen.js) und sagt es im Hinweis
 * `schneiden`; der Prüfer rechnet den Hinweis ohne diese Datei nach (pruefer.js).
 */
import { HEISSE_GERAETE } from '../ablaufprofil/schema';
import { roheGruppen } from '../ablaufprofil/sicherheit';
import { istVorarbeit, tagVon } from './regeln';

/** Reihenfolge am Brett: was roh gegessen wird (Salat, Kräuter, Obst), was noch gart, zuletzt rohes Fleisch und roher Fisch. */
export const KLASSEN = ['frisch', 'garen', 'roh'];

const rangVon = ({ klasse }) => KLASSEN.indexOf(klasse);

/** So lange darf ein Block dauern: alle Arbeit auf die Personen verteilt, mal Faktor; nie kürzer als die längste Arbeit. */
export const blockMinuten = (dauern, personen, faktor) => Math.ceil(Math.max(dauern.reduce((summe, x) => summe + x, 0) / personen * faktor, ...dauern));

/**
 * Was sich am Stück schneiden lässt. Nicht dazu gehört, was danach nicht liegen darf, was vorher noch aufs Feuer oder in den
 * Kühlschrank muss (Braten aufschneiden), und was schon getan ist.
 * @returns {Array<{s: object, klasse: string}>} Abschnitte aus baueModell, auch von Hand festgelegte
 */
export function schneideArbeiten({ abschnitte }) {
  const nachId = new Map(abschnitte.map((s) => [s.id, s]));
  const roh = roheGruppen(abschnitte);
  const danach = new Map(abschnitte.map((s) => [s.id, []]));
  for (const s of abschnitte) for (const id of s.nach) danach.get(id).push(s);
  const wirdHeiss = (s) => danach.get(s.id).some((x) => (HEISSE_GERAETE.includes(x.geraet) && !x.waermt) || x.heissWeiter || wirdHeiss(x));
  const klasse = (s) => {
    if (roh[s.id].some((gruppe) => gruppe !== 'ei')) return 'roh';
    return s.heissWeiter || wirdHeiss(s) ? 'garen' : 'frisch';
  };
  const nurHandarbeitDavor = (s) => s.nach.map((id) => nachId.get(id))
    .every((x) => x.getan || (x.person && !HEISSE_GERAETE.includes(x.geraet) && !x.heissWeiter && nurHandarbeitDavor(x)));
  return abschnitte
    .filter((s) => s.schneiden && !s.getan && istVorarbeit(s) && nurHandarbeitDavor(s))
    .map((s) => ({ s, klasse: klasse(s) }));
}

/** Paare „a beginnt nicht nach b“ für eine Reihenfolge aus `regeln.schneideStufen` */
export function reihenfolge(arbeiten, ordnung) {
  const rang = (arbeit) => (ordnung === 'nach_art' ? rangVon(arbeit) : Number(ordnung === 'rohes_zuletzt' && arbeit.klasse === 'roh'));
  return arbeiten.flatMap((a) => arbeiten.filter((b) => rang(a) < rang(b)).map((b) => [a.s.id, b.s.id]));
}

const spanne = (liste) => ({ ab: Math.min(...liste.map(({ von }) => von)), bis: Math.max(...liste.map(({ frei }) => frei)) });

/**
 * Ein Hinweis je Tag, an dem das Schneiden am Stück liegt. Was jemand selbst auf eine Uhrzeit gelegt hat, zieht den Block
 * nicht mit; berührt es ihn, gehört es dazu.
 * @param {Map<string, {von: number, bis: number, frei: number}>} zeiten - `frei`: Ende samt Puffer
 * @returns {Array<{art: 'schneiden', von: number, bis: number, ordnung?: string, schritte: Array<object>}>} `ordnung`: `nach_art`,
 *   wenn die Klassen der Reihe nach beginnen, `rohes_zuletzt`, wenn wenigstens Rohes zuletzt beginnt
 */
export function schneideHinweise(modell, regeln, zeiten) {
  const arbeiten = schneideArbeiten(modell).map((x) => ({ ...x, ...zeiten.get(x.s.id) })).sort((a, b) => a.von - b.von || rangVon(a) - rangVon(b));
  const faktor = Math.max(...regeln.schneideStufen.flatMap(({ faktoren }) => faktoren));
  return [...new Set(arbeiten.map(({ von }) => tagVon(von)))].flatMap((tag) => {
    const lose = arbeiten.filter(({ s, von }) => tagVon(von) === tag && !Number.isFinite(s.fest));
    const { ab, bis } = spanne(lose);
    const dabei = arbeiten.filter((x) => lose.includes(x) || (x.von <= bis && x.frei >= ab));
    const block = spanne(dabei);
    if (dabei.length < 2 || block.bis - block.ab > blockMinuten(dabei.map(({ von, frei }) => frei - von), regeln.personen, faktor)) return [];
    const beginn = new Map(dabei.map(({ s, von }) => [s.id, von]));
    const ordnung = ['nach_art', 'rohes_zuletzt'].find((art) => {
      const paare = reihenfolge(dabei, art);
      return (art === 'nach_art' || paare.length > 0) && paare.every(([a, b]) => beginn.get(a) <= beginn.get(b));
    });
    return [{
      art: 'schneiden', von: block.ab, bis: Math.max(...dabei.map((x) => x.bis)), ...(ordnung ? { ordnung } : {}),
      schritte: dabei.map(({ s: { gang, gericht, abschnitt }, klasse }) => ({ gang, gericht, abschnitt, klasse })),
    }];
  });
}
