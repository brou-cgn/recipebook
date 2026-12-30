import Button from '../Button';
import StarIcon from '../icons/StarIcon';
import { TextFeld, ZahlFeld } from './EinstellungsFelder';

/** Einstellungen › Kochatelier (nur Admins). */
export default function KochatelierTab({ werte, setze, onSave, speichert }) {
  const felder = { werte, setze };
  const gueltigkeit = {
    ...felder,
    label: 'Gültigkeitsdauer (Tage):',
    min: 1,
    leer: '∞ permanent',
    hinweis: 'Nach X Tagen erscheint das Rezept wieder im Stack. Leer = kein Ablaufdatum.',
  };
  const prozent = { ...felder, min: 0, max: 100 };
  return (
    <>
      <div className="settings-tab-header">
        <h2>Kochatelier</h2>
      </div>
      <div className="settings-section">
        <h3>Kochatelier – Status-Gültigkeitsdauer</h3>
        <p className="section-description">
          Konfigurieren Sie, wie lange ein Rezept nach dem Swipen in einer privaten Liste den jeweiligen Status behält. Leeres Feld bedeutet: Status bleibt permanent erhalten.
        </p>
        <div className="sort-settings-grid">
          <div className="sort-settings-group">
            <h4><StarIcon /> Kandidat</h4>
            <ZahlFeld {...gueltigkeit} feld="statusValidityDaysKandidat" />
          </div>
          <div className="sort-settings-group">
            <h4>Geparkt</h4>
            <ZahlFeld {...gueltigkeit} feld="statusValidityDaysGeparkt" />
          </div>
          <div className="sort-settings-group">
            <h4>Archiv</h4>
            <ZahlFeld {...gueltigkeit} feld="statusValidityDaysArchiv" />
          </div>
        </div>
      </div>

      <div className="settings-section">
        <h3>Kochatelier – Gemeinsame Statusermittlung</h3>
        <p className="section-description">
          Konfigurieren Sie die Grenzwerte für die gemeinsame Statusermittlung in interaktiven Listen mit mehreren Mitgliedern. Fehlt der Swipe eines Mitglieds, wird dieser als "Kandidaten"-Swipe gewertet.
        </p>
        <div className="sort-settings-grid">
          <div className="sort-settings-group">
            <h4><StarIcon /> Kandidat</h4>
            <ZahlFeld
              {...prozent}
              feld="groupThresholdKandidatMinKandidat"
              label="Minimum Kandidaten-Swipes (%):"
              hinweis={'Ein Rezept gilt als gemeinsamer Kandidat, wenn mindestens X % der Mitglieder "Kandidat" geswipet haben.'}
            />
            <ZahlFeld
              {...prozent}
              feld="groupThresholdKandidatMaxArchiv"
              label="Maximum Archiv-Swipes (%):"
              hinweis={'Ein Rezept gilt als gemeinsamer Kandidat, wenn höchstens Y % der Mitglieder "Archiv" geswipet haben.'}
            />
          </div>
          <div className="sort-settings-group">
            <h4>Archiv</h4>
            <ZahlFeld
              {...prozent}
              feld="groupThresholdArchivMinArchiv"
              label="Minimum Archiv-Swipes (%):"
              hinweis={'Ein Rezept wird gemeinsam archiviert, wenn mindestens X % der Mitglieder "Archiv" geswipet haben.'}
            />
            <ZahlFeld
              {...prozent}
              feld="groupThresholdArchivMaxKandidat"
              label="Maximum Kandidaten-Swipes (%):"
              hinweis={'Ein Rezept wird gemeinsam archiviert, wenn höchstens Y % der Mitglieder "Kandidat" geswipet haben.'}
            />
          </div>
        </div>
      </div>

      <div className="settings-section">
        <h3>Kochatelier – Maximale Kandidaten-Schwelle</h3>
        <p className="section-description">
          Steuern Sie, wann der Swipe-Stapel automatisch beendet wird. Sobald der Kandidaten-Score S den Grenzwert erreicht oder überschreitet, wird der Stapel abgeschlossen.
          Der Score berechnet sich als S&nbsp;=&nbsp;∑&nbsp;1/(1+n<sub>i</sub>), wobei n<sub>i</sub> die Anzahl der offenen Votings des i-ten Rezepts ist.
          Mehr gemeinsame Kandidaten als der Grenzwert zeigt das Kochatelier auch nicht an.
          Leeres Feld bedeutet: kein automatischer Abbruch, und alle gemeinsamen Kandidaten erscheinen.
        </p>
        <div className="sort-settings-grid">
          <div className="sort-settings-group">
            <ZahlFeld
              {...felder}
              feld="maxKandidatenSchwelle"
              label="Maximaler Kandidaten-Grenzwert:"
              min={0.1}
              step={0.1}
              leer="∞ kein Limit"
              hinweis="Sobald S ≥ Grenzwert, wird der Swipe-Stapel beendet. Leer = keine Grenze."
            />
          </div>
        </div>
      </div>

      <div className="settings-section">
        <h3>Inspirationssammlung und Alltagsklassiker – Listen-Namen</h3>
        <p className="section-description">
          Konfigurieren Sie die Namen und Beschreibungen der beiden Listen, die jedes neue Konto bei der Registrierung bekommt. Dieselben entstehen beim Klick auf „Inspirationssammlung anlegen".
        </p>
        <div className="sort-settings-grid">
          <div className="sort-settings-group">
            <h4>Inspirationsliste (interaktiv)</h4>
            <TextFeld {...felder} feld="inspirationListName" label="Name:" />
            <TextFeld {...felder} feld="inspirationListDescription" label="Beschreibung:" mehrzeilig />
            <TextFeld {...felder} feld="startseitenKandidatenLeertext" label="Hinweistext bei leerer Liste:" />
          </div>
          <div className="sort-settings-group">
            <h4>Zielliste (klassisch)</h4>
            <TextFeld {...felder} feld="inspirationTargetListName" label="Name:" />
            <TextFeld {...felder} feld="inspirationTargetListDescription" label="Beschreibung:" mehrzeilig />
            <TextFeld {...felder} feld="alltagsklassikerLeertext" label="Hinweistext bei leerer Liste:" />
          </div>
        </div>
      </div>

      <div className="settings-actions">
        <Button variant="primary" onClick={onSave} loading={speichert}>
          Einstellungen speichern
        </Button>
      </div>
    </>
  );
}
