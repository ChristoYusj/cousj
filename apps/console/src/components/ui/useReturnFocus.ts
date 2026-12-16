// useReturnFocus (design 06 §8.3): when a dialog or sheet closes, focus goes back to the element that had it
// when it opened. Radix's own return goes to a Dialog.Trigger, and the console opens its dialogs from rows and
// buttons without one (review round 2). Pass the handler to the content's onCloseAutoFocus.
import { useCallback, useLayoutEffect, useRef } from 'react';

export function useReturnFocus(open: boolean): (event: Event) => void {
  const opener = useRef<HTMLElement | null>(null);
  // Runs before Radix moves focus into the content (its focus scope does that in a passive effect).
  useLayoutEffect(() => {
    // A mouse click in Safari focuses no button, so the body is not kept: Radix's own return applies.
    const active = document.activeElement;
    if (open && active instanceof HTMLElement && active !== document.body) opener.current = active;
  }, [open]);
  return useCallback((event: Event) => {
    const target = opener.current;
    opener.current = null;
    if (target?.isConnected === true) {
      event.preventDefault();
      target.focus();
    }
  }, []);
}
