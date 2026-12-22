/**
 * Kurzschreibweise für Ablaufprofile in Tests: `ab('k3', 'Kartoffeln backen', 25, 'ofen200', ['k1', 'k2'], 0)`.
 * Mit Händen heißt das Gerät `hand` oder `hand+herd`; `ofen200`, `umluft180`, `grill250` (Grillfunktion des
 * Ofens), `ofenaus`, `herd`, `grill` (im Freien), `pizzaofen`, `kalt` und `ruht` laufen allein.
 */
const HEIZART = { ofen: 'ober_unterhitze', umluft: 'umluft', grill: 'grill' };

export function ab(id, text, minuten, wo, nach, wartetHoechstens, mehr = {}) {
  const haende = wo.startsWith('hand');
  const geraet = wo.replace(/^hand\+?/, '');
  const [, art, grad] = /^(ofen|umluft|grill)(\d+)$/.exec(geraet) || [];
  return {
    id,
    kurz: { de: text, en: text, fr: text },
    schritte: [1],
    minuten,
    haende,
    betreuung: haende ? 'dauernd' : 'keine',
    geraet: { ofenaus: 'ofen', herd: 'herd', grill: 'grill', pizzaofen: 'pizzaofen', kalt: 'kuehlschrank' }[geraet] || (art ? 'ofen' : 'keins'),
    grad: grad ? Number(grad) : null,
    heizart: art ? HEIZART[art] : null,
    nach,
    rezepte: [],
    wartetHoechstens,
    vorab: false,
    griffStart: null,
    griffEnde: null,
    empfindlich: [],
    quelle: 'geschaetzt',
    ...mehr,
  };
}

export const gericht = (id, abschnitte, portionen = 4) => ({ id, abschnitte, portionen, portionenBasis: 4 });

/** „19:30“ → Minuten seit Mitternacht */
export const uhr = (zeit) => {
  const [stunden, minuten] = zeit.split(':').map(Number);
  return stunden * 60 + minuten;
};
