// Sign out (05 §6.1 Sign-out; 08 §5.7). The student's rule of Sat 28 Nov 2026 ("B on test server only"):
// the session always ends in the app, even when GoTrue cannot be reached; on the test login server
// (Keycloak, never in the production build) the app then also opens Keycloak's logout page in the auth
// session, so the next persona meets a clean sign-in form; with Microsoft Entra it stays in the app only.
import {
  KEYCLOAK_CLIENT_ID,
  SIGN_OUT_REDIRECT_PATH,
  endSessionFor,
  signOut,
  type SignOutDeps,
} from '../sign-in';

const KEY = 'sb-cousj-auth-token';
const END_SESSION =
  'http://idp.127.0.0.1.sslip.io:8080/realms/usj-dev/protocol/openid-connect/logout';
const SIGNED_OUT = 'cousj-dev://auth/signed-out';

class FetchFailure extends Error {
  override name = 'AuthRetryableFetchError';
}

function fakes(
  options: {
    error?: Error;
    rejects?: Error;
    browser?: { type: string } | Error;
    channels?: Error;
  } = {},
) {
  const order: string[] = [];
  const stored = new Map([
    [KEY, 'sealed session'],
    [`${KEY}-flows-code-verifier`, '["abc"]'],
    [`${KEY}-flow-abc-code-verifier`, 'sealed verifier'],
  ]);
  const browser = {
    openAuthSessionAsync: jest.fn((url: string, redirect: string) => {
      order.push(`browser ${url} -> ${redirect}`);
      return options.browser instanceof Error
        ? Promise.reject(options.browser)
        : Promise.resolve(options.browser ?? { type: 'success', url: SIGNED_OUT });
    }),
  };
  const client = {
    removeAllChannels: jest.fn(() => {
      order.push('channels');
      return options.channels === undefined
        ? Promise.resolve([])
        : Promise.reject(options.channels);
    }),
    auth: {
      signOut: jest.fn((scope?: { scope?: string }) => {
        order.push(`signOut ${scope?.scope ?? 'global'}`);
        // supabase-js removes the stored session itself when it can (08 §5.7).
        if (options.rejects !== undefined) return Promise.reject(options.rejects);
        if (options.error === undefined) stored.clear();
        return Promise.resolve({ error: options.error ?? null });
      }),
    },
  };
  const store = {
    getItem: jest.fn((key: string) => Promise.resolve(stored.get(key) ?? null)),
    removeItem: jest.fn((key: string) => {
      order.push(`remove ${key}`);
      stored.delete(key);
      return Promise.resolve();
    }),
  };
  // M01's retry() (useBoot): the boot gate's re-run when supabase-js emitted no SIGNED_OUT (#209).
  const rerunBoot = jest.fn(() => {
    order.push('boot');
    return Promise.resolve(null);
  });
  const deps = (endSession: string | null): SignOutDeps =>
    ({
      client,
      store,
      storageKey: KEY,
      rerunBoot,
      endSession: endSession === null ? null : { browser, url: endSession, redirectTo: SIGNED_OUT },
    }) as unknown as SignOutDeps;
  return { order, stored, browser, client, store, rerunBoot, deps };
}

describe('signOut, Microsoft Entra (production): in the app only', () => {
  it('closes the channels, then ends the session with scope local, and opens nothing', async () => {
    const { order, stored, browser, deps } = fakes();
    await signOut(deps(null));
    expect(order).toEqual(['channels', 'signOut local']);
    expect(stored.size).toBe(0);
    expect(browser.openAuthSessionAsync).not.toHaveBeenCalled();
  });

  it('removes the stored session itself when supabase-js could not end it (an expired token, GoTrue unreachable)', async () => {
    const { stored, store, deps } = fakes({ error: new FetchFailure('fetch failed') });
    await expect(signOut(deps(null))).resolves.toBeUndefined();
    expect(store.removeItem).toHaveBeenCalledWith(KEY);
    expect(stored.size).toBe(0);
  });

  it('removes the flow index and each verifier it lists, so nothing is left (review round 2)', async () => {
    const { stored, store, deps } = fakes({ error: new FetchFailure('fetch failed') });
    await signOut(deps(null));
    expect(store.removeItem).toHaveBeenCalledWith(`${KEY}-flows-code-verifier`);
    expect(store.removeItem).toHaveBeenCalledWith(`${KEY}-flow-abc-code-verifier`);
    expect([...stored.keys()]).toEqual([]);
  });

  it('runs the boot gate again after its own removal, since no SIGNED_OUT fires then (#209)', async () => {
    const { order, rerunBoot, deps } = fakes({ error: new FetchFailure('fetch failed') });
    await signOut(deps(null));
    expect(rerunBoot).toHaveBeenCalledTimes(1);
    expect(order.at(-1)).toBe('boot');
  });

  it('a signOut that throws: the boot gate runs again too (#209)', async () => {
    const { rerunBoot, deps } = fakes({ rejects: new Error('lock timed out') });
    await signOut(deps(null));
    expect(rerunBoot).toHaveBeenCalledTimes(1);
  });

  it('leaves the re-run to SIGNED_OUT when supabase-js ended the session itself (#209)', async () => {
    const { rerunBoot, deps } = fakes();
    await signOut(deps(null));
    expect(rerunBoot).not.toHaveBeenCalled();
  });

  it('a re-run that fails or throws does not fail Sign out: the session is already gone (#209)', async () => {
    const rejecting = fakes({ error: new FetchFailure('fetch failed') });
    rejecting.rerunBoot.mockImplementationOnce(() => Promise.reject(new Error('boot failed')));
    await expect(signOut(rejecting.deps(null))).resolves.toBeUndefined();
    expect(rejecting.stored.size).toBe(0);
    const throwing = fakes({ error: new FetchFailure('fetch failed') });
    throwing.rerunBoot.mockImplementationOnce(() => {
      throw new Error('boot threw');
    });
    await expect(signOut(throwing.deps(null))).resolves.toBeUndefined();
    expect(throwing.stored.size).toBe(0);
  });

  it('still ends the session when closing the channels fails', async () => {
    const { stored, client, deps } = fakes({ channels: new Error('socket closed') });
    await signOut(deps(null));
    expect(client.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(stored.size).toBe(0);
  });
});

describe('signOut, the test login server (Keycloak): the app, then Keycloak’s logout page', () => {
  const LOGOUT = endSessionFor(
    { provider: 'keycloak', appEnv: 'development', endSessionUrl: END_SESSION },
    SIGNED_OUT,
  );

  it('opens the logout page in the auth session only after the app’s session is gone', async () => {
    const { order, stored, deps } = fakes();
    await signOut(deps(LOGOUT));
    expect(order).toEqual(['channels', 'signOut local', `browser ${LOGOUT} -> ${SIGNED_OUT}`]);
    expect(stored.size).toBe(0);
  });

  it.each([
    ['a cancelled confirm', { type: 'cancel' }],
    ['a dismissed page', { type: 'dismiss' }],
    ['a browser that cannot open', new Error('no browser')],
  ])('%s still leaves the app signed out', async (_label, answer) => {
    const { stored, client, deps } = fakes({ browser: answer });
    await expect(signOut(deps(LOGOUT))).resolves.toBeUndefined();
    expect(client.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(stored.size).toBe(0);
  });

  it('a signOut that throws: the stored session is removed and the logout page still opens (review round 2)', async () => {
    const { order, stored, deps } = fakes({ rejects: new Error('lock timed out') });
    await expect(signOut(deps(LOGOUT))).resolves.toBeUndefined();
    expect([...stored.keys()]).toEqual([]);
    expect(order.at(-1)).toBe(`browser ${LOGOUT} -> ${SIGNED_OUT}`);
  });

  it('opens the logout page even when GoTrue could not be reached, after removing the session itself', async () => {
    const { order, stored, deps } = fakes({ error: new FetchFailure('fetch failed') });
    await signOut(deps(LOGOUT));
    expect(order).toEqual([
      'channels',
      'signOut local',
      `remove ${KEY}`,
      `remove ${KEY}-user`,
      `remove ${KEY}-code-verifier`,
      `remove ${KEY}-flow-abc-code-verifier`,
      `remove ${KEY}-flows-code-verifier`,
      'boot',
      `browser ${LOGOUT} -> ${SIGNED_OUT}`,
    ]);
    expect(stored.size).toBe(0);
  });
});

describe('endSessionFor (which build opens Keycloak’s logout page)', () => {
  it('is the end-session endpoint with the client and the way back to the app (no id_token_hint: the app holds none)', () => {
    const url = new URL(
      endSessionFor(
        { provider: 'keycloak', appEnv: 'staging', endSessionUrl: END_SESSION },
        SIGNED_OUT,
      ) ?? '',
    );
    expect(`${url.origin}${url.pathname}`).toBe(END_SESSION);
    expect([...url.searchParams.keys()].sort()).toEqual(['client_id', 'post_logout_redirect_uri']);
    expect(url.searchParams.get('client_id')).toBe(KEYCLOAK_CLIENT_ID);
    expect(KEYCLOAK_CLIENT_ID).toBe('cousj-supabase');
    expect(url.searchParams.get('post_logout_redirect_uri')).toBe(SIGNED_OUT);
    expect(SIGNED_OUT.endsWith(SIGN_OUT_REDIRECT_PATH)).toBe(true);
  });

  it.each([
    ['Microsoft Entra', { provider: 'azure', appEnv: 'staging', endSessionUrl: END_SESSION }],
    [
      'the production build',
      { provider: 'keycloak', appEnv: 'production', endSessionUrl: END_SESSION },
    ],
    [
      'a build with no end-session URL',
      { provider: 'keycloak', appEnv: 'e2e', endSessionUrl: undefined },
    ],
    ['no known provider', { provider: null, appEnv: 'development', endSessionUrl: END_SESSION }],
  ] as const)('is null for %s: Sign out stays in the app only', (_label, build) => {
    expect(endSessionFor(build, SIGNED_OUT)).toBeNull();
  });
});
