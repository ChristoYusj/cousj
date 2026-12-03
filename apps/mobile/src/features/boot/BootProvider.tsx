// The boot gate's provider (05 §6.1, M01; B24): reads the session, runs the boot runner and gives the state to
// useBoot(). The session is supabase-js's getSession(): a session is `present`; none is `none`; a stored one
// whose refresh the server refused comes back as no session with an error, `expired` (M01's
// auth.session_expired). A refresh that found no network (auth-js's AuthRetryableFetchError) keeps the
// session in storage, so it stays `present` and the runner's own `network` reading routes on the
// account_state_cache. The device's connection is not read (a network-state library would be a new
// dependency): `online` is true and the runner finds offline itself. onAuthStateChange's SIGNED_IN and
// SIGNED_OUT run the boot again (05 §6.1 "Any time"); a run that a newer one superseded is dropped.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Platform } from 'react-native';
import { getBuildInfo } from '../../lib/buildInfo';
import { getSupabase } from '../../lib/supabase';
import type { CacheStore } from './account-cache';
import type { BootInput, BootState } from './boot-machine';
import { runBoot, type BootClient } from './boot-runner';

/** The part of the Supabase client the boot gate uses: the boot runner's RPCs and the auth session. */
export type BootSessionClient = BootClient & {
  auth: {
    getSession(): Promise<{ data: { session: unknown }; error: { name: string } | null }>;
    onAuthStateChange(callback: (event: string, session: unknown) => void): {
      data: { subscription: { unsubscribe(): void } };
    };
  };
};

export interface BootValue {
  /** null while the boot runs (M01's splash). */
  state: BootState | null;
  /** M01's Try again: runs the boot again. */
  retry(): void;
}

const BootContext = createContext<BootValue | null>(null);

/** The events after which the boot runs again (05 §6.1). */
const RERUN_EVENTS = new Set(['SIGNED_IN', 'SIGNED_OUT']);

async function readSession(auth: BootSessionClient['auth']): Promise<BootInput['session']> {
  const { data, error } = await auth.getSession();
  if (data.session !== null) return 'present';
  if (error === null) return 'none';
  return error.name === 'AuthRetryableFetchError' ? 'present' : 'expired';
}

function readBuild(): BootInput['build'] {
  // A build that reports no version is too old for decideBoot (isBelow): it is never let through.
  return {
    platform: Platform.OS === 'ios' ? 'ios' : 'android',
    version: getBuildInfo().version ?? '',
  };
}

export interface BootProviderProps {
  children: ReactNode;
  /** The app's Supabase client when left out. */
  client?: BootSessionClient;
  /** AsyncStorage when left out. */
  cache?: CacheStore;
}

export function BootProvider({ children, client, cache }: BootProviderProps) {
  const [state, setState] = useState<BootState | null>(null);
  const latest = useRef(0);
  const live = useRef(true);
  const source = useRef<BootSessionClient | undefined>(client);

  const run = useCallback(async () => {
    latest.current += 1;
    const id = latest.current;
    source.current ??= getSupabase();
    const boot = source.current;
    let next: BootState;
    try {
      const session = await readSession(boot.auth);
      next = await runBoot({ client: boot, session, online: true, build: readBuild(), cache });
    } catch {
      next = { kind: 'unreachable' };
    }
    if (live.current && id === latest.current) setState(next);
  }, [cache]);

  useEffect(() => {
    live.current = true;
    source.current ??= getSupabase();
    void run();
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const { data } = source.current.auth.onAuthStateChange((event) => {
      if (!RERUN_EVENTS.has(event)) return;
      // Out of the auth callback first: supabase-js holds its lock while it calls it, and the run reads the
      // session again (supabase-js's own advice for onAuthStateChange).
      const timer = setTimeout(() => {
        timers.delete(timer);
        void run();
      }, 0);
      timers.add(timer);
    });
    return () => {
      live.current = false;
      for (const timer of timers) clearTimeout(timer);
      data.subscription.unsubscribe();
    };
  }, [run]);

  const retry = useCallback(() => {
    setState(null);
    void run();
  }, [run]);

  const value = useMemo(() => ({ state, retry }), [state, retry]);
  return <BootContext.Provider value={value}>{children}</BootContext.Provider>;
}

/** The boot state and M01's Try again. */
export function useBoot(): BootValue {
  const value = useContext(BootContext);
  if (value === null) throw new Error('useBoot must be used inside BootProvider');
  return value;
}
