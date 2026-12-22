/**
 * Texte zum Ablauf im Menü (Abendplaner Paket 10, Tracker docs/vorhaben/abendplaner.md): Uhrzeit je Gang
 * (src/components/GangZeiten.js). Aufbau und Regeln: src/i18n/texte.js.
 */
// Geschütztes Leerzeichen: im Französischen vor : ? ! ;
const NBSP = '\u00a0';

export default {
  de: {
    uhr: '{zeit} Uhr',
    festlegen: 'Uhrzeiten festlegen',
    zeitFehlt: 'Uhrzeit fehlt',
    aendern: 'Uhrzeit ändern: {gang}, {zeit}',
    titel: 'Wann kommt welcher Gang?',
    uhrzeitFuer: 'Uhrzeit für {gang}',
    naechsterTag: 'am nächsten Tag',
    ausEvent: 'Vorschlag aus dem Event: Ankunft {zeit}, dann {bisErster} Minuten bis zum ersten Gang und {jeGang} Minuten je Gang.',
    erklaerung: 'Änderst du einen Gang, rücken die späteren mit.',
    vomEvent: 'Vom Event übernehmen (Ankunft {zeit})',
    datumWeichtAb: 'Das Event ist am {event}, das Menü am {menue}.',
    reihenfolge: '{gang} liegt vor dem Gang davor. Stimmt die Uhrzeit?',
    unvollstaendig: 'Gib jedem Gang eine Uhrzeit.',
    fehlerSpeichern: 'Die Uhrzeiten konnten nicht gespeichert werden.',
  },
  en: {
    uhr: '{zeit}',
    festlegen: 'Set times',
    zeitFehlt: 'No time yet',
    aendern: 'Change time: {gang}, {zeit}',
    titel: 'When is each course served?',
    uhrzeitFuer: 'Time for {gang}',
    naechsterTag: 'the next day',
    ausEvent: 'Suggested from the event: arrival at {zeit}, then {bisErster} minutes until the first course and {jeGang} minutes per course.',
    erklaerung: 'When you change a course, the later ones move with it.',
    vomEvent: 'Use event time (arrival {zeit})',
    datumWeichtAb: 'The event is on {event}, the menu on {menue}.',
    reihenfolge: '{gang} comes before the previous course. Is the time right?',
    unvollstaendig: 'Give every course a time.',
    fehlerSpeichern: 'The times could not be saved.',
  },
  fr: {
    uhr: '{zeit}',
    festlegen: 'Fixer les horaires',
    zeitFehlt: 'Pas encore d’heure',
    aendern: `Modifier l’heure${NBSP}: {gang}, {zeit}`,
    titel: `Quand sers-tu chaque plat${NBSP}?`,
    uhrzeitFuer: 'Heure pour {gang}',
    naechsterTag: 'le lendemain',
    ausEvent: `Proposé d’après l’événement${NBSP}: arrivée à {zeit}, puis {bisErster} minutes jusqu’au premier plat et {jeGang} minutes par plat.`,
    erklaerung: 'Si tu changes un plat, les suivants se décalent aussi.',
    vomEvent: 'Reprendre l’heure de l’événement (arrivée à {zeit})',
    datumWeichtAb: 'L’événement est le {event}, le menu le {menue}.',
    reihenfolge: `{gang} passe avant le plat précédent. L’heure est-elle correcte${NBSP}?`,
    unvollstaendig: 'Donne une heure à chaque plat.',
    fehlerSpeichern: 'Les horaires n’ont pas pu être enregistrés.',
  },
};
