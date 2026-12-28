const titel = ({ title, id }) => title || id;

/**
 * Tabelle mit einem Rezept je Zeile und der Anzahl darunter.
 * @param {string} props.leer - Text, wenn es keine Rezepte gibt
 * @param {string} props.gesamt - was hinter der Anzahl steht, etwa „Rezepte ohne Link“
 * @param {Function} [props.onOeffne] - macht den Titel zum Knopf, der das Rezept öffnet
 * @param {{titel: string, zeige: Function}} [props.zeitpunkt] - Spalte zwischen Titel und Aktion
 * @param {(rezept: Object) => React.ReactNode} props.aktion - Inhalt der Spalte „Aktion“
 */
export default function RezeptTabelle({ rezepte, leer, gesamt, onOeffne, zeitpunkt, aktion }) {
  if (rezepte.length === 0) return <div className="app-calls-empty">{leer}</div>;
  return (
    <>
      <div className="app-calls-table-container">
        <table className="app-calls-table">
          <thead>
            <tr>
              <th>Rezept</th>
              {zeitpunkt && <th>{zeitpunkt.titel}</th>}
              <th>Aktion</th>
            </tr>
          </thead>
          <tbody>
            {rezepte.map((rezept) => (
              <tr key={rezept.id}>
                <td>
                  {onOeffne ? (
                    <button type="button" className="app-calls-recipe-link-btn" onClick={() => onOeffne(rezept)}>
                      {titel(rezept)}
                    </button>
                  ) : titel(rezept)}
                </td>
                {zeitpunkt && <td className="app-calls-calc-duration">{zeitpunkt.zeige(rezept) || '—'}</td>}
                <td>{aktion(rezept)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="app-calls-stats">
        Gesamt: <strong>{rezepte.length}</strong> {gesamt}
      </div>
    </>
  );
}
