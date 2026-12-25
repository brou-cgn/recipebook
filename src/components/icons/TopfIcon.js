import React from 'react';

/** Dampfender Topf: öffnet das Rezept im Kochmodus. Dieselbe Form wie `potPlus` (utils/defaultButtonIcons.js), ohne Plus. */
const TopfIcon = ({ color = 'currentColor', size = '1em' }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
      style={{ verticalAlign: '-0.125em' }}
    >
      <path
        d="M5 11.5h14V17a3.5 3.5 0 0 1-3.5 3.5h-7A3.5 3.5 0 0 1 5 17zM2.2 13.6H5M19 13.6h2.8M9.4 8.2c-1.1-1.3 1.1-2.5 0-4.7M14.6 8.2c-1.1-1.3 1.1-2.5 0-4.7"
        stroke={color}
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

export default TopfIcon;
