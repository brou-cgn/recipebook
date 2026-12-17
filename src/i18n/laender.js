/**
 * Länder als Code nach ISO 3166-1 alpha-2 (dazu XK für Kosovo), Namen in der Sprache der App über
 * Intl.DisplayNames. Gespeichert wird nur der Code (etwa das Herkunftsland eines Getränks), damit der Name in
 * jeder Sprache stimmt und sich später danach filtern lässt.
 */
import { localeFuer } from './sprachen';

export const LAENDER_CODES = `
  AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE
  BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD
  CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM
  DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF
  GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU
  ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN
  KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME
  MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA
  NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM
  PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI
  SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK
  TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI
  VN VU WF WS XK YE YT ZA ZM ZW
`.trim().split(/\s+/);

const namenProSprache = new Map();

const anzeigeNamen = (sprache) => {
  const locale = localeFuer(sprache);
  if (!namenProSprache.has(locale)) {
    let namen;
    try {
      namen = typeof Intl.DisplayNames === 'function'
        ? new Intl.DisplayNames([locale], { type: 'region', fallback: 'code' })
        : null;
    } catch {
      namen = null;
    }
    namenProSprache.set(locale, namen);
  }
  return namenProSprache.get(locale);
};

/**
 * Name eines Landes in der Sprache der App; ohne Intl.DisplayNames der Code selbst.
 * @param {string} code - etwa 'DE'
 * @param {string} sprache - 'de', 'en' oder 'fr'
 * @returns {string} leer ohne Code
 */
export function landName(code, sprache) {
  if (typeof code !== 'string' || !code.trim()) return '';
  const wert = code.trim().toUpperCase();
  try {
    return anzeigeNamen(sprache)?.of(wert) || wert;
  } catch {
    return wert;
  }
}

/**
 * Alle Länder für eine Auswahl, nach dem Namen in der Sprache der App sortiert.
 * @param {string} sprache
 * @returns {{code: string, name: string}[]}
 */
export function laenderAuswahl(sprache) {
  const locale = localeFuer(sprache);
  return LAENDER_CODES
    .map((code) => ({ code, name: landName(code, sprache) }))
    .sort((a, b) => a.name.localeCompare(b.name, locale, { sensitivity: 'base' }));
}
