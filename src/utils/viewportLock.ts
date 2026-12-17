/**
 * Locks the application frame to 1.0x scale across iOS/iPadOS Safari, Android Chrome,
 * Windows touchscreens, and desktop trackpads/mice so accidental multi-finger touches,
 * double-taps on empty areas, or Ctrl+wheel/trackpad pinches never zoom or shift the app.
 */
let installed = false;

export function installViewportZoomLock(): void {
  if (installed || typeof window === 'undefined' || typeof document === 'undefined') return;
  installed = true;

  // 1. Block Safari / iPadOS proprietary pinch-zoom gesture events
  const blockGesture = (e: Event) => {
    e.preventDefault();
  };
  document.addEventListener('gesturestart', blockGesture, { passive: false });
  document.addEventListener('gesturechange', blockGesture, { passive: false });
  document.addEventListener('gestureend', blockGesture, { passive: false });

  // 2. Block multi-touch (2+ fingers) pinch-zoom on all touchscreens (iOS, Android, Windows)
  // while leaving single-finger vertical scroll & Scratchpad canvas drawing untouched.
  const blockMultiTouch = (e: TouchEvent) => {
    if (e.touches && e.touches.length > 1) {
      e.preventDefault();
    }
  };
  document.addEventListener('touchstart', blockMultiTouch, { passive: false });
  document.addEventListener('touchmove', blockMultiTouch, { passive: false });

  // 3. Block rapid double-tap zoom on non-interactive background surfaces (older iOS WebKit),
  // without interfering with fast taps on game buttons, bubbles, chips, inputs, or canvas.
  let lastBgTouchEnd = 0;
  document.addEventListener(
    'touchend',
    (e: TouchEvent) => {
      const target = e.target as Element | null;
      if (
        target?.closest(
          'button, a, input, select, textarea, label, canvas, summary, [role="button"]'
        )
      ) {
        return;
      }
      const now = Date.now();
      if (now - lastBgTouchEnd < 280) {
        e.preventDefault();
      }
      lastBgTouchEnd = now;
    },
    { passive: false }
  );

  // 4. Block trackpad two-finger pinch-zoom & Ctrl/Cmd + mouse wheel zoom on PC/Mac/tablets
  window.addEventListener(
    'wheel',
    (e: WheelEvent) => {
      if (e.ctrlKey) {
        e.preventDefault();
      }
    },
    { passive: false }
  );

  // 5. Block accidental Ctrl/Cmd + (+ / - / 0) browser zoom shortcuts
  window.addEventListener('keydown', (e: KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && ['+', '=', '-', '_', '0'].includes(e.key)) {
      e.preventDefault();
    }
  });
}
