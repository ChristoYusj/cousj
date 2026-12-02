// M06's server work as hooks (B24; 05 §2: a screen calls hooks, the hooks call the api-client; 05 M06, §6.1).
// useFirstRunTexts reads get_my_account_state(), then get_legal_document(kind) for each awaited text that has
// a published version, the charter first, and says whether the first run is already done (no text awaits and
// 18+ is confirmed). useAcceptFirstRun runs first-run-submit.ts's acceptFirstRun, the texts accepted at the
// versions shown. useSignOut ends the session on this phone (05 §6.1 Sign-out, step 3). The reads and the
// write each get 05 §6.1's 10 s; a read left behind by the page is aborted and its answer dropped.
import {
  getLegalDocument,
  getMyAccountState,
  type AccountState,
  type AccountStateClient,
  type AwaitedDocumentKind,
  type LegalDocument,
  type LegalDocumentClient,
} from '@cousj/api-client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { AppError } from '../../lib/errors';
import { getSupabase } from '../../lib/supabase';
import { acceptFirstRun, type FirstRunResult } from './first-run-submit';

/** 05 §6.1's limit on the boot's reads, kept here for M06's reads and its Continue. */
const LIMIT_MS = 10_000;

/** The order the texts are shown in, whatever order the server listed them in (as Continue sends them). */
const ORDER: Record<AwaitedDocumentKind, number> = { charter: 0, privacy_notice: 1 };

// A call that rejected (a client set to throw): nothing it said is kept.
const UNKNOWN: AppError = { code: 'unknown', params: {} };

type Awaiting = AccountState['documentsAwaiting'];

/** What M06 shows: the texts, the read's error, or nothing, since the first run is already done. */
export type FirstRunTexts =
  | { status: 'loading' }
  | { status: 'failed'; error: AppError }
  | { status: 'onboarded' }
  | {
      status: 'ready';
      /** The published texts, the charter first. */
      documents: readonly LegalDocument[];
      /** What Continue accepts: each awaited text at the version shown, or null when none is published. */
      awaiting: Awaiting;
    };

/** The part of the Supabase client the reads use. */
export type FirstRunReadClient = AccountStateClient & LegalDocumentClient;

/** M06's reads, under one signal. */
export async function readFirstRunTexts(
  client: FirstRunReadClient,
  signal: AbortSignal,
): Promise<Exclude<FirstRunTexts, { status: 'loading' }>> {
  const state = await getMyAccountState(client, signal);
  if (state.error !== null) return { status: 'failed', error: state.error };
  const { documentsAwaiting, ageConfirmed } = state.data;
  if (documentsAwaiting.length === 0 && ageConfirmed) return { status: 'onboarded' };
  const published = documentsAwaiting
    .filter(({ version }) => version !== null)
    .sort((a, b) => ORDER[a.kind] - ORDER[b.kind]);
  const reads = await Promise.all(
    published.map(({ kind }) => getLegalDocument(client, kind, signal)),
  );
  const documents: LegalDocument[] = [];
  for (const read of reads) {
    if (read.error !== null) return { status: 'failed', error: read.error };
    documents.push(read.data);
  }
  // The version accepted is the one the member was shown, which may be newer than the state's.
  const awaiting = documentsAwaiting.map(({ kind, version }) => ({
    kind,
    version: documents.find((document) => document.kind === kind)?.version ?? version,
  }));
  return { status: 'ready', documents, awaiting };
}

/** M06's texts; `retry` reads them again, `retrying` is true until that answer comes. */
export function useFirstRunTexts(): { texts: FirstRunTexts; retrying: boolean; retry: () => void } {
  const [texts, setTexts] = useState<FirstRunTexts>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [retrying, setRetrying] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), LIMIT_MS);
    let live = true;
    void readFirstRunTexts(getSupabase(), controller.signal)
      .catch((): FirstRunTexts => ({ status: 'failed', error: UNKNOWN }))
      .then((next) => {
        clearTimeout(timer);
        if (!live) return;
        setTexts(next);
        setRetrying(false);
      });
    return () => {
      live = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [attempt]);
  const retry = useCallback(() => {
    setRetrying(true);
    setAttempt((count) => count + 1);
  }, []);
  return { texts, retrying, retry };
}

/** M06's Continue: `submitting` is true while it runs. */
export function useAcceptFirstRun(): {
  submitting: boolean;
  accept: (awaiting: Awaiting) => Promise<FirstRunResult>;
} {
  const [submitting, setSubmitting] = useState(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const accept = useCallback(async (awaiting: Awaiting): Promise<FirstRunResult> => {
    setSubmitting(true);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), LIMIT_MS);
    try {
      return await acceptFirstRun(getSupabase(), awaiting, controller.signal);
    } catch {
      return { ok: false, error: UNKNOWN };
    } finally {
      clearTimeout(timer);
      if (mounted.current) setSubmitting(false);
    }
  }, []);
  return { submitting, accept };
}

/**
 * Ends the session on this phone only (05 §6.1 Sign-out, step 3, the one step whose pieces are on main).
 * B08b's sign-out, which runs every step, takes its place when the sign-in branches merge.
 */
export function useSignOut(): () => Promise<void> {
  return useCallback(async () => {
    await getSupabase().auth.signOut({ scope: 'local' });
  }, []);
}
