/** Bild mit Bergen und Sonne, gleiche Form wie das Standard-Symbol „image“ (utils/defaultButtonIcons.js) */
const ImageIcon = ({ size = '1em' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
    strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M4 5h16v14H4zM9 11a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM4 17l5-5 4 4 3-3 4 4" />
  </svg>
);

export default ImageIcon;
