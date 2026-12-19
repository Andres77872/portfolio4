import { useEffect, useRef, useState } from 'react';

/** Keep the thumb and readout responsive during a drag. Recompute expensive
 * results on release or a brief pause. Keyboard edits take effect immediately. */
export function useSliderPreview<T>(value: T, apply: (next: T) => void, onStart?: () => void) {
  const dragging = useRef(false);
  const [draft, setDraft] = useState<T | null>(null);

  useEffect(() => {
    if (draft === null) return;
    const timer = window.setTimeout(() => {
      apply(draft);
      setDraft(null);
    }, 160);
    return () => window.clearTimeout(timer);
  }, [draft, apply]);

  function finish() {
    dragging.current = false;
    if (draft !== null) {
      apply(draft);
      setDraft(null);
    }
  }

  return {
    value: draft ?? value,
    change: (next: T) => dragging.current ? setDraft(next) : apply(next),
    events: {
      onPointerDown: () => {
        dragging.current = true;
        onStart?.();
      },
      onPointerUp: finish,
      onPointerCancel: finish,
      onBlur: finish,
      onKeyDown: finish,
    },
  };
}
