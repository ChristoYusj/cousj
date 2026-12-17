// Where M17 opens (05 M17): a caller that already holds a confirmed point for a purpose hands it here before it
// opens the picker, and the picker starts there. It is taken once, so a stale point never starts a later visit.
// The point is personal data: memory only, never logged, never stored (the rule of lib/pin-result).
import type { PinPurpose } from '../../lib/pin-result';

const held = new Map<PinPurpose, { lat: number; lng: number }>();

/** The caller's confirmed point for `purpose` (null clears it). */
export function setPinStart(purpose: PinPurpose, point: { lat: number; lng: number } | null): void {
  if (point === null) held.delete(purpose);
  else held.set(purpose, { lat: point.lat, lng: point.lng });
}

/** The picker's take, once. */
export function takePinStart(purpose: PinPurpose): { lat: number; lng: number } | null {
  const point = held.get(purpose) ?? null;
  held.delete(purpose);
  return point;
}
