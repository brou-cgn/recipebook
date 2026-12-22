/** Pfeil zurück: macht die letzte Änderung rückgängig */
const UndoIcon = ({ color = 'currentColor', size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
    <path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export default UndoIcon;
