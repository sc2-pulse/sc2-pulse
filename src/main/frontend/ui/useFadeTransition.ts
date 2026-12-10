import { useEffect, useState } from "react";

// Bootstrap 4 `.fade` transition of modals; tooltips and popovers use 150 ms.
export const FADE_TRANSITION_MILLIS = 300;

export interface FadeState {
  /** Rendered: open, or still fading out. */
  mounted: boolean;
  /** Has the Bootstrap `show` class. */
  shown: boolean;
}

export function useFadeTransition(
  open: boolean,
  animated: boolean,
  durationMillis: number = FADE_TRANSITION_MILLIS,
): FadeState {
  const [previousOpen, setPreviousOpen] = useState(open);
  const [leaving, setLeaving] = useState(false);
  const [entered, setEntered] = useState(false);
  if (open !== previousOpen) {
    setPreviousOpen(open);
    setLeaving(!open && animated);
  }

  useEffect(() => {
    if (!open || !animated) return;
    // The hidden state must be painted once, otherwise the fade-in doesn't run.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        setEntered(true);
      });
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [open, animated]);

  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => {
      setLeaving(false);
      setEntered(false);
    }, durationMillis);
    return () => {
      clearTimeout(timer);
    };
  }, [leaving, durationMillis]);

  return {
    mounted: open || leaving,
    shown: open && (entered || !animated),
  };
}
