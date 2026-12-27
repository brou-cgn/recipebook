/** Kühlschrank: Das steht über Nacht darin */
const KuehlschrankIcon = ({ color = 'currentColor', size = 14 }) => (
  <svg width={(size * 16) / 18} height={size} viewBox="0 0 16 18" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
    <rect x="2" y="1.5" width="12" height="15" rx="2.2" stroke={color} strokeWidth="1.7" />
    <path d="M2 7h12M5.2 9.8v2.4" stroke={color} strokeWidth="1.7" strokeLinecap="round" />
  </svg>
);

export default KuehlschrankIcon;
