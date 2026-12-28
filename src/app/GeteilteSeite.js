import React, { lazy, Suspense } from 'react';
import Header from '../components/Header';
import LadeHinweis from './LadeHinweis';

const SharePage = lazy(() => import('../components/SharePage'));
const MenuSharePage = lazy(() => import('../components/MenuSharePage'));
const WichtelTeilnahmePage = lazy(() => import('../components/WichtelTeilnahmePage'));

/**
 * Seite hinter einem geteilten Link, mit und ohne Anmeldung.
 * @param {object} props
 * @param {object} props.seite - aus useGeteilteSeite
 * @param {object|null} props.currentUser
 * @param {function(): void} props.onClose - zurück in die App
 */
export default function GeteilteSeite({ seite, currentUser, onClose }) {
  return (
    <div className="App">
      <Header />
      <Suspense fallback={<LadeHinweis />}>
        {seite.art === 'rezept' && <SharePage shareId={seite.id} currentUser={currentUser} onClose={onClose} />}
        {seite.art === 'menue' && <MenuSharePage shareId={seite.id} currentUser={currentUser} onClose={onClose} />}
        {seite.art === 'wichteln' && (
          <WichtelTeilnahmePage
            key={`${seite.rundeId}/${seite.token}`}
            rundeId={seite.rundeId}
            token={seite.token}
            gueltig={seite.gueltig}
            currentUser={currentUser}
            onClose={onClose}
          />
        )}
      </Suspense>
    </div>
  );
}
