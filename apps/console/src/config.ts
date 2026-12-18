// The console's public values (design 06 AC-5, §7.2; 01 class C1): VITE_* build values, inlined into the bundle
// in plain text, and the host's /config.js (B18c), a file deploy.sh writes beside the build from the host's
// public names; the host's value wins, so one build serves any host. None is ever a secret (R-1). Validated
// with zod at start-up by main.tsx; the error names the variable and never prints its value. The rules follow
// the app's (apps/mobile/src/lib/env.ts).
import { z } from 'zod';

// No JIT: zod-jitless.ts, main.tsx's first import, turns it off before any schema is built (06 R-7); this
// file imports it too, so its own schemas never probe for eval whoever loads it first.
import './zod-jitless';

export type AppEnv = 'local' | 'staging' | 'production';

export interface Config {
  apiUrl: string;
  publishableKey: string;
  appEnv: AppEnv;
  /** The IdP end-session URL per `auth.provider` value, for sign-out (06 §4.4; B19). */
  idpEndSessionUrls: { keycloak?: string | undefined; azure?: string | undefined };
}

export type RawEnv = Record<
  'VITE_API_URL' | 'VITE_SUPABASE_PUBLISHABLE_KEY' | 'VITE_APP_ENV' | 'VITE_IDP_END_SESSION_URLS',
  string | undefined
>;

/** A URL with no user name and no password in it. */
function withoutCredentials(value: string): boolean {
  try {
    const url = new URL(value);
    return url.username === '' && url.password === '';
  } catch {
    return false;
  }
}

const https = z.url({ protocol: /^https$/ }).refine((value) => withoutCredentials(value));

const endSessionUrls = z
  .string()
  .optional()
  .transform((value, context): unknown => {
    if (value === undefined || value === '') return {};
    try {
      return JSON.parse(value);
    } catch {
      context.addIssue({ code: 'custom', message: 'not JSON' });
      return z.NEVER;
    }
  })
  .pipe(z.strictObject({ keycloak: https.optional(), azure: https.optional() }));

export function parseConfig(source: RawEnv): Config {
  const local = source.VITE_APP_ENV === 'local';
  const schema = z.object({
    // Plain HTTP only to the local stack (01 §5.2.4, 06 §7.1); TLS everywhere else.
    VITE_API_URL: z
      .url({ protocol: local ? /^https?$/ : /^https$/ })
      .refine((value) => withoutCredentials(value)),
    // The publishable key only: a secret key or a legacy JWT must never reach the bundle (R-1).
    VITE_SUPABASE_PUBLISHABLE_KEY: z.string().regex(/^sb_publishable_[A-Za-z0-9_-]+$/),
    VITE_APP_ENV: z.enum(['local', 'staging', 'production']),
    VITE_IDP_END_SESSION_URLS: endSessionUrls,
  });
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    const names = [...new Set(parsed.error.issues.map((issue) => String(issue.path[0])))];
    throw new Error(
      `Invalid build-time configuration: ${names.join(', ')} (see apps/console/.env.example)`,
    );
  }
  return {
    apiUrl: parsed.data.VITE_API_URL,
    publishableKey: parsed.data.VITE_SUPABASE_PUBLISHABLE_KEY,
    appEnv: parsed.data.VITE_APP_ENV,
    idpEndSessionUrls: parsed.data.VITE_IDP_END_SESSION_URLS,
  };
}

/** This build's values: each import.meta.env.VITE_* is written out, so Vite can inline it. */
export function readBuildEnv(): RawEnv {
  return {
    VITE_API_URL: import.meta.env.VITE_API_URL,
    VITE_SUPABASE_PUBLISHABLE_KEY: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    VITE_APP_ENV: import.meta.env.VITE_APP_ENV,
    VITE_IDP_END_SESSION_URLS: import.meta.env.VITE_IDP_END_SESSION_URLS,
  };
}

const text = (value: unknown): string | undefined =>
  typeof value === 'string' && value !== '' ? value : undefined;

/**
 * The host's values over the build's (B18c). `runtime` is `window.__COUSJ_CONFIG__`, set by /config.js: an empty
 * stub in a build and a local run, the host's public values after a deploy. Each value falls back to the build's
 * on its own, and anything that is not a string (or a plain object, for the end-session URLs) is ignored; what
 * is kept still goes through parseConfig, so a wrong value stops the console like a wrong build value does.
 */
export function mergeRuntimeConfig(build: RawEnv, runtime: unknown): RawEnv {
  if (typeof runtime !== 'object' || runtime === null) return build;
  const host = runtime as Record<string, unknown>;
  const urls = host['idpEndSessionUrls'];
  const urlsJson =
    typeof urls === 'object' && urls !== null && !Array.isArray(urls)
      ? JSON.stringify(urls)
      : undefined;
  return {
    VITE_API_URL: text(host['apiUrl']) ?? build.VITE_API_URL,
    VITE_SUPABASE_PUBLISHABLE_KEY:
      text(host['publishableKey']) ?? build.VITE_SUPABASE_PUBLISHABLE_KEY,
    VITE_APP_ENV: text(host['appEnv']) ?? build.VITE_APP_ENV,
    VITE_IDP_END_SESSION_URLS: urlsJson ?? build.VITE_IDP_END_SESSION_URLS,
  };
}

/** What the console starts from: the build's values, then the host's over them. */
export function readEnv(): RawEnv {
  return mergeRuntimeConfig(readBuildEnv(), window.__COUSJ_CONFIG__);
}
