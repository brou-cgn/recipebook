import React, { lazy, Suspense, useState } from 'react';
import Header from '../components/Header';
import Login from '../components/Login';
import { loginAsGuest, registerUser, sendPasswordResetEmail } from '../utils/userManagement';
import { useTexte } from '../contexts/SpracheContext';
import anmeldungTexte from '../i18n/texte/anmeldung';
import LadeHinweis from './LadeHinweis';

const Register = lazy(() => import('../components/Register'));

/**
 * Anmelden und Registrieren.
 * @param {object} props
 * @param {function} props.onLogin - bekommt E-Mail und Passwort
 * @param {boolean} props.importWartet - ein Rezept von einer Webseite wartet darauf, dass sich jemand anmeldet
 */
export default function AnmeldeSeite({ onLogin, importWartet }) {
  const t = useTexte(anmeldungTexte);
  const [registrieren, setRegistrieren] = useState(false);

  return (
    <div className="App">
      <Header />
      {importWartet && (
        <div style={{
          background: 'var(--color-info-tint)',
          borderLeft: '4px solid var(--color-info-text)',
          padding: '0.75rem 1rem',
          margin: '1rem',
          borderRadius: '4px',
          fontSize: '0.95rem',
          color: 'var(--color-info-text)'
        }}>
          {t('anmeldenZumImport')}
        </div>
      )}
      {registrieren ? (
        <Suspense fallback={<LadeHinweis />}>
          <Register onRegister={registerUser} onSwitchToLogin={() => setRegistrieren(false)} />
        </Suspense>
      ) : (
        <Login
          onLogin={onLogin}
          onSwitchToRegister={() => setRegistrieren(true)}
          onGuestLogin={loginAsGuest}
          onResetPassword={sendPasswordResetEmail}
        />
      )}
    </div>
  );
}
