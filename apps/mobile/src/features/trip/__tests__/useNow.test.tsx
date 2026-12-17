// The trip day's clock (05 M36): it moves every 30 s so a screen left open sees a button open without a tap.
import { act, renderHook } from '@testing-library/react-native';

import { NOW_TICK_MS, useNow } from '../useNow';

describe('useNow', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-17T07:00:00Z'));
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('starts at the current time', async () => {
    const { result } = await renderHook(() => useNow());
    expect(result.current.toISOString()).toBe('2026-12-17T07:00:00.000Z');
  });

  it('reads the clock again every 30 seconds, and not before', async () => {
    const { result } = await renderHook(() => useNow());
    await act(() => {
      jest.advanceTimersByTime(NOW_TICK_MS - 1);
    });
    expect(result.current.toISOString()).toBe('2026-12-17T07:00:00.000Z');
    await act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(result.current.toISOString()).toBe('2026-12-17T07:00:30.000Z');
  });

  it('stops its timer when the screen goes away', async () => {
    const stop = jest.spyOn(globalThis, 'clearInterval');
    const { unmount } = await renderHook(() => useNow());
    expect(stop).not.toHaveBeenCalled();
    await unmount();
    expect(stop).toHaveBeenCalledTimes(1);
    stop.mockRestore();
  });
});
