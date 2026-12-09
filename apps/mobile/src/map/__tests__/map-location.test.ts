// Location is asked once, the first time a map opens, never at app start (Q8b, the student's answer of
// Wed 9 Dec 2026); a refusal leaves the map working (08 §16.2: foreground only, just in time).
import { locationOnMapOpen, type MapLocationPorts } from '../map-location';

function ports(over: Partial<MapLocationPorts> = {}, asked = false) {
  const calls: string[] = [];
  let wasAsked = asked;
  const p: MapLocationPorts = {
    wasAsked: () => {
      calls.push('wasAsked');
      return Promise.resolve(wasAsked);
    },
    markAsked: () => {
      calls.push('markAsked');
      wasAsked = true;
      return Promise.resolve();
    },
    request: () => {
      calls.push('request');
      return Promise.resolve(true);
    },
    check: () => {
      calls.push('check');
      return Promise.resolve(true);
    },
    ...over,
  };
  return { p, calls };
}

describe('locationOnMapOpen', () => {
  it('asks the first time, recording the ask before the prompt shows', async () => {
    const { p, calls } = ports();
    await expect(locationOnMapOpen(p)).resolves.toBe('granted');
    expect(calls).toEqual(['wasAsked', 'markAsked', 'request']);
  });

  it('never asks again on a later open: it only reads the answer', async () => {
    const { p, calls } = ports({}, true);
    await expect(locationOnMapOpen(p)).resolves.toBe('granted');
    expect(calls).toEqual(['wasAsked', 'check']);
  });

  it('a refusal, now or earlier, gives "refused"', async () => {
    const now = ports({ request: () => Promise.resolve(false) });
    await expect(locationOnMapOpen(now.p)).resolves.toBe('refused');
    const earlier = ports({ check: () => Promise.resolve(false) }, true);
    await expect(locationOnMapOpen(earlier.p)).resolves.toBe('refused');
  });

  it('fails closed: a storage or permission error gives "refused" and no prompt after it', async () => {
    const storage = ports({ wasAsked: () => Promise.reject(new Error('disk')) });
    await expect(locationOnMapOpen(storage.p)).resolves.toBe('refused');
    expect(storage.calls).not.toContain('request');
    const mark = ports({ markAsked: () => Promise.reject(new Error('disk')) });
    await expect(locationOnMapOpen(mark.p)).resolves.toBe('refused');
    expect(mark.calls).not.toContain('request');
    const os = ports({ request: () => Promise.reject(new Error('os')) });
    await expect(locationOnMapOpen(os.p)).resolves.toBe('refused');
  });

  it('two maps opening together show one prompt', async () => {
    let release: (granted: boolean) => void = () => undefined;
    const { p, calls } = ports({
      request: () => {
        calls.push('request');
        return new Promise<boolean>((resolve) => (release = resolve));
      },
    });
    const first = locationOnMapOpen(p);
    const second = locationOnMapOpen(p);
    for (let i = 0; i < 20 && !calls.includes('request'); i += 1) await Promise.resolve();
    release(true);
    await expect(Promise.all([first, second])).resolves.toEqual(['granted', 'granted']);
    expect(calls.filter((c) => c === 'request')).toHaveLength(1);
  });
});
