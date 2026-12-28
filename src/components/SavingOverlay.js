import React from 'react';
import useDialog from '../hooks/useDialog';
import './SavingOverlay.css';

// Full-screen loading overlay shown while a form save/mutation is in flight
// (recipes, menus, events, ...). See SavingOverlay.css for the blurred
// backdrop + bouncing-dots animation. A dialog without a way out (useDialog):
// it holds the keyboard focus, so nothing behind it can be sent twice, and
// gives it back afterwards.
function SavingOverlay({ label }) {
  const dialogRef = useDialog();
  return (
    <div ref={dialogRef} className="saving-overlay" role="dialog" aria-modal="true" aria-busy="true" aria-label={label} tabIndex={-1}>
      <div className="saving-overlay-dots">
        <span className="saving-overlay-dot" />
        <span className="saving-overlay-dot" />
        <span className="saving-overlay-dot" />
      </div>
    </div>
  );
}

export default SavingOverlay;
