import React from 'react';
import { useTexte } from '../../contexts/SpracheContext';
import useButtonIcons from '../../hooks/useButtonIcons';
import useKategorieBilder from '../../hooks/useKategorieBilder';
import rezeptformularTexte from '../../i18n/texte/rezeptformular';
import { containsEmojis, removeEmojis } from '../../utils/emojiUtils';
import { istKategoriebildUrl, kategorieBilderVollstaendig } from '../../utils/rezeptBilder';
import BildKachel from '../BildKachel';
import Button from '../Button';
import DateiKnopf from '../DateiKnopf';
import KnopfSymbol from '../icons/KnopfSymbol';
import StarIcon from '../icons/StarIcon';
import RowIconButton from '../RowIconButton';

/**
 * Titel, daneben der Knopf für Fotos, und darunter die Fotos.
 *
 * @param {object} props
 * @param {object} props.werte
 * @param {function(string, *): void} props.setze
 * @param {object} props.fotos - aus useFotos
 * @param {object} props.pflicht - aus usePflichtfelder
 */
export default function TitelUndBilder({ werte: { title, images }, setze, fotos, pflicht }) {
  const t = useTexte(rezeptformularTexte);
  const { icon } = useButtonIcons();
  // Ältere Rezepte haben noch ein Kategoriebild gespeichert. Beim Speichern fällt es weg (Tech-Check P34)
  const kategorieBilder = useKategorieBilder();
  const istKategoriebild = ({ url }) => kategorieBilderVollstaendig() && istKategoriebildUrl(url, kategorieBilder);
  const { laden } = fotos;
  const fortschritt = laden?.gesamt > 1 ? t('hochladenFortschritt', laden) : t('hochladen');

  return (
    <>
      <div className="form-group">
        <div className="form-group-header">
          <label htmlFor="title">{t('rezepttitel')}</label>
          {containsEmojis(title) && (
            <Button onClick={() => setze('title', removeEmojis)} title={t('emojisEntfernen')}>{t('emojisEntfernen')}</Button>
          )}
        </div>
        <div className="title-image-row">
          <input
            type="text"
            id="title"
            value={title}
            onChange={(e) => setze('title', e.target.value)}
            placeholder={t('titelBeispiel')}
            aria-required="true"
            {...pflicht.feldProps('title')}
          />
          <DateiKnopf
            className="add-image-btn"
            label={laden ? t('bilderWerdenHochgeladen') : t('bilderHinzufuegen')}
            title={laden ? fortschritt : t('bilderHinzufuegen')}
            aria-busy={Boolean(laden)}
            id="imageFile"
            accept="image/*"
            multiple
            onChange={fotos.fuegeHinzu}
            disabled={Boolean(laden)}
          >
            <KnopfSymbol icon={icon('addImage')} alt={t('bildHinzufuegen')} className="button-icon-img add-image-icon-img" />
          </DateiKnopf>
        </div>
        {pflicht.feldFehler('title', t('titelFehlt'))}
      </div>

      {(images.length > 0 || laden) && (
        <div className="form-group">
          <label>{t('rezeptbilder')}</label>
          <div className="multi-image-grid">
            {images.map((bild, index) => {
              const kategoriebild = istKategoriebild(bild);
              return (
                <BildKachel
                  key={bild.url}
                  className={bild.isDefault && !kategoriebild ? 'multi-image-item--default' : ''}
                  src={bild.url}
                  alt={t('rezeptbild', { nummer: index + 1 })}
                  entfernen={t('bildNummerEntfernen', { nummer: index + 1 })}
                  onEntfernen={() => fotos.entferne(bild)}
                >
                  <Angabe bild={bild} kategoriebild={kategoriebild} onStandard={() => fotos.alsStandard(bild)} />
                </BildKachel>
              );
            })}
            {Array.from({ length: laden?.gesamt ?? 0 }, (_, i) => (
              <div key={`laedt-${i}`} className="multi-image-item--laedt" aria-hidden="true" />
            ))}
          </div>
          {laden && <p className="recipe-form-field-hint" role="status">{fortschritt}</p>}
          {images.some(istKategoriebild) && <p className="form-hint kategoriebild-hinweis">{t('kategoriebildHinweis')}</p>}
        </div>
      )}
    </>
  );
}

/** Unter dem Bild: Standardbild, oder der Knopf, der es dazu macht */
function Angabe({ bild, kategoriebild, onStandard }) {
  const t = useTexte(rezeptformularTexte);
  if (kategoriebild) return <span className="kategoriebild-badge" title={t('kategoriebildHinweis')}>{t('kategoriebild')}</span>;
  if (bild.isDefault) return <span className="default-image-badge"><StarIcon /> {t('standard')}</span>;
  return <RowIconButton label={t('alsStandardbild')} onClick={onStandard}><StarIcon filled={false} /></RowIconButton>;
}
