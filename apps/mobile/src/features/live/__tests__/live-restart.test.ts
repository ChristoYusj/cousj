// B38a client part 4 (04 §5.2; 08 L-6): after a roster change the server ends the session and tells the driver's
// app (live.restart); the app starts a session on a new topic and switches the running task to it. A switch that
// fails leaves the old channel on an ended session, so any failure stops sharing. Ports mocked; no device run.
import type { LiveSessionStarted } from '@cousj/schemas';
import { createLiveRestart, watchLiveRestart, type LiveRestartPorts } from '../live-restart';

const S1 = 'a3a00000-0000-4000-8000-000000000001';
const S2 = 'a3a00000-0000-4000-8000-000000000002';
const S3 = 'a3a00000-0000-4000-8000-000000000003';
const TRIP = '6f1c2d3e-4b5a-4c6d-8e7f-9a0b1c2d3e4f';
const UID = '3c9d1e2f-5a6b-4c7d-8e9f-0a1b2c3d4e5f';
const started = (id: string): LiveSessionStarted => ({
  sessionId: id,
  topic: `live:${id}`,
  expiresAt: '2026-12-19T09:30:00+00:00',
});
const flush = async () => {
  for (let i = 0; i < 10; i += 1) await Promise.resolve();
};

/** Ports that behave like the task: a switch moves the current session, a stop clears it. */
function fake(first = S1) {
  const calls: string[] = [];
  const next: Array<LiveSessionStarted | null | Error> = [];
  const state = {
    current: first as string | undefined,
    switchError: undefined as Error | undefined,
    stopError: undefined as Error | undefined,
  };
  const ports: LiveRestartPorts = {
    currentSessionId: () => state.current,
    start: jest.fn(() => {
      calls.push('start');
      const answer = next.shift();
      if (answer instanceof Error) return Promise.reject(answer);
      return Promise.resolve(answer ?? null);
    }),
    switchTopic: jest.fn((session) => {
      calls.push(`switch:${session.sessionId}`);
      if (state.switchError !== undefined) return Promise.reject(state.switchError);
      state.current = session.sessionId;
      return Promise.resolve();
    }),
    stop: jest.fn(() => {
      calls.push('stop');
      state.current = undefined;
      return state.stopError === undefined ? Promise.resolve() : Promise.reject(state.stopError);
    }),
  };
  return { ports, calls, next, state };
}

describe('createLiveRestart', () => {
  it('starts a session and switches the task to its topic, and stops nothing', async () => {
    const f = fake();
    f.next.push(started(S2));
    await createLiveRestart(f.ports)({ sessionId: S1 });
    expect(f.calls).toEqual(['start', `switch:${S2}`]);
    expect(f.ports.switchTopic).toHaveBeenCalledWith({ sessionId: S2, topic: `live:${S2}` });
  });

  it('ignores a restart for a session the task is no longer on', async () => {
    const f = fake(S2);
    await createLiveRestart(f.ports)({ sessionId: S1 });
    expect(f.calls).toEqual([]);
  });

  it('starts nothing when no sharing runs (a restart must never begin a session by itself)', async () => {
    const f = fake();
    f.state.current = undefined;
    await createLiveRestart(f.ports)({ sessionId: S1 });
    expect(f.calls).toEqual([]);
  });

  it('stops sharing when the new session cannot be started', async () => {
    const f = fake();
    f.next.push(null);
    await createLiveRestart(f.ports)({ sessionId: S1 });
    expect(f.calls).toEqual(['start', 'stop']);
  });

  it('stops sharing when the start throws', async () => {
    const f = fake();
    f.next.push(new Error('network'));
    await createLiveRestart(f.ports)({ sessionId: S1 });
    expect(f.calls).toEqual(['start', 'stop']);
  });

  it('stops sharing when the switch is rejected, and does not start a second time', async () => {
    const f = fake();
    f.next.push(started(S2));
    f.state.switchError = new Error('live_join_failed');
    await createLiveRestart(f.ports)({ sessionId: S1 });
    expect(f.calls).toEqual(['start', `switch:${S2}`, 'stop']);
  });

  it('never rejects, even when the stop itself fails', async () => {
    const f = fake();
    f.next.push(started(S2));
    f.state.switchError = new Error('live_join_failed');
    f.state.stopError = new Error('native');
    await expect(createLiveRestart(f.ports)({ sessionId: S1 })).resolves.toBeUndefined();
  });

  it('does not move or stop a task that started on another trip while the start was running', async () => {
    const f = fake();
    f.next.push(started(S2));
    (f.ports.start as jest.Mock).mockImplementationOnce(() => {
      f.calls.push('start');
      f.state.current = S3; // sharing on trip A ended and trip B began meanwhile
      return Promise.resolve(started(S2));
    });
    await createLiveRestart(f.ports)({ sessionId: S1 });
    expect(f.calls).toEqual(['start']);
  });

  it('does not stop a task that started on another trip when the start failed', async () => {
    const f = fake();
    (f.ports.start as jest.Mock).mockImplementationOnce(() => {
      f.calls.push('start');
      f.state.current = S3;
      return Promise.resolve(null);
    });
    await createLiveRestart(f.ports)({ sessionId: S1 });
    expect(f.calls).toEqual(['start']);
  });

  it('does not stop a task that started on another trip while the switch was joining and then failed', async () => {
    const f = fake();
    f.next.push(started(S2));
    (f.ports.switchTopic as jest.Mock).mockImplementationOnce(() => {
      f.calls.push(`switch:${S2}`);
      f.state.current = S3; // trip B began sharing while the switch joined; the join then failed
      return Promise.reject(new Error('live_join_failed'));
    });
    await createLiveRestart(f.ports)({ sessionId: S1 });
    expect(f.calls).toEqual(['start', `switch:${S2}`]);
  });

  it('runs two restarts one after the other, the second for the session the first started', async () => {
    const f = fake();
    f.next.push(started(S2), started(S3));
    const onRestart = createLiveRestart(f.ports);
    const first = onRestart({ sessionId: S1 });
    const second = onRestart({ sessionId: S2 }); // S2 ended again before the first switch finished
    await Promise.all([first, second]);
    expect(f.calls).toEqual(['start', `switch:${S2}`, 'start', `switch:${S3}`]);
  });

  it('starts nothing for a queued restart once an earlier one has stopped sharing', async () => {
    const f = fake();
    f.next.push(null);
    const onRestart = createLiveRestart(f.ports);
    await Promise.all([onRestart({ sessionId: S1 }), onRestart({ sessionId: S2 })]);
    expect(f.calls).toEqual(['start', 'stop']);
  });
});

describe('createLiveRestart, what the caller hears', () => {
  it('tells the caller the new session after the switch worked, and not before', async () => {
    const f = fake();
    f.next.push(started(S2));
    const heard: string[] = [];
    f.ports.switched = (session) => heard.push(`${f.calls.join('>')}|${session.expiresAt}`);
    await createLiveRestart(f.ports)({ sessionId: S1 });
    expect(heard).toEqual([`start>switch:${S2}|2026-12-19T09:30:00+00:00`]);
  });

  it('tells the caller after a stop, once, and nothing when the restart was stale', async () => {
    const f = fake();
    f.next.push(null);
    let stopped = 0;
    f.ports.stopped = () => (stopped += 1);
    const restart = createLiveRestart(f.ports);
    await restart({ sessionId: S1 });
    await restart({ sessionId: S1 }); // sharing is gone: the second event is old
    expect(f.calls).toEqual(['start', 'stop']);
    expect(stopped).toBe(1);
  });

  it('says nothing for a switch that failed while sharing moved to another trip', async () => {
    const f = fake();
    f.next.push(started(S2));
    f.state.switchError = new Error('join');
    f.ports.switchTopic = jest.fn(() => {
      f.state.current = S3;
      return Promise.reject(new Error('join'));
    });
    let stopped = 0;
    f.ports.stopped = () => (stopped += 1);
    await createLiveRestart(f.ports)({ sessionId: S1 });
    expect(stopped).toBe(0);
  });
});

describe('watchLiveRestart', () => {
  type Handlers = { onRestart(restart: { sessionId: string }): void; onJoined(): void };
  function watching() {
    const f = fake();
    const unsubscribe = jest.fn();
    let heard: Handlers | undefined;
    const subscribe = jest.fn((_uid: string, handlers: Handlers) => {
      heard = handlers;
      return { unsubscribe };
    });
    return {
      f,
      unsubscribe,
      subscribe,
      restart: (id: string) => heard?.onRestart({ sessionId: id }),
      joined: () => heard?.onJoined(),
    };
  }

  it("listens on the driver's own user topic and runs the restart it hears", async () => {
    const w = watching();
    w.f.next.push(started(S2));
    watchLiveRestart(UID, TRIP, { subscribe: w.subscribe, ports: w.f.ports });
    expect(w.subscribe).toHaveBeenCalledWith(UID, expect.any(Object));
    w.restart(S1);
    await flush();
    expect(w.f.calls).toEqual(['start', `switch:${S2}`]);
  });

  it('never starts a session when the topic is joined: start_live_session would make one after a cap', async () => {
    const w = watching();
    watchLiveRestart(UID, TRIP, { subscribe: w.subscribe, ports: w.f.ports });
    w.joined();
    await flush();
    expect(w.f.calls).toEqual([]);
  });

  it('leaves the topic once on stop, and hears nothing after it', async () => {
    const w = watching();
    const watch = watchLiveRestart(UID, TRIP, { subscribe: w.subscribe, ports: w.f.ports });
    watch.stop();
    watch.stop();
    w.restart(S1);
    await flush();
    expect(w.unsubscribe).toHaveBeenCalledTimes(1);
    expect(w.f.calls).toEqual([]);
  });

  it('hands the switch and the stop to the hooks it is given', async () => {
    const w = watching();
    const heard: string[] = [];
    w.f.next.push(started(S2), null);
    watchLiveRestart(
      UID,
      TRIP,
      { subscribe: w.subscribe, ports: w.f.ports },
      {
        switched: (session) => heard.push(`switched:${session.sessionId}`),
        stopped: () => heard.push('stopped'),
      },
    );
    w.restart(S1);
    await flush();
    w.restart(S2);
    await flush();
    expect(heard).toEqual([`switched:${S2}`, 'stopped']);
  });

  it('does nothing and does not throw when the topic cannot be joined', () => {
    const f = fake();
    const watch = watchLiveRestart(UID, TRIP, { subscribe: () => null, ports: f.ports });
    expect(() => watch.stop()).not.toThrow();
  });
});
