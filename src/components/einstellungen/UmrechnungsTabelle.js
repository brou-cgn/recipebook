import { useState } from 'react';
import holeEintragZurueck from '../../utils/holeEintragZurueck';
import Button from '../Button';
import DeleteRowButton from '../DeleteRowButton';

const LEER = { ingredient: '', unit: '', grams: '', milliliters: '' };
const FELDER = Object.keys(LEER);

const kennung = (text) => text.toLowerCase()
  .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const nachZutat = (a, b) => (a.ingredient || '').localeCompare(b.ingredient || '', undefined, { sensitivity: 'base' });

/**
 * Abschnitt „Umrechnungstabelle“: wie viel Gramm oder Milliliter eine Einheit einer Zutat hat.
 * @param {Function} props.meldeGeloescht - notifyDeleted aus useUndoableDelete
 */
export default function UmrechnungsTabelle({ werte, setWerte, meldeGeloescht }) {
  const [neu, setNeu] = useState(LEER);
  const eintraege = werte.conversionTable || [];
  const aendere = (aendereListe) => setWerte((bisher) => ({ ...bisher, conversionTable: aendereListe(bisher.conversionTable || []) }));

  const fuegeHinzu = () => {
    const eintrag = Object.fromEntries(FELDER.map((feld) => [feld, neu[feld].trim()]));
    if (!eintrag.ingredient || !eintrag.unit) return;
    const id = `${kennung(eintrag.ingredient)}-${kennung(eintrag.unit)}-${Date.now()}`;
    aendere((liste) => [...liste, { id, ...eintrag }]);
    setNeu(LEER);
  };
  const loesche = (eintrag) => {
    const index = eintraege.indexOf(eintrag);
    aendere((liste) => liste.filter(({ id }) => id !== eintrag.id));
    meldeGeloescht({
      id: `conversion:${eintrag.id}`,
      name: `${eintrag.ingredient} (${eintrag.unit})`,
      undo: () => aendere((liste) => holeEintragZurueck(liste, eintrag, index)),
    });
  };

  return (
    <div className="settings-section">
      <h3>Umrechnungstabelle</h3>
      <p className="section-description">
        Lege Umrechnungswerte für Zutaten fest. Die Tabelle gibt an, wie viel Gramm (g) oder Milliliter (ml) eine Einheit einer Zutat entspricht.
      </p>
      <div className="conversion-table-container">
        <table className="conversion-table">
          <thead>
            <tr>
              <th>Zutat</th>
              <th>Einheit</th>
              <th>In g</th>
              <th>In ml</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {eintraege.toSorted(nachZutat).map((eintrag) => (
              <tr key={eintrag.id} className={eintrag.grams?.trim() || eintrag.milliliters?.trim() ? '' : 'conversion-row-no-values'}>
                {FELDER.map((feld) => (
                  <td key={feld}>
                    <input
                      type="text"
                      value={eintrag[feld]}
                      onChange={(e) => aendere((liste) => liste.map((zeile) => (zeile.id === eintrag.id ? { ...zeile, [feld]: e.target.value } : zeile)))}
                      className="conversion-table-input"
                      placeholder={feld === 'grams' || feld === 'milliliters' ? '–' : undefined}
                    />
                  </td>
                ))}
                <td>
                  <DeleteRowButton itemName={`${eintrag.ingredient} (${eintrag.unit})`} onClick={() => loesche(eintrag)} />
                </td>
              </tr>
            ))}
            <tr className="conversion-table-new-row">
              {FELDER.map((feld) => (
                <td key={feld}>
                  <input
                    type="text"
                    value={neu[feld]}
                    onChange={(e) => setNeu({ ...neu, [feld]: e.target.value })}
                    onKeyDown={(e) => e.key === 'Enter' && fuegeHinzu()}
                    placeholder={{ ingredient: 'Zutat...', unit: 'Einheit...' }[feld] || '–'}
                    className="conversion-table-input"
                  />
                </td>
              ))}
              <td>
                <Button onClick={fuegeHinzu} title="Hinzufügen" aria-label="Hinzufügen">+</Button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
