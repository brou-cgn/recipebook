import { useCallback, useEffect, useRef, useState } from 'react';
import { appendPushLog, takePendingReviewImport } from '../utils/pushTapHandoff';
import { istWichtelSeitenPfad } from '../utils/wichtelLinks';

// Was erst nach der Anmeldung geht, übersteht so ein Neuladen der Anmeldeseite
const SPEICHER = {
  webimport: 'pendingWebimportUrl',
  webimportAutor: 'pendingWebimportAuthor',
  eventErinnerung: 'pendingEventReminderId',
  importPruefung: 'pendingReviewImportFlag',
};

function gemerkt(name) {
  try {
    return sessionStorage.getItem(SPEICHER[name]);
  } catch {
    return null; // Speicher gesperrt, etwa im privaten Modus
  }
}

function merke(name, wert) {
  try {
    if (wert) sessionStorage.setItem(SPEICHER[name], wert);
    else sessionStorage.removeItem(SPEICHER[name]);
  } catch {
    // Speicher gesperrt: Der Link gilt dann nur bis zum nächsten Neuladen
  }
}

/** Liest die Direktlinks aus der Adresse und nimmt sie dort heraus: Im Verlauf haben sie nichts verloren, und ein Neuladen löste sie noch einmal aus. */
function liesStartlinks() {
  const { search, pathname, hash } = window.location;
  const adresse = new URLSearchParams(search);
  const nimm = (parameter) => {
    const wert = adresse.get(parameter);
    adresse.delete(parameter);
    return wert || null;
  };

  const webimport = nimm('webimport');
  const webimportAutor = nimm('webimportAuthor');
  if (webimport) {
    merke('webimport', webimport);
    merke('webimportAutor', webimportAutor);
  }
  const eventErinnerung = nimm('eventReminder');
  if (eventErinnerung) merke('eventErinnerung', eventErinnerung);
  const importPruefung = nimm('reviewImport');
  if (importPruefung) merke('importPruefung', importPruefung);
  const netzwerk = Boolean(nimm('followNetwork'));
  const geteilteInhalte = adresse.has('share-target');
  adresse.delete('share-target');

  const rest = adresse.toString();
  if (rest !== new URLSearchParams(search).toString()) {
    window.history.replaceState({}, '', pathname + (rest ? `?${rest}` : '') + hash);
  }

  const url = webimport || gemerkt('webimport');
  return {
    webimport: url ? { url, autorId: (webimport ? webimportAutor : gemerkt('webimportAutor')) || '' } : null,
    eventErinnerung: eventErinnerung || gemerkt('eventErinnerung'),
    importPruefung: importPruefung || gemerkt('importPruefung'),
    importAusAdresse: importPruefung,
    netzwerk,
    geteilteInhalte,
    // Der Pfad /wichteln bleibt bis zum Öffnen in der Adresse, siehe `erledige`
    wichtelSeite: istWichtelSeitenPfad(pathname),
  };
}

/**
 * Direktlinks und Tipps auf Push-Nachrichten: Sie kommen beim Öffnen der App an, manche auch bei laufender App, und werden erst nach der
 * Anmeldung eingelöst (Hauptapp). Bis dahin stehen sie hier.
 *
 * - `webimport` {url, autorId}: Rezept von einer Webseite importieren (?webimport=, Teilen-Kurzbefehl)
 * - `eventErinnerung`: ID des Events, für das jemand den Verbrauch eintragen soll (?eventReminder=)
 * - `importPruefung`: ID des fertigen Imports, den jemand angetippt hat, '1' ohne ID (?reviewImport=, Nachricht oder Ablage des Service-Workers)
 * - `netzwerk`: Seite „Mein Netzwerk“ öffnen (?followNetwork=, Nachricht OPEN_NETWORK)
 * - `wichtelSeite`: /wichteln, die Wichtel-Seite der Events
 * - `geteilteInhalte`: aus einer anderen App geteilt (?share-target), liest useGeteilteInhalte
 *
 * @returns {{links: object, setze: function(string, any): void, erledige: function(string): void}}
 */
export default function useStartlinks() {
  const [links, setLinks] = useState(liesStartlinks);
  const importAusAdresse = useRef(links.importAusAdresse);

  const setze = useCallback((name, wert) => setLinks((bisher) => ({ ...bisher, [name]: wert })), []);

  const erledige = useCallback((name) => {
    if (SPEICHER[name]) merke(name, null);
    if (name === 'webimport') merke('webimportAutor', null);
    if (name === 'wichtelSeite' && istWichtelSeitenPfad(window.location.pathname)) {
      window.history.replaceState({}, '', `/${window.location.search}${window.location.hash}`);
    }
    setze(name, null);
  }, [setze]);

  // Läuft die App schon, erreicht sie ein Tipp auf „Rezept bereit zur Prüfung“ auf zwei Wegen, je nachdem, was iOS zustellt: Der
  // Service-Worker schickt die ID als Nachricht und legt sie außerdem ab (pushTapHandoff.js); gelesen wird die Ablage, sobald die App
  // wieder zu sehen ist.
  useEffect(() => {
    const nimmTipp = (recipeId, weg) => {
      appendPushLog(`App erhält Tipp (${weg})`, recipeId);
      merke('importPruefung', recipeId);
      setze('importPruefung', recipeId);
    };
    const schauInDieAblage = () => {
      if (document.visibilityState === 'hidden') return;
      takePendingReviewImport().then((recipeId) => {
        if (recipeId) nimmTipp(recipeId, 'Ablage');
      });
    };
    const beiNachricht = ({ data }) => {
      if (data?.type === 'OPEN_NETWORK') setze('netzwerk', true);
      if (data?.type !== 'REVIEW_IMPORT') return;
      // Derselbe Tipp liegt auch in der Ablage: gleich mitnehmen, sonst wirkt er zweimal
      takePendingReviewImport();
      nimmTipp(data.recipeId || '1', 'Nachricht');
    };

    if (importAusAdresse.current) {
      appendPushLog('App erhält Tipp (Start-URL)', importAusAdresse.current);
      takePendingReviewImport();
    } else {
      schauInDieAblage();
    }
    const serviceWorker = 'serviceWorker' in navigator ? navigator.serviceWorker : null;
    document.addEventListener('visibilitychange', schauInDieAblage);
    window.addEventListener('focus', schauInDieAblage);
    window.addEventListener('pageshow', schauInDieAblage);
    serviceWorker?.addEventListener('message', beiNachricht);
    return () => {
      document.removeEventListener('visibilitychange', schauInDieAblage);
      window.removeEventListener('focus', schauInDieAblage);
      window.removeEventListener('pageshow', schauInDieAblage);
      serviceWorker?.removeEventListener('message', beiNachricht);
    };
  }, [setze]);

  return { links, setze, erledige };
}
