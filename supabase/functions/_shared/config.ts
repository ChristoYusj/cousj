// The push functions' environment (design 01 §6; B13b). INTERNAL_FUNCTIONS_SECRET, EXPO_PUSH_URL and
// EXPO_ACCESS_TOKEN are ours (supabase/functions/.env.example, names only); SUPABASE_URL and the server's
// secret key come from the runtime: 01's SUPABASE_SECRET_KEY on the self-hosted stack, or the first key of
// SUPABASE_SECRET_KEYS, which the Supabase CLI's edge runtime provides (seen on the local stack, B13b).
import type { FunctionConfig } from './internal-handler.ts';

export function firstSecretKey(keys: string | undefined): string | undefined {
  if (keys === undefined || keys === '') return undefined;
  try {
    return Object.values(JSON.parse(keys) as Record<string, unknown>).find(
      (value): value is string => typeof value === 'string' && value !== '',
    );
  } catch {
    return undefined;
  }
}

export function readConfig(): FunctionConfig {
  const direct = Deno.env.get('SUPABASE_SECRET_KEY');
  return {
    secret: Deno.env.get('INTERNAL_FUNCTIONS_SECRET'),
    supabaseUrl: Deno.env.get('SUPABASE_URL'),
    serverKey:
      direct !== undefined && direct !== ''
        ? direct
        : firstSecretKey(Deno.env.get('SUPABASE_SECRET_KEYS')),
    pushUrl: Deno.env.get('EXPO_PUSH_URL'),
    pushToken: Deno.env.get('EXPO_ACCESS_TOKEN'),
  };
}
