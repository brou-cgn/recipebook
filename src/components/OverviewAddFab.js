import React, { useState } from 'react';
import useButtonIcons from '../hooks/useButtonIcons';
import { isBase64Image } from '../utils/imageUtils';

function OverviewAddFab({ onClick, title, ariaLabel }) {
  const [pressed, setPressed] = useState(false);
  const { icon: iconFuer } = useButtonIcons();

  const icon = iconFuer('addRecipe');

  return (
    <button
      type="button"
      className={`events-add-fab-button ${pressed ? 'pressed' : ''}`}
      onClick={onClick}
      onTouchStart={() => setPressed(true)}
      onTouchEnd={() => setPressed(false)}
      onTouchCancel={() => setPressed(false)}
      onMouseDown={() => setPressed(true)}
      onMouseUp={() => setPressed(false)}
      onMouseLeave={() => setPressed(false)}
      title={title}
      aria-label={ariaLabel}
    >
      {isBase64Image(icon) ? (
        <img src={icon} alt={ariaLabel} className="button-icon-image" draggable="false" />
      ) : (
        icon
      )}
    </button>
  );
}

export default OverviewAddFab;
