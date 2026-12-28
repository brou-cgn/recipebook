import { useEffect, useRef, useState } from 'react';
import Button from '../Button';
import UebersetzungBackfill from '../UebersetzungBackfill';
import useRueckfrage from '../../hooks/useRueckfrage';
import { trageAblaufprofileNach } from '../../utils/ablaufprofil/callables';
import {
  DEFAULT_AI_RECIPE_PROMPT, getAIRecipePrompt, getAIRecipePromptHistory, resetAIRecipePrompt, saveAIRecipePrompt,
} from '../../utils/aiRecipePromptFirestore';
import { zeigeHinweis } from '../../utils/hinweis';
import { trageInhaltUebersetzungenNach, trageTextUebersetzungenNach, trageTitelUebersetzungenNach } from '../../utils/uebersetzungCallables';

// Was die KI für neue Rezepte von selbst erledigt, für den Bestand auf Knopfdruck
const NACHTRAEGE = [
  {
    titel: 'Rezepttitel übersetzen',
    text: 'Neue und geänderte Rezepttitel übersetzt die App automatisch vom deutschen Original ins Englische und '
      + 'Französische (Mehrsprachigkeit). Hier trägst du die Übersetzungen für die bestehenden Rezepte nach und '
      + 'erneuerst ältere, die noch nach den früheren Regeln entstanden sind; Rezepte mit passender Übersetzung '
      + 'werden übersprungen.',
    aufruf: trageTitelUebersetzungenNach,
    textNurAdmins: 'Titelübersetzungen nachtragen dürfen nur Admins.',
  },
  {
    titel: 'Rezeptinhalte übersetzen',
    text: 'Zutaten und Zubereitungsschritte neuer und geänderter Rezepte übersetzt die App automatisch. Hier '
      + 'trägst du die Übersetzungen für die bestehenden Rezepte nach, zehn Rezepte je Schritt; das dauert '
      + 'länger und kostet mehr als bei den Titeln. Erneuert werden auch Übersetzungen, für die die KI ein '
      + 'deutsches Rezept noch für englisch oder französisch hielt. Rezepte mit passender Übersetzung werden '
      + 'übersprungen.',
    aufruf: trageInhaltUebersetzungenNach,
    textNurAdmins: 'Inhaltsübersetzungen nachtragen dürfen nur Admins.',
  },
  {
    titel: 'Listen, Menüs und Events übersetzen',
    text: 'Namen und Beschreibungen neuer und geänderter privater Listen, Menüs und Events übersetzt die App '
      + 'automatisch. Hier trägst du die Übersetzungen für den Bestand aller Mitglieder nach, erst die Listen, '
      + 'dann die Menüs, dann die Events; Einträge mit passender Übersetzung und die öffentliche Liste werden '
      + 'übersprungen. Zählt zum Tageslimit der Titel.',
    aufruf: trageTextUebersetzungenNach,
    textNurAdmins: 'Übersetzungen von Listen, Menüs und Events nachtragen dürfen nur Admins.',
    einheit: 'Einträge',
  },
  {
    titel: 'Ablaufprofile nachtragen',
    text: 'Für den Abendplaner zerlegt die KI jedes Rezept in Abschnitte mit Minuten, Händen und Gerät '
      + '(Ablaufprofil). Autoren prüfen und bestätigen es am Rezept unter „Ablauf prüfen“. Hier trägst du '
      + 'die Profile für die bestehenden Rezepte nach, zwölf Rezepte je Schritt. Übersprungen werden Rezepte '
      + 'mit passendem Profil, ohne Zubereitungsschritte und solche, deren Schätzung für denselben Inhalt '
      + 'schon einmal verworfen wurde; hätte sie unter neuen Regeln eine Chance, gibt es genau einen neuen '
      + 'Versuch. Fehlen einem passenden Profil nur die Namen dessen, was nach jedem Schritt bereitsteht '
      + '(„Suppensud“ in der Mise en Place), kommen nur die dazu; Minuten und Bestätigung bleiben. Eine Schätzung '
      + 'bleibt gültig, bis sich das Rezept ändert; ein besserer Prompt ersetzt vorhandene Profile nicht. Zählt '
      + 'zum Tageslimit der Ablauf-Schätzungen.',
    aufruf: trageAblaufprofileNach,
    textNurAdmins: 'Ablaufprofile nachtragen dürfen nur Admins.',
    neuText: 'geschätzt oder benannt',
    startText: 'Ablaufprofile nachtragen',
  },
];

function FruehereVersionen({ versionen, allUsers, onLade }) {
  if (versionen.length === 0) return null;
  const wer = ({ archivedBy }) => (archivedBy === 'system-migration'
    ? 'Automatische Migration (Server)'
    : allUsers.find((u) => u.id === archivedBy)?.email || archivedBy || 'Unbekannt');
  const wann = ({ archivedAt }) => (archivedAt?.toDate ? archivedAt.toDate().toLocaleString('de-DE') : 'Unbekanntes Datum');
  return (
    <div className="prompt-history">
      <h3 className="prompt-history-title">Frühere Versionen</h3>
      <p className="prompt-help-text">
        Wiederhergestellte Versionen werden in das Textfeld oben geladen, aber erst mit „Speichern“ aktiv.
      </p>
      <ul className="prompt-history-list">
        {versionen.map((version) => (
          <li key={version.id} className="prompt-history-entry">
            <span className="prompt-history-meta">
              {wann(version)} · {wer(version)}
            </span>
            <Button variant="ghost" onClick={() => onLade(version.prompt)}>
              In Textfeld laden
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Einstellungen › KI-Einstellungen (nur Admins): Bestand nachtragen, Anweisung für die Rezepterkennung. */
export default function KiTab({ currentUser, allUsers }) {
  const [prompt, setPrompt] = useState(DEFAULT_AI_RECIPE_PROMPT);
  const [versionen, setVersionen] = useState([]);
  const { frageNach, rueckfrage } = useRueckfrage();
  const geladen = useRef(false);

  // Nur einmal: Der Reiter bleibt erhalten (BleibenderReiter), ein zweites Laden überschriebe den Entwurf
  useEffect(() => {
    if (geladen.current) return;
    geladen.current = true;
    getAIRecipePrompt().then(setPrompt);
    getAIRecipePromptHistory().then(setVersionen);
  }, []);

  const setzeZurueck = async () => {
    const ja = await frageNach({
      title: 'KI-Prompt zurücksetzen',
      message: 'Möchtest du den KI-Prompt wirklich auf den Standard zurücksetzen?',
      confirmLabel: 'Zurücksetzen',
    });
    if (!ja) return;
    try {
      setPrompt(await resetAIRecipePrompt(currentUser?.id));
      setVersionen(await getAIRecipePromptHistory());
      zeigeHinweis('KI-Prompt auf den Standard zurückgesetzt.');
    } catch (error) {
      zeigeHinweis('Fehler beim Zurücksetzen: ' + error.message);
    }
  };

  const speichere = async () => {
    try {
      await saveAIRecipePrompt(prompt, currentUser?.id);
      setVersionen(await getAIRecipePromptHistory());
      zeigeHinweis('KI-Prompt gespeichert.');
    } catch (error) {
      zeigeHinweis('Fehler beim Speichern: ' + error.message);
    }
  };

  return (
    <>
      <div className="settings-tab-header">
        <h2>KI-Einstellungen</h2>
      </div>
      {NACHTRAEGE.map(({ titel, text, ...nachtrag }) => (
        <div key={titel} className="settings-section">
          <h3>{titel}</h3>
          <p className="section-description">{text}</p>
          <UebersetzungBackfill {...nachtrag} />
        </div>
      ))}
      <div className="settings-section">
        <p className="prompt-help-text">
          Dieser Prompt wird für die KI-Rezepterkennung (Fotoscan &amp; Web-Import) verwendet. Änderungen werden sofort aktiv.
        </p>
        <textarea className="ai-prompt-textarea" value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={15} />
        <div className="prompt-actions">
          <Button variant="ghost" onClick={setzeZurueck}>
            Auf Standard zurücksetzen
          </Button>
          <Button variant="primary" onClick={speichere}>
            Speichern
          </Button>
        </div>
        <FruehereVersionen versionen={versionen} allUsers={allUsers} onLade={setPrompt} />
      </div>
      {rueckfrage}
    </>
  );
}
