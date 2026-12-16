// The pin picker's hand-back (05 M17 Actions: Confirm "returns { point, label } to the caller"; B27, B28): M17
// puts the confirmed point for its purpose, then goes back; the caller takes it once, when it is focused
// again. A point is taken once: a second take, or a take for another purpose, finds nothing, so a stale point
// never fills a later form.
import { putPinResult, takePinResult } from './pin-result';

const kaslik = { lat: 33.98123, lng: 35.61765, label: 'Kaslik exit', driveToCampusS: 1200 };

describe('pin-result', () => {
  beforeEach(() => {
    takePinResult('departure');
    takePinResult('destination');
  });

  it('hands the confirmed point to the caller of its purpose, once', () => {
    putPinResult('departure', kaslik);
    expect(takePinResult('departure')).toEqual(kaslik);
    expect(takePinResult('departure')).toBeNull();
  });

  it('keeps each purpose apart', () => {
    putPinResult('destination', kaslik);
    expect(takePinResult('departure')).toBeNull();
    expect(takePinResult('destination')).toEqual(kaslik);
  });

  it('keeps only the last point put for a purpose', () => {
    putPinResult('departure', kaslik);
    putPinResult('departure', { ...kaslik, label: 'Jounieh, the port' });
    expect(takePinResult('departure')?.label).toBe('Jounieh, the port');
  });

  it('refuses a point that is not a number in degrees', () => {
    expect(() => putPinResult('departure', { ...kaslik, lat: Number.NaN })).toThrow();
    expect(() => putPinResult('departure', { ...kaslik, lng: 200 })).toThrow();
    expect(takePinResult('departure')).toBeNull();
  });
});
