import React from 'react';

/** Titel über den Kacheln */
export default function Seitenkopf({ titel }) {
  return (
    <div className="tagesmenu-results-page-header">
      <h2 className="tagesmenu-results-page-title">{titel}</h2>
    </div>
  );
}
