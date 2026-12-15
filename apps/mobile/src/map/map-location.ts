// Location for the map (Q8b, the student's answer of Wed 9 Dec 2026; 08 §16.2, BR-07.1, L-2; 05 §10.1):
// foreground only, asked once, the first time a map that needs the position opens, never at app start. The OS
// prompt comes only after our explainer and a tap on Continue (BR-07.1); "Not now" asks nothing. Later opens
// only read the answer, with no prompt. A refusal, or any error, gives "refused", and the map works without
// the member's position: a pin is placed by hand. Nothing here sends, stores or logs a position.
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

/** The in-app explainer: true once the member taps Continue, false for Not now. */
export type ExplainLocation = () => Promise<boolean>;

async function ask(ports: MapLocationPorts, explain: ExplainLocation): Promise<MapLocationAccess> {
  try {
    if (await ports.wasAsked()) return (await ports.check()) ? 'granted' : 'refused';
    // Recorded before the explainer shows, so a crash or a second map never asks twice
    await ports.markAsked();
    if (!(await explain())) return 'refused';
    return (await ports.request()) ? 'granted' : 'refused';
  } catch {
    return 'refused';
  }
}

export function locationOnMapOpen(
  ports: MapLocationPorts,
  explain: ExplainLocation,
): Promise<MapLocationAccess> {
  const inFlight = pending.get(ports);
  if (inFlight) return inFlight;
  const answer = ask(ports, explain).finally(() => pending.delete(ports));
  pending.set(ports, answer);
  return answer;
}
