import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTexte } from '../../contexts/SpracheContext';
import rezeptformularTexte from '../../i18n/texte/rezeptformular';
import { useUebungslauf } from '../einfuehrung/uebungslauf';
import RecipeTypeahead from '../RecipeTypeahead';
import { verlinkteZutat } from './formularWerte';
import ZeilenListe from './ZeilenListe';

// So steht es in der Zeile, wenn sich die Rezeptsuche öffnet: Was nach dem „#“ kommt, tippt man schon in der Suche
const MIT_RAUTE = '250 ml #';

// Was die Zeile sonst am Rezept ändert, ändert am Beispiel nichts
const nichts = () => {};
const OHNE_WIRKUNG = {
  hatEmojis: false, ergaenze: nichts, schreibe: nichts, wechsleArt: nichts, verschiebe: nichts, entferne: nichts, entferneEmojis: nichts,
};

function Beispiel({ mitRaute, rezepte }) {
  const t = useTexte(rezeptformularTexte);
  const [sucht, setSucht] = useState(false);
  const [verlinkt, setVerlinkt] = useState(null);
  const text = verlinkt ?? (mitRaute ? MIT_RAUTE : t('beispielZutat'));
  // Dieselbe Zeile, solange derselbe Text darin steht: Daran erkennt die Liste, welche ihren Löschknopf zeigt (ZeilenListe.js). Darunter
  // steht eine leere, wie nach einem Tipp auf das Plus: Der runde Knopf ragt in die letzte Zeile und stünde sonst halb im Rahmen
  const zeilen = useMemo(() => [{ type: 'ingredient', text }, { type: 'ingredient', text: '' }], [text]);

  return (
    <>
      <ZeilenListe art="ingredient" zeilen={zeilen} aktionen={OHNE_WIRKUNG} onTippe={() => setSucht(mitRaute && !verlinkt)} />
      {sucht && (
        <RecipeTypeahead
          recipes={rezepte}
          inputValue={MIT_RAUTE}
          ohneTastatur
          onSelect={(rezept) => {
            setVerlinkt(verlinkteZutat(MIT_RAUTE, rezept));
            setSucht(false);
          }}
          onCancel={() => setSucht(false)}
        />
      )}
    </>
  );
}

/**
 * Die Zutaten des Formulars (`children`); solange die Einführung an einer Zeile übt, steht an ihrer Stelle ein Beispiel
 * (einfuehrung/rezeptformular.js, .claude/skills/onboarding-videos/regeln.md, R14): erst „200 g Mehl“ zum Swipen, dann „250 ml #“, das
 * die Rezeptsuche öffnet. Es ist dieselbe Liste mit derselben Zeile und derselben Suche wie sonst.
 *
 * Gezeigt wird das Beispiel nur: Ins Rezept, in die gemerkten Eingaben und ins „Rückgängig“ kommt nichts davon. Endet die Übung, auch mit
 * „Überspringen“, ist es weg, und die Seite steht wieder oben, damit es mit dem Titel losgeht.
 *
 * @param {object} props
 * @param {Array<object>} props.rezepte - zum Verlinken
 * @param {React.ReactNode} props.children
 */
export default function Beispielzeile({ rezepte, children }) {
  const zeile = useUebungslauf('rezeptformular-zeile');
  const raute = useUebungslauf('rezeptformular-raute');
  const uebt = zeile || raute;

  // Nur, wenn die Übung endet, nicht, wenn das Formular schließt
  const uebte = useRef(false);
  useEffect(() => {
    // eslint-disable-next-line no-restricted-syntax -- dieselbe Ansicht: Nach der Übung beginnt das Mitglied oben, beim Titel
    if (uebte.current && !uebt) window.scrollTo(0, 0);
    uebte.current = uebt;
  }, [uebt]);

  return uebt ? <Beispiel mitRaute={raute} rezepte={rezepte} /> : children;
}
