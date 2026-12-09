// Location for the map (Q8b, the student's answer of Wed 9 Dec 2026; 08 §16.2, L-2): foreground only, asked
// once, the first time a map opens, never at app start. Later opens only read the answer, with no prompt. A
// refusal, or any error, gives "refused", and the map works without the member's position: a pin is placed
// by hand. The position is shown on the phone only: nothing here sends, stores or logs it.
export type MapLocationAccess = 'granted' | 'refused';

/** What the platform gives; `request` may show the OS prompt, `check` never does. */
export type MapLocationPorts = {
  wasAsked: () => Promise<boolean>;
  markAsked: () => Promise<void>;
  request: () => Promise<boolean>;
  check: () => Promise<boolean>;
};

// Two maps that open together share one answer, so the member sees one prompt.
const pending = new WeakMap<MapLocationPorts, Promise<MapLocationAccess>>();

async function ask(ports: MapLocationPorts): Promise<MapLocationAccess> {
  try {
    if (await ports.wasAsked()) return (await ports.check()) ? 'granted' : 'refused';
    // Recorded before the prompt shows, so a crash or a second map never asks twice
    await ports.markAsked();
    return (await ports.request()) ? 'granted' : 'refused';
  } catch {
    return 'refused';
  }
}

export function locationOnMapOpen(ports: MapLocationPorts): Promise<MapLocationAccess> {
  const inFlight = pending.get(ports);
  if (inFlight) return inFlight;
  const answer = ask(ports).finally(() => pending.delete(ports));
  pending.set(ports, answer);
  return answer;
}
