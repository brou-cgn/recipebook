import { useCallback, useRef, useState } from 'react';
import './useSwipeToDelete.css';

// Shared left-swipe-to-reveal-delete gesture for mobile list rows (events,
// drinks, guests, recipe ingredients/steps). See CLAUDE.md: mobile uses this
// gesture in place of the desktop DeleteRowButton.
export const SWIPE_DELETE_THRESHOLD = 56;
export const SWIPE_DELETE_MAX_OFFSET = 72;
export const SWIPE_DIRECTION_LOCK_THRESHOLD = 6;
// After a tap, browsers replay it as mouse events. A mousedown this soon after a touch is that replay, not a mouse.
const TOUCH_REPLAY_MS = 1000;

/**
 * @param {Object} [options]
 * @param {boolean} [options.disabled] - Disables the gesture entirely (e.g. no permission, predefined item).
 * @param {boolean} [options.isDeleteVisible] - Pass to control the revealed-delete-button state externally
 *   (e.g. so only one row in a list has its delete button open at a time). Omit for internal state.
 * @param {(visible: boolean) => void} [options.onDeleteVisibleChange] - Required when isDeleteVisible is controlled.
 * @param {(info: {deltaX: number, deltaY: number, absX: number, absY: number, direction: string|null}|null) => void} [options.onMove] -
 *   Called on every touchmove with the raw gesture delta (or null when the move is ignored), for callers that need
 *   to react to movement beyond the swipe itself (e.g. cancelling a long-press timer).
 * @param {number} [options.maxOffset] - Overrides SWIPE_DELETE_MAX_OFFSET for callers whose row is narrower
 *   or wants a shorter reveal.
 * @param {boolean} [options.mouse] - For rows that have no other way to delete, desktop included: also follows a drag
 *   with the left mouse button. Adds onMouseDown and onClickCapture to the handlers; the latter swallows the click that
 *   ends a drag or only closes the revealed button, so it does not toggle or open anything in the row.
 * @returns {{offset: number, isDeleteVisible: boolean, reset: Function, handlers: Object}} `handlers` gehört komplett auf die
 *   wischbare Fläche: Neben den Touch-Handlern steckt `data-wischbar` darin, damit die Seite beim Wischen nicht mitläuft
 *   (useSwipeToDelete.css). Ein preventDefault() im Handler täte das nicht, React hört touchmove nur passiv (Tech-Check M20).
 */
export default function useSwipeToDelete({
  disabled = false,
  isDeleteVisible: controlledVisible,
  onDeleteVisibleChange,
  onMove,
  maxOffset = SWIPE_DELETE_MAX_OFFSET,
  mouse = false,
} = {}) {
  const touchStartXRef = useRef(null);
  const touchStartYRef = useRef(null);
  const swipeDirectionLockedRef = useRef(null);
  const isSwipingRef = useRef(false);
  const swipeOffsetRef = useRef(0);
  const lastTouchRef = useRef(0);
  const swallowClickRef = useRef(false);
  const [swipeOffset, setSwipeOffset] = useState(0);
  const [internalVisible, setInternalVisible] = useState(false);

  const isControlled = controlledVisible !== undefined;
  const isDeleteVisible = isControlled ? controlledVisible : internalVisible;
  const setIsDeleteVisible = useCallback((value) => {
    if (isControlled) onDeleteVisibleChange?.(value);
    else setInternalVisible(value);
  }, [isControlled, onDeleteVisibleChange]);

  const offset = isDeleteVisible ? -maxOffset : swipeOffset;

  const reset = useCallback(({ keepDelete = false } = {}) => {
    touchStartXRef.current = null;
    touchStartYRef.current = null;
    swipeDirectionLockedRef.current = null;
    isSwipingRef.current = false;
    swipeOffsetRef.current = 0;
    setSwipeOffset(0);
    if (!keepDelete) setIsDeleteVisible(false);
  }, [setIsDeleteVisible]);

  const onTouchStart = useCallback((e) => {
    const touch = e.touches?.[0];
    if (!touch || disabled) return;
    lastTouchRef.current = Date.now();
    swallowClickRef.current = isDeleteVisible;
    setIsDeleteVisible(false);
    touchStartXRef.current = touch.clientX;
    touchStartYRef.current = touch.clientY;
    swipeDirectionLockedRef.current = null;
    isSwipingRef.current = false;
  }, [disabled, isDeleteVisible, setIsDeleteVisible]);

  const onTouchMove = useCallback((e) => {
    const touch = e.touches?.[0];
    if (!touch || touchStartXRef.current === null || touchStartYRef.current === null || disabled) {
      onMove?.(null);
      return;
    }

    const deltaX = touch.clientX - touchStartXRef.current;
    const deltaY = touch.clientY - touchStartYRef.current;
    const absX = Math.abs(deltaX);
    const absY = Math.abs(deltaY);

    if (!swipeDirectionLockedRef.current && (absX > SWIPE_DIRECTION_LOCK_THRESHOLD || absY > SWIPE_DIRECTION_LOCK_THRESHOLD)) {
      swipeDirectionLockedRef.current = absX > absY ? 'horizontal' : 'vertical';
    }
    const direction = swipeDirectionLockedRef.current;

    if (direction === 'horizontal' && deltaX < 0) {
      isSwipingRef.current = true;
      const clamped = Math.max(deltaX, -maxOffset);
      swipeOffsetRef.current = clamped;
      setSwipeOffset(clamped);
    }
    onMove?.({ deltaX, deltaY, absX, absY, direction });
  }, [disabled, maxOffset, onMove]);

  const finish = useCallback(() => {
    if (isSwipingRef.current && Math.abs(swipeOffsetRef.current) >= SWIPE_DELETE_THRESHOLD) {
      setIsDeleteVisible(true);
      reset({ keepDelete: true });
      return;
    }
    reset();
  }, [reset, setIsDeleteVisible]);

  const onTouchEnd = useCallback(() => {
    lastTouchRef.current = Date.now();
    finish();
  }, [finish]);

  const onTouchCancel = useCallback(() => reset(), [reset]);

  const onMouseDown = useCallback((e) => {
    if (disabled || e.button !== 0 || Date.now() - lastTouchRef.current < TOUCH_REPLAY_MS) return;
    const asTouch = ({ clientX, clientY }) => ({ touches: [{ clientX, clientY }] });
    const onMouseMove = (event) => onTouchMove(asTouch(event));
    const onMouseUp = () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      if (swipeDirectionLockedRef.current === 'horizontal') swallowClickRef.current = true;
      finish();
    };
    onTouchStart(asTouch(e));
    lastTouchRef.current = 0;
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  }, [disabled, finish, onTouchMove, onTouchStart]);

  const onClickCapture = useCallback((e) => {
    // detail 0: from the keyboard, no gesture before it
    if (!swallowClickRef.current || e.detail === 0) return;
    swallowClickRef.current = false;
    e.preventDefault();
    e.stopPropagation();
  }, []);

  return {
    offset,
    isDeleteVisible,
    reset,
    handlers: {
      'data-wischbar': disabled ? undefined : '',
      onTouchStart,
      onTouchMove,
      onTouchEnd,
      onTouchCancel,
      ...(mouse ? { onMouseDown, onClickCapture } : {}),
    },
  };
}
