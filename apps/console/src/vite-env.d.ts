/// <reference types="vite/client" />

// The console's build-time values (apps/console/.env.example; design 06 §7.2), read only by src/config.ts.
interface ImportMetaEnv {
  readonly VITE_API_URL: string | undefined;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY: string | undefined;
  readonly VITE_APP_ENV: string | undefined;
  readonly VITE_GLITCHTIP_DSN: string | undefined;
  readonly VITE_IDP_END_SESSION_URLS: string | undefined;
}
