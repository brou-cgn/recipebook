// Zuerst, damit es auch meldet, was beim Start der übrigen Module schiefgeht
import './utils/fehlerMeldung';
import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import './tokens.css';
import './darkMode.css';
import './focusRing.css';
import App from './App';
import Fehlergrenze from './app/Fehlergrenze';
import Scrollbalken from './components/Scrollbalken';
import Gummiband from './components/Gummiband';
import HinweisAnzeige from './components/HinweisAnzeige';
import { SpracheProvider } from './contexts/SpracheContext';
import * as serviceWorkerRegistration from './serviceWorkerRegistration';
import reportWebVitals from './reportWebVitals';
import beobachteNeueVersion from './utils/neueVersion';

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <SpracheProvider>
      {/* Für alles, was keine eigene Grenze hat (die Ansichten haben eine, siehe Hauptapp.js) */}
      <Fehlergrenze>
        <App />
        {/* Neben der App statt darin: gilt für jede Ansicht, auch Anmeldung und Freigabe-Links */}
        <Scrollbalken />
        {/* Über den Anfang und das Ende der Seite hinaus ziehen und zurückfedern lassen, wie in iOS */}
        <Gummiband />
        {/* Kurze Hinweise statt alert(), siehe src/utils/hinweis.js */}
        <HinweisAnzeige />
      </Fehlergrenze>
    </SpracheProvider>
  </React.StrictMode>
);

serviceWorkerRegistration.register({ onUpdate: beobachteNeueVersion() });

// In the installed iOS home-screen app, `overscroll-behavior-x: none` (see
// index.css) doesn't reliably suppress WebKit's native edge-swipe back
// gesture — a known gap between standalone display mode and regular Safari
// tabs, where the same CSS property does work. The gesture then drags the
// SPA's real DOM sideways with nothing behind it, showing rounded-corner
// card fragments mid-swipe. Block it at the source: only touches that start
// within iOS's edge recognition strip AND turn clearly horizontal get
// preventDefault'd — the direction lock (mirrored on useSwipeToDelete.js's
// SWIPE_DIRECTION_LOCK_THRESHOLD) keeps an ordinary vertical scroll that
// happens to start near the edge untouched.
const EDGE_GESTURE_ZONE_PX = 24;
const EDGE_GESTURE_DIRECTION_LOCK_PX = 6;
let edgeGestureStartX = null;
let edgeGestureStartY = null;
let edgeGestureDirection = null;

document.addEventListener('touchstart', (e) => {
  const touch = e.touches[0];
  const inEdgeZone = touch && (touch.clientX < EDGE_GESTURE_ZONE_PX || touch.clientX > window.innerWidth - EDGE_GESTURE_ZONE_PX);
  edgeGestureStartX = inEdgeZone ? touch.clientX : null;
  edgeGestureStartY = inEdgeZone ? touch.clientY : null;
  edgeGestureDirection = null;
}, { passive: true });

document.addEventListener('touchmove', (e) => {
  if (edgeGestureStartX === null) return;
  const touch = e.touches[0];
  if (!touch) return;
  const deltaX = touch.clientX - edgeGestureStartX;
  const deltaY = touch.clientY - edgeGestureStartY;
  if (!edgeGestureDirection && (Math.abs(deltaX) > EDGE_GESTURE_DIRECTION_LOCK_PX || Math.abs(deltaY) > EDGE_GESTURE_DIRECTION_LOCK_PX)) {
    edgeGestureDirection = Math.abs(deltaX) > Math.abs(deltaY) ? 'horizontal' : 'vertical';
  }
  if (edgeGestureDirection === 'horizontal' && e.cancelable) {
    e.preventDefault();
  }
}, { passive: false });

document.addEventListener('touchend', () => {
  edgeGestureStartX = null;
  edgeGestureStartY = null;
  edgeGestureDirection = null;
}, { passive: true });

// If you want to start measuring performance in your app, pass a function
// to log results (for example: reportWebVitals(console.log))
// or send to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals
reportWebVitals();
