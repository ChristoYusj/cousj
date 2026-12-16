// "How CoUSJ works" once (05 M11 S0-88; B24): M06's Continue asks for the sheet, Home shows it until Got it,
// then never again. Kept in memory: first run happens once per account, so the request is made once, and the
// app writes nothing to the phone for it (05 §7.6's inventory is unchanged). A member who onboarded on another
// phone saw it there. If the app is closed before Got it, the sheet is not shown again (accepted: it teaches,
// it records nothing the server needs).
import { useCallback, useSyncExternalStore } from 'react';

let pending = false;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const snapshot = () => pending;

/** M06's Continue went through: Home opens with the sheet up. */
export function showHowItWorksOnce(): void {
  pending = true;
  emit();
}

/** Whether Home shows the sheet, and Got it, which closes it for good. */
export function useHowItWorksIntro(): { visible: boolean; gotIt: () => void } {
  const visible = useSyncExternalStore(subscribe, snapshot, snapshot);
  const gotIt = useCallback(() => {
    pending = false;
    emit();
  }, []);
  return { visible, gotIt };
}
