/** Nadel: steht fest und rückt nicht mit */
const PinIcon = ({ color = 'currentColor', size = 11 }) => (
  <svg width={size} height={size} viewBox="0 0 12 12" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
    <path d="M4 0h4v1L7.4 1.6V5L9 6.6V8H6.6v4H5.4V8H3V6.6L4.6 5V1.6L4 1z" fill={color} />
  </svg>
);

export default PinIcon;
