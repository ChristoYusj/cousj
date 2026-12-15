// @cousj/net (design 08 §15.5; B15 part 3b): safeFetch, the one way an Edge Function calls out.
export {
  DEFAULT_MAX_BYTES,
  DEFAULT_TIMEOUT_MS,
  SafeFetchError,
  safeFetch,
  type SafeFetchOptions,
  type SafeFetchReason,
  type SafeResponse,
} from './safe-fetch.ts';
