import { useState } from 'react';
import Button from '../Button';
import EinfuehrungTexte from './EinfuehrungTexte';
import { BildFeld, ZahlFeld } from './EinstellungsFelder';
import { zeigeHinweis } from '../../utils/hinweis';
import { compressImage } from '../../utils/imageUtils';
import { downloadRecipesKeywordCsv } from '../../utils/recipeKeywordsCsv';
import { DEFAULT_SLOGAN } from '../../utils/settingsDefaults';
import { vergissEinfuehrungen } from '../../utils/userManagement';
import kopfzeileTexte from '../../i18n/texte/kopfzeile';

// Größer als das Favicon (PWA-Symbole); ein PNG behält seine Transparenz
const verkleinereLogo = (base64, file) => compressImage(base64, 512, 512, 0.9, file.type === 'image/png');

/**
 * Header-Slogan mit Englisch und Französisch (src/i18n/slogan.js). `quelle` ist der deutsche Slogan, zu
 * dem die Übersetzungen gehören: Wer eine bearbeitet, übersetzt den aktuellen. Veraltete behalten ihre
 * Quelle und erscheinen erst wieder, wenn sie angepasst oder bestätigt sind.
 */
function SloganEinstellung({ werte, setze }) {
  const { headerSlogan } = werte;
  const { quelle = '', en = '', fr = '' } = werte.sloganUebersetzungen || {};
  const sloganJetzt = (headerSlogan || '').trim();
  const veraltet = Boolean((en.trim() || fr.trim()) && quelle.trim() && quelle.trim() !== sloganJetzt);
  const istStandard = sloganJetzt === DEFAULT_SLOGAN;
  const uebersetze = (aenderung) => setze('sloganUebersetzungen', { quelle: headerSlogan, en, fr, ...aenderung });

  return (
    <div className="settings-section">
      <h3>Header-Slogan</h3>
      <p className="section-description">
        Passe den Slogan an, der im Header unter „brouBook“ angezeigt wird. Englisch und Französisch
        erscheinen, wenn jemand die App in dieser Sprache nutzt; ohne Übersetzung bleibt der deutsche Slogan.
        {istStandard && ' Für den Standard-Slogan bringt die App eine Übersetzung mit, die Felder können leer bleiben.'}
      </p>
      <div className="list-input">
        <input
          type="text"
          value={headerSlogan}
          onChange={(e) => setze('headerSlogan', e.target.value)}
          placeholder="Header-Slogan eingeben..."
          aria-label="Header-Slogan"
        />
      </div>
      <div className="slogan-uebersetzungen">
        {[['en', 'Englisch', en], ['fr', 'Französisch', fr]].map(([sprache, name, wert]) => (
          <label key={sprache} className="slogan-uebersetzung">
            <span className="slogan-uebersetzung__sprache">{name}</span>
            <input
              type="text"
              lang={sprache}
              value={wert}
              onChange={(e) => uebersetze({ [sprache]: e.target.value })}
              placeholder={istStandard ? kopfzeileTexte[sprache].standardSlogan : 'Ohne Übersetzung bleibt der deutsche Slogan'}
            />
          </label>
        ))}
      </div>
      {veraltet && (
        <div className="slogan-uebersetzungen-hinweis" role="status">
          <p>
            Die Übersetzungen gehören zum bisherigen Slogan „{quelle}“. Bis du sie anpasst oder bestätigst,
            erscheint in allen Sprachen der deutsche Slogan.
          </p>
          <Button variant="secondary" onClick={() => uebersetze({})}>
            Übersetzungen passen weiterhin
          </Button>
        </div>
      )}
    </div>
  );
}

/**
 * Lässt diese Ansicht abstürzen, um den Weg einer Fehlermeldung zu prüfen: Fehlergrenze, Function meldeFehler, tägliche Mail
 * (Tech-Check M29). Dazu ein Verstoß gegen die Content-Security-Policy in firebase.json (M5): Kommt auch er an, heißt „keine Verstöße“
 * auf diesem Gerät wirklich keine.
 */
function Testfehler() {
  const [ausgeloest, setAusgeloest] = useState(false);
  if (ausgeloest) throw new Error('Testfehler aus den Einstellungen');
  const loeseAus = () => {
    // Bilder von fremden Hosts erlaubt img-src nicht. Diesen Host gibt es nicht, die Endung .invalid ist dafür reserviert.
    new Image().src = 'https://testfehler.invalid/bild.png';
    setAusgeloest(true);
  };
  return (
    <div className="settings-section">
      <h3>Fehlermeldungen prüfen</h3>
      <p className="section-description">
        Lässt die Einstellungen absichtlich abstürzen und lädt ein Bild, das die Sicherheitsregel der App nicht erlaubt. Beides steht am
        nächsten Morgen in der Nährwert-Mail unter „Fehler auf den Geräten“, je Gerät einmal am Tag. Was hier nicht gespeichert ist, geht
        dabei verloren.
      </p>
      <Button variant="secondary" onClick={loeseAus}>Testfehler auslösen</Button>
    </div>
  );
}

/**
 * Die Einführung einer Seite sieht jedes Mitglied einmal (app/useSeitenEinfuehrung.js). Wer sie prüft, braucht sie öfter: Der Knopf
 * vergisst für das eigene Konto, welche schon gesehen sind. Wirkt sofort, ohne „Einstellungen speichern“. Auf Dauer geht das mit dem
 * Schalter „Einführungen immer zeigen“ in den persönlichen Daten (PersonalDataPage.js), den auch Moderatoren haben.
 */
function EinfuehrungenWiederZeigen({ currentUser, aendereNutzer }) {
  const [laeuft, setLaeuft] = useState(false);
  const zeigeWieder = async () => {
    setLaeuft(true);
    try {
      await vergissEinfuehrungen(currentUser.id);
      aendereNutzer({ einfuehrungenGesehen: [] });
      zeigeHinweis('Die Einführungen erscheinen für dich wieder, sobald du ihre Seite am Handy öffnest.', { art: 'fertig' });
    } catch (error) {
      console.error('Einführungen nicht zurückgesetzt:', error);
      zeigeHinweis('Das hat nicht geklappt. Bitte versuche es erneut.', { art: 'fehler' });
    }
    setLaeuft(false);
  };
  return (
    <>
      <p className="section-description">
        Zum Onboarding gehören die Einführungen der Seiten am Handy: Jede führt Schritt für Schritt durch ihre Seite, und bedienen lässt
        sich nur die hervorgehobene Stelle. Jedes Mitglied sieht eine Einführung einmal, bis es sie beendet oder überspringt. Zum Testen
        stellen Admins und Moderatoren in ihren persönlichen Daten „Einführungen immer zeigen“ an: Dann erscheint jede bei jedem Öffnen
        ihrer Seite wieder.
      </p>
      <Button variant="secondary" onClick={zeigeWieder} loading={laeuft}>Einführungen für mich wieder zeigen</Button>
    </>
  );
}

/** Einstellungen › Allgemein (nur Admins). */
export default function AllgemeinTab({
  werte, setze, allRecipes, onboardingTestmodeActive, onOnboardingTestmodeChange, einfuehrungTexte, onEinfuehrungTexteChange,
  currentUser, aendereNutzer, onSave, speichert,
}) {
  const felder = { werte, setze };
  return (
    <>
      <div className="settings-tab-header">
        <h2>Allgemein</h2>
      </div>
      <SloganEinstellung {...felder} />

      <div className="settings-section">
        <h3>Onboarding</h3>
        <p className="section-description">
          Aktiviert den generischen Onboarding-Testmodus. Onboarding-Overlays werden nur angezeigt, wenn dieser Schalter aktiv ist und die jeweilige Rolle zusätzlich die Berechtigung „Onboarding-Testmodus“ besitzt.
        </p>
        <label className="faq-admin-only-label">
          <input
            type="checkbox"
            checked={onboardingTestmodeActive}
            onChange={(e) => onOnboardingTestmodeChange(e.target.checked)}
          />
          Onboarding-Testmodus aktiv
        </label>
        <EinfuehrungenWiederZeigen currentUser={currentUser} aendereNutzer={aendereNutzer} />
        <EinfuehrungTexte texte={einfuehrungTexte} onChange={onEinfuehrungTexteChange} />
      </div>

      <div className="settings-section">
        <h3>Favicon</h3>
        <p className="section-description">
          Personalisieren Sie das Favicon (Browser-Tab-Symbol) und den Titel Ihrer brouBook-Instanz.
        </p>

        <div className="favicon-text-section">
          <label htmlFor="faviconText">Favicon-Text (Browser-Tab-Titel):</label>
          <div className="list-input">
            <input
              type="text"
              id="faviconText"
              value={werte.faviconText}
              onChange={(e) => setze('faviconText', e.target.value)}
              placeholder="z.B. brouBook"
              maxLength={50}
            />
          </div>
          <p className="input-hint">Maximale Länge: 50 Zeichen</p>
        </div>

        <BildFeld
          {...felder}
          feld="faviconImage"
          label="Logo für Browser-Tab und Social-Media:"
          alt="Favicon"
          vorschau={32}
          hochladen="Logo hochladen"
          hinweis={(
            <>
              Unterstützte Formate: JPEG, PNG, GIF, WebP. Maximale Größe: 5MB.
              Empfohlene Größe: 32x32, 64x64 oder 512x512 Pixel (quadratisch).
              Wird verwendet für Browser-Favicon und Social-Media-Vorschauen (OpenGraph, Twitter).
            </>
          )}
        />

        <BildFeld
          {...felder}
          feld="appLogoImage"
          label="App-Logo für Header und Apple Touch Icon:"
          alt="App Logo"
          vorschau={64}
          hochladen="App-Logo hochladen"
          verkleinere={verkleinereLogo}
          hinweis={(
            <>
              <strong>Empfohlen: PNG mit transparentem Hintergrund</strong> für optimale Darstellung auf allen Plattformen.
              Unterstützte Formate: JPEG, PNG, GIF, WebP. Maximale Größe: 5MB.
              Empfohlene Größe: 192x192 oder 512x512 Pixel (quadratisch).
              Wird verwendet für App-Header-Logo, Apple Touch Icon und PWA-Installation.
              <br />
              <em>Hinweis: Bei PWA-Icons werden transparente Bereiche ggf. rund/abgerundet angezeigt.
              Vermeiden Sie zu große transparente Ränder für optimale Skalierung.</em>
            </>
          )}
        />
      </div>

      <div className="settings-section">
        <h3>Sortier- und Filter-Einstellungen</h3>
        <p className="section-description">
          Konfigurieren Sie die Parameter für die Karussell-Sortieroptionen in der Rezeptübersicht.
        </p>
        <div className="sort-settings-grid">
          <div className="sort-settings-group">
            <h4>Im Trend</h4>
            <ZahlFeld
              {...felder}
              feld="trendingDays"
              label="Zeitfenster in Tagen (X):"
              min={1}
              max={365}
              hinweis="Nur Aufrufe der letzten X Tage werden gezählt."
            />
            <ZahlFeld
              {...felder}
              feld="trendingMinViews"
              label="Mindestaufrufe (Y):"
              min={0}
              hinweis="Rezepte mit weniger als Y Aufrufen werden ausgeblendet."
            />
          </div>
          <div className="sort-settings-group">
            <h4>Neue Rezepte</h4>
            <ZahlFeld
              {...felder}
              feld="newRecipeDays"
              label="Zeitfenster in Tagen (X):"
              min={1}
              max={365}
              hinweis="Nur Rezepte, die in den letzten X Tagen erstellt wurden, werden angezeigt."
            />
          </div>
          <div className="sort-settings-group">
            <h4>Nach Bewertung</h4>
            <ZahlFeld
              {...felder}
              feld="ratingMinVotes"
              label="Mindestanzahl Bewertungen (m):"
              min={1}
              hinweis="Dämpfungsparameter für den Bewertungs-Score: Score = (v/(v+m))·R + (m/(v+m))·C"
            />
          </div>
        </div>
      </div>

      <div className="settings-section">
        <h3>Rezepte als CSV exportieren</h3>
        <p className="section-description">
          Exportiert alle Rezepte ({allRecipes.length}) als Excel-taugliche CSV (Semikolon, UTF-8)
          mit Vorschlägen für Themenschlagwörter in den Spalten Anlass, Saison, Aufwand,
          Ernährung und Hauptzutat. Die Spalte ID dient als Schlüssel für den späteren Reimport.
        </p>
        <Button
          variant="secondary"
          disabled={allRecipes.length === 0}
          onClick={() => downloadRecipesKeywordCsv(allRecipes)}
        >
          CSV exportieren
        </Button>
      </div>

      <Testfehler />

      <div className="settings-actions">
        <Button variant="primary" onClick={onSave} loading={speichert}>
          Einstellungen speichern
        </Button>
      </div>
    </>
  );
}
