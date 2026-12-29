import React, { useRef } from 'react';
import { useTexte } from '../../contexts/SpracheContext';
import useButtonIcons from '../../hooks/useButtonIcons';
import allgemeinTexte from '../../i18n/texte/allgemein';
import festtafelTexte from '../../i18n/texte/festtafel';
import Button from '../Button';
import KnopfSymbol from '../icons/KnopfSymbol';

/**
 * Datum des Menüs, daneben der Knopf für ein Foto. Gibt es eines, steht es darunter.
 *
 * @param {object} props
 * @param {string} props.datum
 * @param {function(string): void} props.onDatum
 * @param {object} props.foto - aus useMenuefoto
 */
export default function DatumUndFoto({ datum, onDatum, foto }) {
  const t = useTexte(festtafelTexte);
  const tAllgemein = useTexte(allgemeinTexte);
  const { icon } = useButtonIcons();
  const feld = useRef(null);
  const waehle = () => feld.current.click();
  const hochladen = t(foto.laedt ? 'hochladen' : 'fotoHochladen');

  return (
    <>
      <div className="form-group menu-date-row">
        <div className="menu-date-field">
          <label htmlFor="menuDate">{t('datumFeld')}</label>
          <input type="date" id="menuDate" value={datum} onChange={(e) => onDatum(e.target.value)} />
        </div>
        {!foto.url && (
          <div className="menu-photo-upload-wrap">
            <button type="button" className="menu-photo-upload-btn" title={hochladen} aria-label={hochladen} onClick={waehle} disabled={foto.laedt}>
              <KnopfSymbol icon={icon('addImage')} className="button-icon-img menu-photo-upload-icon-img" />
            </button>
          </div>
        )}
        <input ref={feld} type="file" id="menuImageFile" accept="image/*" onChange={foto.nimm} disabled={foto.laedt} style={{ display: 'none' }} />
      </div>

      {foto.url && (
        <div className="form-group">
          <div className="menu-image-preview">
            <img src={foto.url} alt={t('menueFoto')} />
            <div className="menu-image-actions">
              <Button onClick={waehle} loading={foto.laedt}>{foto.laedt ? t('hochladen') : tAllgemein('aendern')}</Button>
              <Button onClick={foto.entferne} disabled={foto.laedt}>{t('fotoEntfernen')}</Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
