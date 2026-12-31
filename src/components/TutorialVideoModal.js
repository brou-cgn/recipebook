import React, { useRef, useState } from 'react';
import './TutorialVideoModal.css';
import DialogHuelle from './DialogHuelle';
import RowIconButton from './RowIconButton';
import CloseThinIcon from './icons/CloseThinIcon';
import { getYouTubeThumbnailUrl } from '../utils/youtubeUtils';
import { useTexte } from '../contexts/SpracheContext';
import kochbuchTexte from '../i18n/texte/kochbuch';
import allgemeinTexte from '../i18n/texte/allgemein';

// Inline YouTube playback for a tutorial, opened from TutorialCard instead of
// navigating away to youtube.com. Focus, Escape, click outside and the scroll
// lock come from DialogHuelle.
function TutorialVideoModal({ videoId, title, onClose }) {
  // Mehrsprachigkeit PR 6n; der Titel kommt übersetzt von der Karte (PR 6w)
  const t = useTexte(kochbuchTexte);
  const tAllgemein = useTexte(allgemeinTexte);
  const iframeRef = useRef(null);
  const isClosingRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  // The YouTube iframe is only created once the user taps play, not just from
  // opening the modal: an embed is expensive (third-party frame, its own
  // player runtime) and most opens are a look at the thumbnail followed by a
  // close. Keeping it out of the DOM until playback is requested means the
  // common open-then-close-without-playing case costs nothing and has
  // nothing to tear down. This started out as a suspected fix for the iPhone
  // app-restart reports; diagnostics later showed a restart after an open
  // that never reached playback, so the embed was not the cause - the
  // facade is kept on its own merits.
  const [isPlaying, setIsPlaying] = useState(false);
  const thumbnailUrl = getYouTubeThumbnailUrl(videoId);

  // When an iframe was created (playback was started), clear its src and
  // wait for that navigation to actually finish - not just a fixed delay -
  // before unmounting, since tearing the iframe out mid-navigation is what
  // could crash the WebView in the first place. The timeout is only a
  // fallback in case 'load' never fires.
  const requestClose = () => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;
    const iframe = iframeRef.current;
    if (!iframe) {
      onCloseRef.current();
      return;
    }
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      onCloseRef.current();
    };
    iframe.addEventListener('load', finish, { once: true });
    iframe.src = 'about:blank';
    setTimeout(finish, 300);
  };

  return (
    <DialogHuelle
      grundKlasse="tutorial-video-modal-overlay"
      className="tutorial-video-modal"
      titel={title}
      onSchliessen={requestClose}
    >
      <div className="tutorial-video-modal-header">
        <h2 className="tutorial-video-modal-title">{title}</h2>
        <RowIconButton label={tAllgemein('schliessen')} onClick={requestClose}>
          <CloseThinIcon />
        </RowIconButton>
      </div>
      <div className="tutorial-video-modal-player">
        {isPlaying ? (
          <iframe
            ref={iframeRef}
            src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        ) : (
          <button
            type="button"
            className="tutorial-video-modal-facade"
            onClick={() => setIsPlaying(true)}
            aria-label={t('videoAbspielen', { titel: title })}
          >
            {thumbnailUrl && (
              <img src={thumbnailUrl} alt="" className="tutorial-video-modal-facade-image" />
            )}
            <span className="tutorial-video-modal-facade-play">
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none">
                <path d="M9 7L17 12L9 17V7Z" fill="var(--color-accent)" />
              </svg>
            </span>
          </button>
        )}
      </div>
    </DialogHuelle>
  );
}

export default TutorialVideoModal;
