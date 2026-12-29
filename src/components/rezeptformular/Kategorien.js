import React from 'react';
import { useTexte } from '../../contexts/SpracheContext';
import rezeptformularTexte from '../../i18n/texte/rezeptformular';
import useKulinarik from './useKulinarik';

function Pille({ text, gewaehlt, onClick }) {
  const t = useTexte(rezeptformularTexte);
  return (
    <button
      type="button"
      className={`recipe-form-cuisine-pill${gewaehlt ? ' active' : ''}`}
      onClick={onClick}
      aria-pressed={gewaehlt}
      title={gewaehlt ? t('auswahlAufheben') : t('auswaehlen', { name: text })}
    >
      {text}
    </button>
  );
}

/** Ein Küchentyp, den es noch nicht gibt: Antippen legt ihn an und wählt ihn */
function NeuePille({ className = '', ...props }) {
  return <button type="button" className={`recipe-form-cuisine-pill recipe-form-cuisine-pill--new${className}`} {...props} />;
}

/**
 * Speisekategorie und Kulinarik, darunter das Suchfeld für beide. Am Rechner ist die Speisekategorie eine Liste, auf dem Handy sind es Pillen.
 *
 * @param {object} props
 * @param {object} props.werte
 * @param {function(string, *): void} props.setze
 * @param {object} props.listen - Listen aus settings/app
 * @param {function(string): void} props.zeigeTyp
 * @param {Array<string>} [props.vorschlaege]
 * @param {string} [props.userId]
 * @param {object} props.pflicht - aus usePflichtfelder
 */
export default function Kategorien({ pflicht, ...props }) {
  const { werte, setze, listen } = props;
  const t = useTexte(rezeptformularTexte);
  const {
    suche, setSuche, kategorien, kategorieText, schalteKategorie, typen, typText, schalteTyp, vorschlaege, neuerTyp, legtAn, legeAn,
  } = useKulinarik(props);
  const neuerGewaehlt = werte.kulinarik.includes(neuerTyp);

  return (
    <>
      <div className="form-group">
        <label htmlFor="speisekategorie">{t('speisekategorie')}</label>
        <div className="recipe-form-mobile-only">
          {kategorien.length > 0 && (
            <div className="recipe-form-cuisine-grid">
              {kategorien.map((name) => (
                <Pille
                  key={name}
                  text={kategorieText(name)}
                  gewaehlt={werte.speisekategorie.includes(name)}
                  onClick={() => schalteKategorie(name)}
                />
              ))}
            </div>
          )}
        </div>
        <select
          id="speisekategorie"
          className="recipe-form-desktop-only"
          aria-required="true"
          {...pflicht.feldProps('speisekategorie')}
          multiple
          value={werte.speisekategorie}
          onChange={(e) => setze('speisekategorie', Array.from(e.target.selectedOptions, (option) => option.value))}
          size={Math.min(listen.mealCategories.length, 8)}
        >
          {listen.mealCategories.map((name) => <option key={name} value={name}>{kategorieText(name)}</option>)}
        </select>
        {pflicht.feldFehler('speisekategorie', t('kategorieFehlt'))}
      </div>

      <div className="form-group">
        <label>{t('kulinarik')}</label>
        {(typen.length > 0 || vorschlaege.length > 0 || neuerTyp) && (
          <div className="recipe-form-cuisine-grid">
            {typen.map((name) => (
              <Pille key={name} text={typText(name)} gewaehlt={werte.kulinarik.includes(name)} onClick={() => schalteTyp(name)} />
            ))}
            {vorschlaege.map((name) => (
              <NeuePille key={`neu-${name}`} onClick={() => legeAn(name)} disabled={legtAn} title={t('kulinarikVorschlagTitel', { name })}>
                {t('neuFrage', { name })}
              </NeuePille>
            ))}
            {neuerTyp && (
              <NeuePille
                className={neuerGewaehlt ? ' active' : ''}
                onClick={() => legeAn(neuerTyp)}
                disabled={legtAn}
                aria-pressed={neuerGewaehlt}
                title={t('kulinarikNeuTitel', { name: neuerTyp })}
              >
                {legtAn ? '…' : neuerTyp}
              </NeuePille>
            )}
          </div>
        )}
      </div>

      <div className="form-group">
        <input
          type="text"
          id="kulinarik-search"
          className="recipe-form-cuisine-search"
          value={suche}
          onChange={(e) => setSuche(e.target.value)}
          placeholder={t('kulinarikSuchen')}
          aria-label={t('kulinarikSuchenLabel')}
          autoComplete="off"
        />
      </div>
    </>
  );
}
