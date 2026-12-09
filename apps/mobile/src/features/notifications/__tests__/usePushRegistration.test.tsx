// The registration at each boot (05 §10.2 step 3; B25 part 3): once the signed-in shell is up, Android's
// channels are made, the token is registered if notifications are already on (never a prompt), and a new
// token is watched until the shell goes. The registrar is a fake.
import { renderHook } from '@testing-library/react-native';
import type { PushRegistrar } from '../../../lib/push';
import { usePushRegistration } from '../usePushRegistration';

// The hook's default registrar is the app's; every test here hands it a fake.
jest.mock('../../../lib/push-native', () => ({ appPushRegistrar: () => undefined }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => `t:${key}` }) }));

function fakeRegistrar() {
  const order: string[] = [];
  const remove = jest.fn(() => order.push('remove'));
  const createChannels = jest.fn((t: (key: string) => string) => {
    order.push(`channels:${t('push.channel.messages')}`);
    return Promise.resolve();
  });
  const register = jest.fn(() => {
    order.push('register');
    return Promise.resolve({ kind: 'registered' } as const);
  });
  const watch = jest.fn(() => {
    order.push('watch');
    return { remove };
  });
  const ask = jest.fn(() => Promise.resolve({ kind: 'registered' } as const));
  const unregister = jest.fn(() => Promise.resolve());
  const registrar: PushRegistrar = { createChannels, register, ask, watch, unregister };
  return { registrar, order, mocks: { ask, register, unregister, remove } };
}

async function flush() {
  for (let round = 0; round < 5; round += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

describe('usePushRegistration', () => {
  it('watches for a new token, makes the channels in the right language, then registers, once', async () => {
    const { registrar, order, mocks } = fakeRegistrar();
    const { rerender } = await renderHook(() => usePushRegistration({ active: true, registrar }));
    await flush();
    await rerender({});
    await flush();
    expect(order).toEqual(['watch', 'channels:t:push.channel.messages', 'register']);
    expect(mocks.ask).not.toHaveBeenCalled();
    expect(mocks.unregister).not.toHaveBeenCalled();
  });

  it('stops watching when the shell goes, and never unregisters on its own (sign-out does)', async () => {
    const { registrar, mocks } = fakeRegistrar();
    const { unmount } = await renderHook(() => usePushRegistration({ active: true, registrar }));
    await flush();
    await unmount();
    expect(mocks.remove).toHaveBeenCalledTimes(1);
    expect(mocks.unregister).not.toHaveBeenCalled();
  });

  it('swallows a failure, so the shell never breaks for push', async () => {
    const { registrar, mocks } = fakeRegistrar();
    mocks.register.mockImplementationOnce(() => Promise.reject(new Error('native fault')));
    await renderHook(() => usePushRegistration({ active: true, registrar }));
    await flush();
    expect(mocks.register).toHaveBeenCalledTimes(1);
  });

  // Critical review round 1 of part 3, finding 1: the shell renders while the boot runs.
  it('does nothing until the boot gate lets the member in, then registers once', async () => {
    const { registrar, order } = fakeRegistrar();
    const { rerender } = await renderHook(
      ({ active }: { active: boolean }) => usePushRegistration({ active, registrar }),
      { initialProps: { active: false } },
    );
    await flush();
    expect(order).toEqual([]);
    await rerender({ active: true });
    await flush();
    await rerender({ active: true });
    await flush();
    expect(order).toEqual(['watch', 'channels:t:push.channel.messages', 'register']);
  });

  it('stops watching when the member leaves the active state', async () => {
    const { registrar, mocks } = fakeRegistrar();
    const { rerender } = await renderHook(
      ({ active }: { active: boolean }) => usePushRegistration({ active, registrar }),
      { initialProps: { active: true } },
    );
    await flush();
    await rerender({ active: false });
    expect(mocks.remove).toHaveBeenCalledTimes(1);
    expect(mocks.unregister).not.toHaveBeenCalled();
  });
});
