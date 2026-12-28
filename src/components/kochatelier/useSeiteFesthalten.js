import { useEffect } from 'react';

/**
 * Hält die Seite fest, solange das Kochatelier offen ist: Bewegen soll sich nur die Karte. Die Kacheln scrollen in ihrem eigenen
 * Bereich; die Sperre der Dialoge (useModalScrollLock) hielte auch die fest.
 */
export default function useSeiteFesthalten() {
  useEffect(() => {
    const { style } = document.body;
    const { overflow, overscrollBehavior, position, top, width } = style;
    const { scrollY } = window;
    Object.assign(style, { overflow: 'hidden', overscrollBehavior: 'none', position: 'fixed', top: `-${scrollY}px`, width: '100%' });
    return () => {
      Object.assign(style, { overflow, overscrollBehavior, position, top, width });
      window.scrollTo(0, scrollY);
    };
  }, []);
}
