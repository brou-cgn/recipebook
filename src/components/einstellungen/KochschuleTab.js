import { useEffect, useRef, useState } from 'react';
import Button from '../Button';
import DeleteRowButton from '../DeleteRowButton';
import LoeschZeile, { LOESCH_KNOPF } from '../LoeschZeile';
import RowIconButton from '../RowIconButton';
import UndoSnackbar from '../UndoSnackbar';
import ArrowVerticalIcon from '../icons/ArrowVerticalIcon';
import PencilIcon from '../icons/PencilIcon';
import useRueckfrage from '../../hooks/useRueckfrage';
import useUndoableDelete from '../../hooks/useUndoableDelete';
import { addFaq, deleteFaq, importFaqsFromMarkdown, subscribeToFaqs, updateFaq } from '../../utils/faqFirestore';
import { zeigeHinweis } from '../../utils/hinweis';
import { compressAlsJpeg, fileToBase64 } from '../../utils/imageUtils';

const LEER = { title: '', description: '', screenshot: null, level: 1, adminOnly: false, showOnDesktop: true, showOnMobile: true };

// Einträge von vor den Feldern Ebene und Sichtbarkeit haben sie nicht
const mitVorgaben = (faq) => Object.fromEntries(Object.keys(LEER).map((feld) => [feld, faq[feld] ?? LEER[feld]]));

// Titel ohne Fett-Markierung (**…**), für Tooltip und Snackbar
const nameVon = (faq) => (faq.title || 'Kochschule-Eintrag').replace(/\*\*/g, '');

/** Text mit **fett** */
const mitFett = (text) => text?.split(/(\*\*.*?\*\*)/g).map((teil, i) => (
  teil.startsWith('**') && teil.endsWith('**') ? <strong key={i}>{teil.slice(2, -2)}</strong> : teil
));

function Haken({ className, checked, onChange, children }) {
  return (
    <label className={className}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {children}
    </label>
  );
}

function ScreenshotFeld({ screenshot, onAendere }) {
  const [laedt, setLaedt] = useState(false);
  const dateiRef = useRef(null);
  const nimm = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setLaedt(true);
    try {
      // Das Bild steht im Eintrag selbst, der höchstens 1 MB groß sein darf. Bildschirmfotos sind PNGs, die wären zu groß.
      onAendere(await compressAlsJpeg(await fileToBase64(file), 800, 600, 0.9));
    } catch (error) {
      zeigeHinweis(error.message, { art: 'fehler' });
    } finally {
      setLaedt(false);
    }
  };
  return (
    <div className="faq-screenshot-section">
      <label>Screenshot (optional):</label>
      {screenshot ? (
        <div className="faq-screenshot-preview">
          <img src={screenshot} alt="Screenshot" className="faq-screenshot-img" />
          <Button onClick={() => onAendere(null)}>
            Entfernen
          </Button>
        </div>
      ) : (
        <Button onClick={() => dateiRef.current?.click()} loading={laedt}>
          {laedt ? 'Lädt hoch …' : 'Screenshot hochladen'}
        </Button>
      )}
      <input
        ref={dateiRef}
        type="file"
        id="faqScreenshotFile"
        accept="image/*"
        onChange={nimm}
        style={{ display: 'none' }}
        disabled={laedt}
      />
    </div>
  );
}

/** Formular für einen neuen Eintrag oder den, der gerade bearbeitet wird (`form.id`) */
function EintragFormular({ form, setForm, naechsteStelle }) {
  const [speichert, setSpeichert] = useState(false);
  const setze = (feld, wert) => setForm((bisher) => ({ ...bisher, [feld]: wert }));

  const speichere = async () => {
    if (!form.title.trim()) {
      zeigeHinweis('Bitte gib einen Titel für den Kochschule-Eintrag ein.', { art: 'fehler' });
      return;
    }
    const { id, ...felder } = form;
    const eintrag = { ...felder, title: form.title.trim(), description: form.description.trim() };
    setSpeichert(true);
    try {
      if (id) await updateFaq(id, eintrag);
      else await addFaq({ ...eintrag, order: naechsteStelle });
      setForm(LEER);
    } catch (error) {
      zeigeHinweis('Fehler beim Speichern des Kochschule-Eintrags: ' + error.message, { art: 'fehler' });
    } finally {
      setSpeichert(false);
    }
  };

  return (
    <div className="faq-form">
      <h4>{form.id ? 'Kochschule-Eintrag bearbeiten' : 'Neuen Kochschule-Eintrag hinzufügen'}</h4>
      <div className="list-input">
        <input
          type="text"
          placeholder="Titel (z.B. Wie lege ich ein neues Rezept an?)"
          value={form.title}
          onChange={(e) => setze('title', e.target.value)}
        />
      </div>
      <div className="list-input">
        <textarea
          className="faq-description-input"
          placeholder="Beschreibung – locker und verständlich formuliert (z.B. Klick auf das große Plus rechts unten und fülle die Felder aus. Fertig!)"
          value={form.description}
          rows={4}
          onChange={(e) => setze('description', e.target.value)}
        />
      </div>
      <div className="faq-level-select">
        <label htmlFor="faqLevelSelect">Ebene:</label>
        <select id="faqLevelSelect" value={form.level} onChange={(e) => setze('level', Number(e.target.value))}>
          <option value={0}>0 – Abschnittsüberschrift</option>
          <option value={1}>1 – Frage/Antwort</option>
          <option value={2}>2 – Eingerückt</option>
        </select>
      </div>
      <div className="faq-admin-only-section">
        <Haken className="faq-admin-only-label" checked={form.adminOnly} onChange={(an) => setze('adminOnly', an)}>
          Nur für Administratoren sichtbar
        </Haken>
      </div>
      <div className="faq-visibility-section">
        <span className="faq-visibility-title">Sichtbarkeit:</span>
        <Haken className="faq-visibility-label" checked={form.showOnDesktop} onChange={(an) => setze('showOnDesktop', an)}>
          Desktop
        </Haken>
        <Haken className="faq-visibility-label" checked={form.showOnMobile} onChange={(an) => setze('showOnMobile', an)}>
          Mobil
        </Haken>
      </div>
      <ScreenshotFeld screenshot={form.screenshot} onAendere={(bild) => setze('screenshot', bild)} />
      <div className="faq-form-actions">
        {form.id && (
          <Button variant="secondary" onClick={() => setForm(LEER)}>
            Abbrechen
          </Button>
        )}
        <Button variant="primary" onClick={speichere} loading={speichert}>
          {speichert ? 'Speichert …' : form.id ? 'Kochschule-Eintrag aktualisieren' : 'Kochschule-Eintrag hinzufügen'}
        </Button>
      </div>
    </div>
  );
}

function EintragZeile({ faq, gewaehlt, onWaehle, onHoch, onRunter, onBearbeite, onLoesche }) {
  const name = nameVon(faq);
  return (
    <LoeschZeile
      name={name}
      onRemove={onLoesche}
      knopf={false}
      className={faq.level > 1 ? 'faq-list-item--indented' : ''}
      inhaltClassName={`faq-list-item${faq.level === 0 ? ' faq-list-item--heading' : ''}${gewaehlt ? ' faq-list-item--selected' : ''}`}
    >
      <div className="faq-list-item-header">
        <input
          type="checkbox"
          className="faq-list-item-checkbox"
          checked={gewaehlt}
          onChange={(e) => onWaehle(e.target.checked)}
          aria-label="Auswählen"
        />
        <strong className="faq-list-item-title">{mitFett(faq.title)}</strong>
        <span className="faq-list-item-level">Ebene {faq.level ?? 1}</span>
        {faq.adminOnly && (
          <span className="faq-admin-badge" title="Nur für Administratoren sichtbar">Admin</span>
        )}
        {faq.showOnDesktop !== false && (
          <span className="faq-visibility-badge" title="Auf Desktop sichtbar">Desktop</span>
        )}
        {faq.showOnMobile !== false && (
          <span className="faq-visibility-badge" title="Auf Mobilgeräten sichtbar">Mobil</span>
        )}
        <div className="faq-list-item-actions">
          <RowIconButton label={`${name} nach oben`} onClick={onHoch} disabled={!onHoch}>
            <ArrowVerticalIcon up />
          </RowIconButton>
          <RowIconButton label={`${name} nach unten`} onClick={onRunter} disabled={!onRunter}>
            <ArrowVerticalIcon />
          </RowIconButton>
          <RowIconButton label={`${name} bearbeiten`} onClick={onBearbeite}>
            <PencilIcon />
          </RowIconButton>
          <DeleteRowButton className={LOESCH_KNOPF} itemName={name} onClick={onLoesche} />
        </div>
      </div>
      {faq.description && <p className="faq-list-item-description">{mitFett(faq.description)}</p>}
      {faq.screenshot && <img src={faq.screenshot} alt="Screenshot" className="faq-list-screenshot" />}
    </LoeschZeile>
  );
}

/** Einstellungen › Kochschule (nur Admins): Einträge anlegen, ordnen, importieren, löschen. */
export default function KochschuleTab() {
  const [faqs, setFaqs] = useState([]);
  const [form, setForm] = useState(LEER);
  const [gewaehlt, setGewaehlt] = useState([]);
  const [importiert, setImportiert] = useState(false);
  const { frageNach, rueckfrage } = useRueckfrage();
  const { pendingKeys, banners, scheduleDelete, undoDelete } = useUndoableDelete();
  const sichtbar = faqs.filter((faq) => !pendingKeys.has(faq.id));
  const banner = banners.at(-1);

  useEffect(() => subscribeToFaqs(setFaqs), []);

  const waehle = (id, an) => setGewaehlt((bisher) => [...bisher.filter((eintrag) => eintrag !== id), ...(an ? [id] : [])]);

  const rueckeEin = (delta) => Promise.all(
    faqs.filter(({ id }) => gewaehlt.includes(id)).map(({ id, level }) => updateFaq(id, { level: Math.max(0, (level ?? 1) + delta) })),
  );

  const tausche = (a, b) => Promise.all([
    updateFaq(a.id, { order: b.order ?? faqs.indexOf(b) }),
    updateFaq(b.id, { order: a.order ?? faqs.indexOf(a) }),
  ]);

  // Löschen wirkt sofort mit Rückgängig (AGENTS.md, Löschaktionen): Der Eintrag verschwindet aus der Liste, gelöscht
  // wird in Firestore erst nach Ablauf des Rückgängig-Fensters, beim Verlassen der Ansicht sofort
  const loesche = (faq) => {
    scheduleDelete({
      key: faq.id,
      message: `„${nameVon(faq)}“ entfernt`,
      onConfirm: async () => {
        try {
          await deleteFaq(faq.id);
        } catch (error) {
          zeigeHinweis('Fehler beim Löschen des Kochschule-Eintrags: ' + error.message, { art: 'fehler' });
        }
      },
      onUndo: () => {},
    });
    if (form.id === faq.id) setForm(LEER);
    waehle(faq.id, false);
  };

  const importiere = async () => {
    const ja = await frageNach({
      title: 'FAQ.md importieren',
      message: 'Möchtest du alle FAQ-Einträge aus der FAQ.md importieren? Bereits vorhandene Einträge bleiben erhalten.',
      confirmLabel: 'Importieren',
      confirmVariant: 'primary',
    });
    if (!ja) return;
    setImportiert(true);
    try {
      const response = await fetch(process.env.PUBLIC_URL + '/FAQ.md', { cache: 'no-cache' });
      if (!response.ok) throw new Error('FAQ.md konnte nicht geladen werden.');
      const anzahl = await importFaqsFromMarkdown(await response.text(), faqs);
      zeigeHinweis(anzahl === 1 ? '1 FAQ-Eintrag importiert.' : `${anzahl} FAQ-Einträge importiert.`, { art: 'fertig' });
    } catch (error) {
      zeigeHinweis('Fehler beim Import: ' + error.message, { art: 'fehler' });
    } finally {
      setImportiert(false);
    }
  };

  return (
    <>
      <div className="settings-tab-header">
        <h2>Kochschule</h2>
      </div>
      <div className="settings-section">
        <p className="section-description">
          Hier kannst du Kochschule-Einträge anlegen und pflegen. Einträge können optional als „nur für Administratoren sichtbar“ markiert werden.
        </p>
        <div className="faq-import-section">
          <h4>FAQ aus FAQ.md importieren</h4>
          <p className="section-description">
            Importiert alle Einträge aus der <code>FAQ.md</code>-Datei automatisch als FAQ-Einträge. Bereits vorhandene Einträge werden nicht gelöscht.
          </p>
          <Button variant="secondary" onClick={importiere} loading={importiert}>
            {importiert ? 'Importiere …' : 'FAQ.md importieren'}
          </Button>
        </div>
        <EintragFormular form={form} setForm={setForm} naechsteStelle={faqs.length} />
        {sichtbar.length === 0 ? (
          <p className="section-description">Noch keine Kochschule-Einträge vorhanden. Füge oben den ersten Eintrag hinzu!</p>
        ) : (
          <>
            {gewaehlt.length > 0 && (
              <div className="faq-indent-toolbar">
                <span className="faq-indent-toolbar-label">{gewaehlt.length} ausgewählt:</span>
                <Button onClick={() => rueckeEin(-1)} title="Ausrücken">
                  ← Ausrücken
                </Button>
                <Button onClick={() => rueckeEin(1)} title="Einrücken">
                  Einrücken →
                </Button>
              </div>
            )}
            <div className="faq-list">
              {sichtbar.map((faq, i) => (
                <EintragZeile
                  key={faq.id}
                  faq={faq}
                  gewaehlt={gewaehlt.includes(faq.id)}
                  onWaehle={(an) => waehle(faq.id, an)}
                  onHoch={i > 0 ? () => tausche(faq, sichtbar[i - 1]) : undefined}
                  onRunter={i < sichtbar.length - 1 ? () => tausche(faq, sichtbar[i + 1]) : undefined}
                  onBearbeite={() => setForm({ id: faq.id, ...mitVorgaben(faq) })}
                  onLoesche={() => loesche(faq)}
                />
              ))}
            </div>
          </>
        )}
        <UndoSnackbar message={banner?.message} seit={banner?.seit} onUndo={() => banner && undoDelete(banner.id)} />
      </div>
      {rueckfrage}
    </>
  );
}
