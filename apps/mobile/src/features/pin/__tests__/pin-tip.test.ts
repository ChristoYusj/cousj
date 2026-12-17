// The privacy tip's counter (05 M17; S0-92 P1): open in full the first 3 times a member opens the picker for a
// purpose, then the "About this point" row. The count is a plain number kept on the phone, per purpose: it is
// not personal data and is never sent.
import { act, renderHook } from '@testing-library/react-native';
import { PIN_TIP_OPENS, usePinTip, type TipStore } from '../pin-tip';

function store(initial: Record<string, string> = {}) {
  const data = { ...initial };
  const port: TipStore = {
    get: (key) => Promise.resolve(data[key] ?? null),
    set: (key, value) => {
      data[key] = value;
      return Promise.resolve();
    },
  };
  return { port, data };
}

const settle = () => act(() => Promise.resolve());

async function open(port: TipStore, purpose: 'departure' | 'pickup' = 'departure') {
  const hook = await renderHook(() => usePinTip(purpose, port));
  await settle();
  await settle();
  return hook;
}

describe('usePinTip', () => {
  it('is open the first 3 times for a purpose, then a row', async () => {
    const { port } = store();
    const seen: string[] = [];
    for (let i = 0; i < 5; i += 1) {
      const hook = await open(port);
      seen.push(hook.result.current.tip);
      await hook.unmount();
    }
    expect(PIN_TIP_OPENS).toBe(3);
    expect(seen).toEqual(['open', 'open', 'open', 'row', 'row']);
  });

  it('counts each purpose on its own', async () => {
    const { port } = store({ 'pin_tip_opens:departure': '3' });
    expect((await open(port, 'departure')).result.current.tip).toBe('row');
    expect((await open(port, 'pickup')).result.current.tip).toBe('open');
  });

  it('keeps only a count, never above the limit, and nothing else', async () => {
    const { port, data } = store({ 'pin_tip_opens:departure': '3' });
    await open(port);
    expect(data).toEqual({ 'pin_tip_opens:departure': '3' });
  });

  it('Got it closes the tip to the row, and the row opens it again, without counting', async () => {
    const { port, data } = store();
    const hook = await open(port);
    expect(hook.result.current.tip).toBe('open');
    await act(() => hook.result.current.dismiss());
    expect(hook.result.current.tip).toBe('row');
    await act(() => hook.result.current.reopen());
    expect(hook.result.current.tip).toBe('open');
    expect(data['pin_tip_opens:departure']).toBe('1');
  });

  it('reads a damaged count as a first open, and a storage error as open (tell the member)', async () => {
    const damaged = store({ 'pin_tip_opens:departure': 'abc' });
    expect((await open(damaged.port)).result.current.tip).toBe('open');
    const broken: TipStore = {
      get: () => Promise.reject(new Error('disk')),
      set: () => Promise.reject(new Error('disk')),
    };
    expect((await open(broken)).result.current.tip).toBe('open');
  });
});
