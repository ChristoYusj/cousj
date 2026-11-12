// The console's public build-time values (design 06 AC-5, §7.2; 01 class C1): VITE_* only, inlined into the
// bundle in plain text, so none is ever a secret (R-1). Validated with zod at start-up by main.tsx; the error
// names the variable and never prints its value. The rules follow the app's (apps/mobile/src/lib/env.ts).
import { z } from 'zod';

// No JIT: zod 4 probes for eval with Function(''), which the console's CSP (no 'unsafe-eval', 06 §6.2)
// reports as a violation on every start even though zod catches it (review round 1).
z.config({ jitless: true });

export type AppEnv = 'local' | 'staging' | 'production';

export interface Config {
  apiUrl: string;
  publishableKey: string;
  appEnv: AppEnv;
  glitchtipDsn: string | undefined;
  /** The IdP end-session URL per `auth.provider` value, for sign-out (06 §4.4; B19). */
  idpEndSessionUrls: { keycloak?: string | undefined; azure?: string | undefined };
}

export type RawEnv = Record<
  | 'VITE_API_URL'
  | 'VITE_SUPABASE_PUBLISHABLE_KEY'
  | 'VITE_APP_ENV'
  | 'VITE_GLITCHTIP_DSN'
  | 'VITE_IDP_END_SESSION_URLS',
  string | undefined
>;

/** A URL with no password in it (and no user name, unless allowed: a DSN carries its public key there). */
function withoutCredentials(value: string, allowUser = false): boolean {
  try {
    const url = new URL(value);
    return (allowUser || url.username === '') && url.password === '';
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
    // Empty locally (06 §7.2).
    VITE_GLITCHTIP_DSN: z.union([
      z.literal(''),
      z.undefined(),
      z.url({ protocol: /^https$/ }).refine((value) => withoutCredentials(value, true)),
    ]),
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
    glitchtipDsn: parsed.data.VITE_GLITCHTIP_DSN || undefined,
    idpEndSessionUrls: parsed.data.VITE_IDP_END_SESSION_URLS,
  };
}

/** This build's values: each import.meta.env.VITE_* is written out, so Vite can inline it. */
export function readEnv(): RawEnv {
  return {
    VITE_API_URL: import.meta.env.VITE_API_URL,
    VITE_SUPABASE_PUBLISHABLE_KEY: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    VITE_APP_ENV: import.meta.env.VITE_APP_ENV,
    VITE_GLITCHTIP_DSN: import.meta.env.VITE_GLITCHTIP_DSN,
    VITE_IDP_END_SESSION_URLS: import.meta.env.VITE_IDP_END_SESSION_URLS,
  };
}
