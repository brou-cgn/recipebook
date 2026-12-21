import React, { useEffect, useMemo, useState } from 'react';
import { getNutzungTage } from '../utils/nutzungFirestore';
import {
  ZEILEN,
  berlinTag,
  tagesSpalten,
  wertInSpalte,
  wochenSpalten,
} from '../utils/nutzungTage';
import './NutzungTabelle.css';

const ANSICHTEN = [
  { wert: 'wochen', label: 'Wochen' },
  { wert: 'tage', label: 'Tage' },
];

const uhrzeit = (datum) => datum.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' });

/** Zeile „Nachtlauf“: ob und wann gerechnet wurde, damit Lücken auffallen. */
function nachtlaufText(spalte, ansicht) {
  if (ansicht === 'tage') {
    if (spalte.tageGerechnet === 0) return 'fehlt';
    return spalte.berechnetAm ? uhrzeit(spalte.berechnetAm) : 'ja';
  }
  return `${spalte.tageGerechnet} von ${spalte.tageGesamt}`;
}

/**
 * Nutzungszähler im Küchenbetrieb, nur für Admins und Moderatoren (Fahrplan zum Abendplaner, Paket 5, PR 2).
 * Summen über alle Mitglieder je Woche oder Tag, aus nutzungTage; keine Namen.
 */
function NutzungTabelle() {
  const [ansicht, setAnsicht] = useState('wochen');
  const [stand, setStand] = useState({ laedt: true, fehler: false, tage: [] });

  useEffect(() => {
    let aktiv = true;
    getNutzungTage()
      .then((tage) => { if (aktiv) setStand({ laedt: false, fehler: false, tage }); })
      .catch((error) => {
        console.error('Nutzungszähler konnten nicht geladen werden:', error);
        if (aktiv) setStand({ laedt: false, fehler: true, tage: [] });
      });
    return () => { aktiv = false; };
  }, []);

  const spalten = useMemo(() => {
    const heute = berlinTag(new Date());
    return ansicht === 'tage' ? tagesSpalten(stand.tage, heute) : wochenSpalten(stand.tage, heute);
  }, [ansicht, stand.tage]);

  const gruppen = useMemo(() => {
    const liste = [];
    ZEILEN.forEach((zeile) => {
      const letzte = liste[liste.length - 1];
      if (letzte && letzte.name === zeile.gruppe) letzte.zeilen.push(zeile);
      else liste.push({ name: zeile.gruppe, zeilen: [zeile] });
    });
    return liste;
  }, []);

  return (
    <div className="nutzung">
      <p className="app-calls-info-text">
        Summen über alle Mitglieder, ohne Namen. Ein nächtlicher Job rechnet jede Nacht die letzten sieben Tage
        neu, weil Einträge im Kochtagebuch oft nachträglich kommen. „Gekocht“ sieht er nur, wenn jemand
        „Heute gekocht“ einträgt; die Zahl ist also eine Untergrenze. „Mitglieder“ zählt verschiedene Personen
        in den sieben Tagen bis zum Ende der Spalte. Importfehler protokollieren alle Importwege erst seit dem
        21.12.2026; davor steht dort 0.
      </p>
      <div className="nutzung-ansicht" role="radiogroup" aria-label="Ansicht">
        {ANSICHTEN.map((option) => (
          <button
            key={option.wert}
            type="button"
            role="radio"
            aria-checked={ansicht === option.wert}
            className={`nutzung-ansicht-knopf${ansicht === option.wert ? ' is-aktiv' : ''}`}
            onClick={() => setAnsicht(option.wert)}
          >
            {option.label}
          </button>
        ))}
      </div>
      {stand.laedt ? (
        <p className="app-calls-empty">Zähler werden geladen …</p>
      ) : stand.fehler ? (
        <p className="app-calls-empty" role="alert">Die Zähler konnten nicht geladen werden.</p>
      ) : stand.tage.length === 0 ? (
        <p className="app-calls-empty">Noch keine Zähler. Der erste Lauf ist in der Nacht nach dem Deploy.</p>
      ) : (
        <div className="app-calls-table-container">
          <table className="app-calls-table nutzung-tabelle">
            <thead>
              <tr>
                <th scope="col">Kennzahl</th>
                {spalten.map((spalte) => (
                  <th key={spalte.schluessel} scope="col" className="nutzung-zahl">
                    <span className="nutzung-spalte-titel">{spalte.titel}</span>
                    <span className="nutzung-spalte-untertitel">{spalte.untertitel}</span>
                  </th>
                ))}
              </tr>
            </thead>
            {gruppen.map((gruppe) => (
              <tbody key={gruppe.name}>
                <tr className="nutzung-gruppe">
                  <th scope="rowgroup" colSpan={spalten.length + 1}><span>{gruppe.name}</span></th>
                </tr>
                {gruppe.zeilen.map((zeile) => (
                  <tr key={zeile.label}>
                    <th scope="row" className={zeile.eingerueckt ? 'nutzung-eingerueckt' : undefined}>{zeile.label}</th>
                    {spalten.map((spalte) => {
                      const wert = wertInSpalte(zeile, spalte);
                      return (
                        <td key={spalte.schluessel} className="nutzung-zahl">{wert === null ? '–' : wert}</td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            ))}
            <tbody>
              <tr className="nutzung-gruppe">
                <th scope="rowgroup" colSpan={spalten.length + 1}><span>Nachtlauf</span></th>
              </tr>
              <tr>
                <th scope="row">{ansicht === 'tage' ? 'gerechnet um' : 'Tage gerechnet'}</th>
                {spalten.map((spalte) => {
                  const fehlt = spalte.tageGerechnet < spalte.tageGesamt;
                  return (
                    <td key={spalte.schluessel} className={`nutzung-zahl${fehlt ? ' nutzung-fehlt' : ''}`}>
                      {nachtlaufText(spalte, ansicht)}
                    </td>
                  );
                })}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default NutzungTabelle;
