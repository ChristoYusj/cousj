// @cousj/api-client (design 09 §2.6, rule 3): only this package imports @supabase/supabase-js, so the app and
// the console reach Supabase through it. B08a starts it with the client factory and the auth types the app's
// sign-in needs; B11c adds the generated database types (pnpm db:types); the typed RPC wrappers come with their
// steps.
export { createClient } from '@supabase/supabase-js';
export type { Session, SupabaseClient, SupportedStorage } from '@supabase/supabase-js';
export type { Database, Json } from './src/database.types.ts';
