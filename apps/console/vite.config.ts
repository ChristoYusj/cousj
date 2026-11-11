// The console's build (design 06 §3.1, §6.2, §7.2). For the strict CSP: Vite writes the CSP_NONCE
// placeholder on its tags and a csp-nonce meta tag (scripts/inject-nonce.mjs turns it into Caddy's request
// UUID), emits no module-preload polyfill (an inline script) and inlines no asset as a data: URL. The dev
// server (`pnpm console:dev`) runs without a CSP; every CSP test runs on the built console behind Caddy.
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  html: { cspNonce: 'CSP_NONCE' },
  build: { modulePreload: { polyfill: false }, assetsInlineLimit: 0 },
});
