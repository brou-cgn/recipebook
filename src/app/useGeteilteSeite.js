import { useEffect, useState } from 'react';
import { parseWichtelLink } from '../utils/wichtelLinks';

/** ID aus /name/:id oder #name/:id */
function idAusAdresse(name) {
  const { hash, pathname } = window.location;
  const treffer = hash.match(new RegExp(`^#${name}/(.+)$`)) || pathname.match(new RegExp(`^/${name}/(.+)$`));
  return treffer && treffer[1];
}

function liesSeite() {
  const wichtelLink = parseWichtelLink(window.location);
  if (wichtelLink) return { art: 'wichteln', ...wichtelLink };
  const rezept = idAusAdresse('share');
  if (rezept) return { art: 'rezept', id: rezept };
  const menue = idAusAdresse('menu-share');
  return menue ? { art: 'menue', id: menue } : null;
}

/**
 * Seite hinter einem geteilten Link: ein Rezept (/share/:id), ein Menü (/menu-share/:id) oder die Teilnahme an einer Wichtelrunde
 * (/wichteln/:rundeId/:token), jeweils auch mit # statt /. Alle drei gehen ohne Anmeldung.
 *
 * @returns {{seite: object|null, weiterImKochbuch: boolean, schliesse: function(): void}} `seite.art` ist 'rezept', 'menue' oder
 *   'wichteln'. `weiterImKochbuch`: Wer ein geteiltes Rezept oder Menü schließt, landet im Kochbuch und nicht auf der Startseite
 */
export default function useGeteilteSeite() {
  const [seite, setSeite] = useState(liesSeite);
  const [weiterImKochbuch, setWeiterImKochbuch] = useState(false);

  useEffect(() => {
    const beiNeuerAdresse = () => setSeite(liesSeite());
    window.addEventListener('hashchange', beiNeuerAdresse);
    return () => window.removeEventListener('hashchange', beiNeuerAdresse);
  }, []);

  const schliesse = () => {
    if (/^\/(?:share|menu-share|wichteln)\//.test(window.location.pathname)) {
      window.history.pushState({}, '', '/');
    } else {
      window.location.hash = '';
    }
    setWeiterImKochbuch(seite?.art !== 'wichteln');
    setSeite(null);
  };

  return { seite, weiterImKochbuch, schliesse };
}
